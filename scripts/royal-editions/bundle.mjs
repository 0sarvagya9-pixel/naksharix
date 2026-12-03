const slotsIn = text => [...text.matchAll(/\{(arg\d+)\}/g)].map(match=>match[1]).sort();

export function inspectEdition(manifest,bundle) {
  if(bundle?.version!==1||!Array.isArray(bundle.entries)||typeof bundle.locale!=="string")
    throw Error("Invalid Royal edition bundle");
  const known=new Map(manifest.units.map(unit=>[unit.id,unit])), valid=new Map(), seen=new Set(), invalid=[];
  const authoredTerms=new Set(manifest.units
    .filter(unit=>unit.kind==="term" && unit.authored?.[bundle.locale]?.trim()===unit.text.trim())
    .map(unit=>unit.text.trim()));
  for(const row of bundle.entries){
    if(typeof row?.id!=="string"||seen.has(row.id))throw Error("Duplicate or missing edition ID");
    seen.add(row.id);
    const unit=known.get(row.id);
    if(!unit){invalid.push({id:row.id,reason:"retired"});continue;}
    if(row.sourceHash!==unit.sourceHash){invalid.push({id:row.id,reason:"changed"});continue;}
    if(typeof row.text!=="string"||!row.text.trim()){invalid.push({id:row.id,reason:"empty"});continue;}
    const copied=row.text.trim()===unit.text.trim()&&/[A-Za-z]{2}/.test(unit.text);
    const labelUsesAuthoredTerm=unit.kind==="label" && unit.slots.length===0 && authoredTerms.has(unit.text.trim());
    const knownSpelling=unit.authored?.[bundle.locale]?.trim()===row.text.trim() || labelUsesAuthoredTerm;
    const retainedTerm=row.retained===true&&unit.kind==="term"&&unit.text.length<=40&&!/[.!?]/.test(unit.text);
    if(bundle.locale!=="en"&&copied&&!knownSpelling&&!retainedTerm){
      invalid.push({id:row.id,reason:"copied-source"});continue;
    }
    const slots=unit.slots.map(slot=>slot.key).sort();
    if(JSON.stringify(slotsIn(row.text))!==JSON.stringify(slots)||/[{}]/u.test(row.text.replace(/\{arg\d+\}/g,""))){
      invalid.push({id:row.id,reason:"slot-mismatch"});continue;
    }
    valid.set(row.id,row.text);
  }
  const missing=manifest.units.filter(unit=>!valid.has(unit.id));
  return {valid,missing,invalid,complete:missing.length===0&&invalid.length===0};
}

// A receipt covers the source catalog only. Provider prose, untagged Royal
// strings and actual human language review have separate coverage.
export function loadEdition(manifest,bundle) {
  const result=inspectEdition(manifest,bundle);
  if(!result.complete)throw Error("Incomplete Royal edition: "+JSON.stringify({missing:result.missing.length,invalid:result.invalid.slice(0,5)}));
  const uses=new Set();
  const translate=(id,values=[])=>{
    const target=result.valid.get(id);
    if(target===undefined)throw Error("Royal unit absent: "+id);
    uses.add(id);
    return target.replace(/\{arg(\d+)\}/g,(_match,index)=>{
      if(Number(index)>=values.length)throw Error("Royal argument absent: "+id);
      return String(values[Number(index)]);
    });
  };
  return {translate,uses,fontSamples:[...result.valid.values()]};
}

export function reconcileEdition(manifest,bundle) {
  const original=inspectEdition(manifest,bundle);
  const candidates=new Map();
  for(const row of bundle.entries){
    if(typeof row.sourceHash!=="string"||typeof row.text!=="string")continue;
    const key=row.id.slice(0,row.id.lastIndexOf("."))+"|"+row.sourceHash;
    if(!candidates.has(key))candidates.set(key,new Map());
    candidates.get(key).set(row.text,row);
  }
  const resolved=new Map(bundle.entries.filter(row=>original.valid.has(row.id)).map(row=>[row.id,row]));
  const reused=[];
  for(const unit of original.missing){
    const key=unit.id.slice(0,unit.id.lastIndexOf("."))+"|"+unit.sourceHash;
    const matches=candidates.get(key);
    if(matches?.size!==1)continue;
    const old=[...matches.values()][0],row={...old,id:unit.id};
    const result=inspectEdition({units:[unit]},{...bundle,entries:[row]});
    if(!result.complete)continue;
    resolved.set(unit.id,row);reused.push({from:old.id,to:unit.id});
  }
  return {locale:bundle.locale,version:1,entries:[...resolved.values()],reused,missing:manifest.units.filter(unit=>!resolved.has(unit.id))};
}
