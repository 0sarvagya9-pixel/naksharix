import path from "node:path";
import fs from "node:fs";
import Module,{createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import ts from "typescript";
import {collectRoyalSources,royalSourceTransform} from "./royal-editions/source.mjs";
import {bengaliPanchangValue} from "./royal-editions/panchang-values.mjs";
import {loadBengaliChartDisplay} from "./royal-editions/chart-display.mjs";
import {localizeMatchingValues} from "./royal-editions/matching-values.mjs";
import {panchangDisplayTransform,bindCalculatedTerms,loadProviderExtension,providerSourceTransform} from "./royal-editions/provider-extension.mjs";
import {editionFromCorpus} from "./royal-editions/from-corpus.mjs";
import {inspectEdition,loadEdition,reconcileEdition} from "./royal-editions/bundle.mjs";

const [command,...args]=process.argv.slice(2);
const {manifest,modules,terms}=collectRoyalSources();
const read=name=>JSON.parse(fs.readFileSync(name,"utf8"));
const write=(name,value)=>fs.writeFileSync(name,JSON.stringify(value,null,2)+"\n");
if(command==="catalog"&&args.length===1){
  write(args[0],manifest);
  console.log(JSON.stringify({fingerprint:manifest.fingerprint,units:manifest.units.length,terms:terms.size,parameterized:manifest.units.filter(u=>u.slots.length).length}));
 }else if(command==="from-corpus"&&args.length===3){
  const result=editionFromCorpus(manifest,read(args[0]),read(args[1]));
  write(args[2],result);
  console.log(JSON.stringify({locale:result.locale,selected:result.entries.length,missing:result.missingIds.length,disputed:result.disputedIds.length,nativeReviewPassed:0}));
}else if(["missing","check","render"].includes(command)){
  const registry=await import(pathToFileURL(path.resolve("lib/global-languages.mjs")).href);
  const bundle=read(args[0]);
  const target=registry.inScopeLanguageRegistry.find(row=>row.code===bundle.locale);
  if(!target)throw Error("Unknown or deferred edition locale");
  const state=inspectEdition(manifest,bundle);
  if(command==="missing"&&args.length===2){
    const recovered=reconcileEdition(manifest,bundle);
    write(args[1],{...recovered,fingerprint:manifest.fingerprint,invalid:state.invalid});
  }else if(command==="check"&&args.length===1){
    console.log(JSON.stringify({locale:target.code,total:manifest.units.length,valid:state.valid.size,missing:state.missing.length,invalid:state.invalid,complete:state.complete}));
    if(!state.complete)process.exitCode=1;
  }else if(command==="render"&&args.length===3){
    const edition=loadEdition(manifest,bundle);
    const request=read(args[1]);
    const registeredTerm=value=>terms.has(value)?edition.translate(terms.get(value)):value;
    const provider=loadProviderExtension(target.code,{term:registeredTerm});
    const contextualTranslate=provider?bindCalculatedTerms(manifest,edition.translate,registeredTerm):edition.translate;
    const editorialSource=modules.get("lib/reports/editorial-pdf.ts").code;
    const charts=loadBengaliChartDisplay(target.code,editorialSource);
    const calendarTransform=provider?panchangDisplayTransform(editorialSource):undefined;
    const calendarFields=new Set(["tithi","paksha","vaar","yoga","karan","choghadiya"]);
    const calendarValue=(key,value)=>key==="nakshatra"?registeredTerm(value):
      calendarFields.has(key)?bengaliPanchangValue(value)??value:value;
    // Stage one fixed calculation input on this host. No DB, order creation,
    // email or live checkout path is involved.
    process.env.ASTROLOGY_PROVIDER="own_engine";
    const require=createRequire(path.join(process.cwd(),"package.json"));
    const originalLoad=Module._load,resolve=Module._resolveFilename;
    Module._resolveFilename=function(name,...rest){return resolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...rest);};
    Module._load=function(name,...rest){return name==="server-only"?{}:originalLoad.call(this,name,...rest);};
    require.extensions[".ts"]=(mod,file)=>{
      const relative=path.relative(process.cwd(),file),source=modules.get(relative);
      const providerPoints=provider?.modules.get(relative);
      const before=[];
      if(source)before.push(royalSourceTransform(source.points));
      if(providerPoints)before.push(providerSourceTransform(providerPoints));
      if(charts&&relative==="lib/reports/editorial-pdf.ts")before.push(charts.transform,calendarTransform);
      const output=ts.transpileModule(source?.code??fs.readFileSync(file,"utf8"),{
        fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
        transformers:{before}
      });
      // Pass a scoped resolver into the transformed module. Do not install a
      // translation global in the real app or serialize the request values.
      mod.__royalUnit=contextualTranslate;
      mod.__bnChart=charts?.runtime;
      mod.__panchangValue=calendarValue;
      mod.__providerUnit=provider?.apply;
      mod._compile("const __nxRoyalUnit = module.__royalUnit, __nxProviderUnit = module.__providerUnit, __nxBnChart = module.__bnChart, __nxPanchangValue = module.__panchangValue;\n"+output.outputText,file);
      if(provider&&relative==="lib/matching/kundli-matching.ts"){
        const calculate=mod.exports.buildPremiumCompatibilityReport;
        mod.exports.buildPremiumCompatibilityReport=(...inputs)=>localizeMatchingValues(calculate(...inputs),registeredTerm);
      }
      if(relative==="lib/reports/editorial-display.ts"){
        const fallback=mod.exports.editorialTerm;
        mod.exports.editorialTerm=(value,locale)=>terms.has(value)?edition.translate(terms.get(value)):fallback(value,locale);
      }
    };
    const {assembleAutomaticPaidReport}=require("@/lib/reports/automatic-report-content");
    const {generatePremiumReportPdf}=require("@/lib/reports/premium-report-generation-service");
    const now=new Date(request.asOfUtc);
    if(!Number.isFinite(now.getTime()))throw Error("Provide a valid calculation instant");
    const assembled=await assembleAutomaticPaidReport({slug:request.slug,birth:request.birth,extra:request.extra,question:request.question??"",language:"en",now});
    const rendered=await generatePremiumReportPdf({
      requestId:"staged-royal-"+request.slug,templateId:request.slug,content:assembled.content,
      customerName:request.birth.name,reportTitle:provider?provider.previewTitle("STAGED EDITORIAL PREVIEW | ",assembled.title):"STAGED EDITORIAL PREVIEW | "+assembled.title,status:"ready_for_generation",automatedInputValidated:true,
      language:"en",editionLocale:target.code,editionFontSamples:[...edition.fontSamples,...(provider?.fontSamples??[]),...(charts?.fontSamples??[])]
    });
    if(!rendered.generated)throw Error(rendered.reason);
    fs.writeFileSync(args[2],rendered.bytes,{flag:"wx"});
    console.log(JSON.stringify({stage:"editorial-bundle-preview",locale:target.code,sku:request.slug,registeredUnits:manifest.units.length,usedUnits:edition.uses.size,
      providerUnits:provider?.size??0,evaluatedProviderUnits:provider?.uses.size??0,
      bytes:rendered.bytes.length,customerAvailability:false,wholeReportLanguageVerified:false}));
  }else throw Error("Incorrect Royal edition arguments");
}else throw Error("Usage: royal-edition.mjs catalog OUT | from-corpus CORPUS RECONCILED OUT | missing BUNDLE OUT | check BUNDLE | render BUNDLE REQUEST OUT.pdf");
