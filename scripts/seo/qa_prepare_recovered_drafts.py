"""Private SEO draft adapter regression tests; no live service or native approval."""
import json
from pathlib import Path
import tempfile
import unittest
from prepare_recovered_drafts import prepare, digest, write, load


class DraftAdapterTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.packs = self.root / 'packs'
        self.packs.mkdir()
        self.corpus = self.root / 'corpus.json'
        self.holds = self.root / 'holds.json'
        self.output = self.root / 'prepared'
        units = [dict(id=key, source=text, sourceSha256=digest(text.encode()))
                 for key, text in [('zodiac.aries', 'Aries'), ('zodiac.taurus', 'Taurus'), ('zodiac.leo', 'Leo')]]
        self.sha = digest(json.dumps(units, ensure_ascii=False, separators=(',', ':')).encode())
        write(self.corpus, dict(schemaVersion=1, units=units, corpusSha256=self.sha, targetLocales=['en','hi']))
        for locale, texts in [('en',['Aries','Taurus','Leo']),('hi',['मेष','वृषभ','Leo'])]:
            entries = {u['id']:dict(text=t, sourceSha256=u['sourceSha256'],
                        reviewStatus='SOURCE' if locale=='en' else 'DRAFT_REVIEW_REQUIRED') for u,t in zip(units,texts)}
            write(self.packs/(locale+'.json'), dict(schemaVersion=1,locale=locale,corpusSha256=self.sha,
                  entries=entries,complete=True,releaseAuthorized=False))
        write(self.packs/'coverage.json',dict(releaseAuthorized=False,corpusSha256=self.sha,localeCount=2,
              summaries=[dict(locale=c,draftUnits=3,missing=0) for c in ['en','hi']]))
        write(self.holds,dict(releaseAuthorized=False,holdPairs=[['hi','zodiac.taurus']]))

    def run_adapter(self, output=None, expected=None):
        return prepare(self.corpus,self.packs,self.holds,expected or digest(self.holds.read_bytes()),output or self.output)

    def mutate(self, path, fn):
        value=load(path);fn(value);write(path,value)

    def reject(self, path, fn, message):
        self.mutate(path,fn)
        with self.assertRaisesRegex(ValueError,message): self.run_adapter()
        self.assertFalse(self.output.exists())

    def test_preserve_drafts_and_hold_conflicts_and_copies(self):
        r=self.run_adapter();self.assertEqual(r['totals'],dict(inputEntries=6,sourceEntries=3,
            sourceBoundDraftsNotHeld=1,knownConflictHolds=1,unchangedSourceHolds=1))
        self.assertIs(r['releaseAuthorized'],False);self.assertEqual(r['nativeReviewPassed'],0)
        p=load(self.output/'hi.json');self.assertEqual(p['entries']['zodiac.aries']['text'],'मेष')
        self.assertEqual(p['entries']['zodiac.aries']['reviewStatus'],'DRAFT_NATIVE_REVIEW_REQUIRED')
        self.assertEqual(set(p['conflicts']),{'zodiac.taurus','zodiac.leo'})
        self.assertEqual(load(self.output/'en.json')['entries']['zodiac.aries']['reviewStatus'],'SOURCE')

    def test_deterministic_replay_and_no_overwrite(self):
        first=self.run_adapter();other=self.root/'other';self.assertEqual(first,self.run_adapter(other))
        self.assertEqual({p.name:digest(p.read_bytes()) for p in other.iterdir()},
                         {p.name:digest(p.read_bytes()) for p in self.output.iterdir()})
        with self.assertRaisesRegex(ValueError,'new private directory'):self.run_adapter()

    def test_wrong_ledger_digest(self):
        with self.assertRaisesRegex(ValueError,'checksum mismatch'):self.run_adapter(expected='0'*64)
        self.assertFalse(self.output.exists())

    def test_foreign_conflict(self):
        self.reject(self.holds,lambda x:x['holdPairs'].append(['xx','zodiac.aries']),'Unknown conflict pair')

    def test_duplicate_conflict(self):
        self.reject(self.holds,lambda x:x['holdPairs'].append(['hi','zodiac.taurus']),'Duplicate conflict pair')

    def test_promoted_pack(self):
        self.reject(self.packs/'hi.json',lambda x:x.update(releaseAuthorized=True),'Invalid locale receipt')

    def test_forged_count(self):
        self.reject(self.packs/'coverage.json',lambda x:x['summaries'][1].update(draftUnits=4),'Invalid locale receipt')

    def test_changed_source_hash(self):
        self.reject(self.packs/'hi.json',lambda x:x['entries']['zodiac.aries'].update(sourceSha256='0'*64),'Invalid source-bound entry')

    def test_forged_native_approval(self):
        self.reject(self.packs/'hi.json',lambda x:x['entries']['zodiac.aries'].update(reviewStatus='APPROVED'),'Invalid source-bound entry')

    def test_changed_english(self):
        self.reject(self.packs/'en.json',lambda x:x['entries']['zodiac.aries'].update(text='Taurus'),'English source changed')

    def test_stale_corpus(self):
        self.reject(self.corpus,lambda x:x['units'][0].update(source='changed'),'Invalid source corpus')

    def test_missing_held_entry(self):
        self.mutate(self.packs/'hi.json',lambda x:(x['entries'].pop('zodiac.taurus'),x.update(complete=False)))
        self.reject(self.packs/'coverage.json',lambda x:x['summaries'][1].update(draftUnits=2,missing=1),'Conflict ledger references missing entries')

    def missing_aries(self):
        self.mutate(self.packs/'hi.json',lambda x:(x['entries'].pop('zodiac.aries'),x.update(complete=False)))
        self.mutate(self.packs/'coverage.json',lambda x:x['summaries'][1].update(draftUnits=2,missing=1))

    def test_missing_conflicts_preserved(self):
        self.missing_aries()
        self.mutate(self.holds,lambda x:x.update(missingConflictPairs=[['hi','zodiac.aries']]))
        result=self.run_adapter()
        packet=load(self.output/'hi.json')
        self.assertNotIn('zodiac.aries',packet['entries'])
        self.assertEqual(packet['conflicts']['zodiac.aries']['reason'],'RECOVERY_MISSING_CONFLICT_HOLD')
        self.assertEqual(result['totals']['missingConflictHolds'],1)
        self.assertEqual(result['receipts'][1]['holds'],3)

    def test_missing_conflict_cannot_point_to_present_entry(self):
        self.reject(self.holds,lambda x:x.update(missingConflictPairs=[['hi','zodiac.aries']]),'references a present entry')

    def test_overlapping_conflict_lists(self):
        self.reject(self.holds,lambda x:x.update(missingConflictPairs=[['hi','zodiac.taurus']]),'Overlapping present and missing')

    def test_duplicate_missing_conflict(self):
        self.reject(self.holds,lambda x:x.update(missingConflictPairs=[['hi','zodiac.aries']]*2),'Duplicate conflict pair')

    def test_foreign_missing_conflict(self):
        self.reject(self.holds,lambda x:x.update(missingConflictPairs=[['en','zodiac.aries']]),'Unknown conflict pair')

    def test_unknown_missing_unit(self):
        self.reject(self.holds,lambda x:x.update(missingConflictPairs=[['hi','zodiac.other']]),'Unknown conflict pair')

    def test_malformed_missing_list(self):
        self.reject(self.holds,lambda x:x.update(missingConflictPairs={}), 'Invalid conflict pair list')

    def test_malformed_missing_pair(self):
        self.reject(self.holds,lambda x:x.update(missingConflictPairs=[['hi',{}]]),'Unknown conflict pair')


if __name__=='__main__': unittest.main()
