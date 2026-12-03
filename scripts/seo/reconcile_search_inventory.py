"""Reconcile retained SQLite research evidence against the application's content-addressed search keys.

Usage: python scripts/seo/reconcile_search_inventory.py INVENTORY.sqlite VALIDATION.json GSC.json OUTPUT.json
Only aggregated dates and counts from the private Search Console export enter the manifest.
"""
import argparse
import json
from pathlib import Path
import sqlite3
from urllib.parse import urlsplit

from export_preview_answers import extract as extract_preview, render
from export_zodiac_lookup import extract as extract_zodiac
from attach_nakshatra_names import bindings as nakshatra_bindings
from keyword_inventory import normal_form

ROOT = Path(__file__).resolve().parents[2]


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def count_inventory(database, validation, gsc):
    coverage = read_json(validation)
    inventory = coverage['inventory']
    layers = {}
    consumers = {}
    with sqlite3.connect(database.resolve().as_uri() + '?mode=ro', uri=True) as db:
        revision, = db.execute('SELECT baseline_commit FROM inventory WHERE id=?', (inventory,)).fetchone()
        if db.execute('PRAGMA integrity_check').fetchall() != [('ok',)] or db.execute('PRAGMA foreign_key_check').fetchone():
            raise ValueError('Invalid SQLite source constraints')
        for key, table in [('authored', 'keyword'), ('retainedNativeDraft', 'localization_draft_keyword'),
                           ('wikidata', 'external_entity_label'), ('cldrZodiac', 'cldr_zodiac_label')]:
            rows = list(db.execute(f'SELECT locale,normalized FROM {table} WHERE inventory_id=?', (inventory,)))
            layers[key] = {'evidenceRows': len(rows), 'keys': set(rows)}
        if 'nakshatraNameEvidence' in coverage:
            observations = db.execute(
                'SELECT locale,normalized FROM nakshatra_search_name WHERE inventory_id=? AND new_local_observation=1',
                (inventory,)).fetchall()
            layers['corroboratedNakshatraLocaleNames'] = {'evidenceRows': len(observations), 'keys': set(observations)}
            star_rows, star_examples = nakshatra_bindings(db, inventory)
        layers['authored']['evidenceRows'] = coverage['structurallyAcceptedRecords']
        for key, table in [('answerPassages', 'answer_placement'), ('navigationAliases', 'search_guide_alias')]:
            consumers[key] = set(db.execute(f'SELECT k.locale,k.normalized FROM {table} p JOIN keyword k '
                                            'ON k.inventory_id=p.inventory_id AND k.id=p.keyword_id WHERE p.inventory_id=?', (inventory,)))
        public_destinations, = db.execute('SELECT count(distinct path) FROM answer_placement WHERE inventory_id=?', (inventory,)).fetchone()
        anchored_aliases = set(db.execute(
            'SELECT k.display_text,a.path FROM search_guide_alias_fragment a JOIN keyword k '
            'ON k.id=a.keyword_id AND k.inventory_id=a.inventory_id WHERE a.inventory_id=?', (inventory,)))
        measured_navigation = set(db.execute(
            'SELECT k.display_text,a.path FROM search_guide_alias a JOIN keyword k ON k.id=a.keyword_id '
            'JOIN candidate c ON c.inventory_id=a.inventory_id AND c.keyword_id=a.keyword_id AND c.topic=a.topic '
            "WHERE a.inventory_id=? AND c.evidence='lib/search/measured-navigation.ts'", (inventory,)))
        cldr_hashes = [r[0] for r in db.execute('SELECT DISTINCT archive_sha256 FROM cldr_zodiac_label WHERE inventory_id=?', (inventory,))]
    zodiac = extract_zodiac(database, inventory)
    compiled = (ROOT / 'lib/search/zodiac-labels.ts').read_text().split(' = ', 1)[1].strip().removesuffix(';')
    if json.loads(compiled) != zodiac:
        raise ValueError('CLDR/Wikidata lookup differs from application label evidence')
    consumers['dualAttestedZodiacKeys'] = {(locale, normal_form(term)) for locale, terms in zodiac.items() for term in terms}
    protected = {}
    if 'nakshatraNameEvidence' in coverage:
        star_revision, _ = render(star_rows)
        if star_revision not in (ROOT / 'lib/search/preview-nakshatra-revision.ts').read_text():
            raise ValueError('Protected Nakshatra revision differs from the application')
        consumers['protectedNakshatraNames'] = {(e['locale'],normal_form(e['term'])) for e in star_examples}
        protected['protectedNakshatraNames'] = dict(revision=star_revision, terms=len(star_rows),
            locales=len({r[0] for r in star_rows}), targets=len({r[2] for r in star_rows}))
    for key, topic, script in [('protectedAnswerQueries', False, 'answer'), ('protectedCatalogueNames', True, 'topic')]:
        rows, examples = extract_preview(database, inventory, topic)
        generation, _ = render(rows)
        if generation not in (ROOT / f'lib/search/preview-{script}-revision.ts').read_text():
            raise ValueError(f'Protected {script} revision differs from active application')
        consumers[key] = {(row['locale'], normal_form(row['term'])) for row in examples}
        protected[key] = dict(revision=generation, terms=len(rows), locales=len({row[0] for row in rows}),
                              targets=len({row[2] for row in rows}))
    terms = set.union(*(layer['keys'] for layer in layers.values()))
    used = set.union(*consumers.values())
    if not used <= terms:
        raise ValueError('An application key has no research evidence')
    retained = sum(layer['evidenceRows'] for layer in layers.values())
    triage = coverage['sourceBoundLocalizationDrafts']['triageOutcomes']
    missing = triage.get('missing_draft', 0)
    early_duplicate = triage.get('already_in_source_candidate_inventory', 0)
    withheld = sum(triage.values()) - missing - early_duplicate + coverage['rejectedRecords']
    names = coverage.get('nakshatraNameEvidence', {})
    withheld += names.get('withheldLocalNamePairs', 0)
    missing += names.get('triage', {}).get('missing_mobile_and_royal_units', 0)
    observed = read_json(gsc)
    if observed.get('hasMore') is not False:
        raise ValueError('Expected complete query-page export')
    measured_pairs = {(r['keys'][0], urlsplit(r['keys'][1]).path) for r in observed['rows']}
    if not (anchored_aliases | measured_navigation) <= measured_pairs:
        raise ValueError('Expected a first-party query/page observation for each measured answer alias')
    return {
        'inventory': inventory, 'applicationSourceGitRevision': revision,
        'localizedSourceCorpusSha256': coverage['sourceBoundLocalizationDrafts']['sourceCorpusSha256'],
        'localizationReviewReceiptSha256': coverage['sourceBoundLocalizationDrafts']['corpusCoverageSha256'],
        'wikidataReceiptSha256': coverage['externalLabelEvidence']['receiptSha256'], 'cldr48ArchiveSha256': cldr_hashes,
        'countingUnit': 'One locale and NFKC casefolded phrase. Topics, impressions, languages and destinations do not multiply term counts.',
        'target': 42840000, 'topics': coverage['topicsByInventoryClass'], 'localesWithEvidence': len({l for l, _ in terms}),
        'intakeNonemptyEvidenceRows': retained + withheld + early_duplicate, 'withheldIntakeRows': withheld,
        'absentLocalizationRowsExcludedFromIntake': missing, 'authoredStreamRejected': coverage['rejectedRecords'],
        'localizationTriage': triage, **({'nakshatraNameTriage': names} if names else {}),
        'duplicatesBeforeRetaining': early_duplicate, 'retainedEvidenceRows': retained,
        'duplicatesWithinRetainedEvidence': retained - len(terms), 'totalDuplicateRows': retained - len(terms) + early_duplicate,
        'distinctResearchCandidates': len(terms), 'researchShortfall': 42840000 - len(terms), 'generatedByCombiningTerms': 0,
        'sourceLayers': {k: dict(retainedRows=v['evidenceRows'], distinctLocalePhrases=len(v['keys'])) for k, v in layers.items()},
        'qualification': 'Retained phrases have a source association. Independent native review and measured search demand are separate qualifications.',
        'independentlyNativeApprovedNewKeywords': coverage['sourceBoundLocalizationDrafts']['independentNativeReviewPasses'],
        'localApplicationUses': {k: len(v) for k, v in consumers.items()}, 'canonicalTextDestinations': public_destinations,
        'protectedApplicationRevisions': protected, 'overlappingApplicationUses': sum(map(len, consumers.values())) - len(used),
        'distinctLocalApplicationKeys': len(used), 'researchOnlyKeys': len(terms - used),
        'deploymentScope': 'Source plus disposable local PostgreSQL and HTTP. Draft alias resolution is preview-only; the destination keeps its supported language.',
        'firstPartyMeasurements': {'start': observed['startDate'], 'end': observed['endDate'], 'queryPageRows': len(observed['rows']),
                                   'distinctObservedPhrases': len({row['keys'][0] for row in observed['rows']}),
                                   'observedQueryPagePairsBoundToExactFaqFragments': len(anchored_aliases),
                                   'observedQueryPagePairsBoundToNavigation': len(measured_navigation),
                                   'includedAsAdditionalCandidates': 0},
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('database', 'validation', 'gsc', 'output'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    result = count_inventory(args.database, args.validation, args.gsc)
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
