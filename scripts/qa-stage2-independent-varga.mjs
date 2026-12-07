import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import Module,{createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript'),resolve=Module._resolveFilename;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
Module._resolveFilename=function(n,...a){return resolve.call(this,n.startsWith('@/')?path.resolve(root,n.slice(2)):n,...a)};
require.extensions['.ts']=function(m,f){m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f)};
const {calculateVargaChart,getVargaDefinition}=require('@/lib/astrology/varga/engine');
const {classicalVargaCoordinates}=require('@/lib/astrology/varga/partition');
const data=JSON.parse(fs.readFileSync(path.join(root,'fixtures/astrology/stage2-independent-d9-d10-reference.json'),'utf8'));
assert.equal(data.qualification,'INDEPENDENT_LONGITUDE_AND_CLASSICAL_ARITHMETIC_ONLY');
assert.equal(data.publicEnabled,false);assert.equal(data.expertCertified,false);assert.equal(data.fixtures.length,48);
let placements=0,arcsecondCases=0,invalid=0;
const dates=new Set();
for(const f of data.fixtures){
 assert.ok(!dates.has(f.utc));dates.add(f.utc);assert.equal(f.planets.length,9);
 for(const chart of ['D9','D10']){
  const actual=calculateVargaChart(chart,f.planets.map(({planet,absoluteLongitude})=>({planet,absoluteLongitude})));
  assert.equal(actual.publicEnabled,false);assert.equal(actual.placements.length,9);
  for(let i=0;i<9;i++){
   const a=actual.placements[i],r=f.planets[i],e=r[chart];
   assert.equal(a.planet,r.planet);assert.equal(a.sourceLongitude,r.absoluteLongitude);
   assert.equal(a.sign,e.sign,`${f.utc} ${r.planet} ${chart}`);
   assert.ok(Math.abs(a.degree-e.degree)<=0.0000011,`${f.utc} ${r.planet} ${chart} degree`);
   placements++;
  }
 }
}
// Independent integer-sector oracle for every whole arcsecond of a circle.
// Avoid floating oracle ambiguity at rational cusps.
for(let a=0;a<1296000;a++){
 const sign=Math.floor(a/108000),part=Math.floor((a%108000)/10800);
 assert.equal(classicalVargaCoordinates('D9',a/3600).signIndex,Math.floor(a/12000)%12,`D9 ${a}`);
 assert.equal(classicalVargaCoordinates('D10',a/3600).signIndex,(sign+part+(sign%2?8:0))%12,`D10 ${a}`);
 arcsecondCases+=2;
}
for(const chart of ['D9','D10']){
 assert.equal(getVargaDefinition(chart).formulaVerified,false);assert.equal(getVargaDefinition(chart).publicEnabled,false);
 for(const value of [null,undefined,NaN,Infinity,-Infinity]){
  const a=calculateVargaChart(chart,[{planet:'Sun',absoluteLongitude:value}]);
  assert.equal(a.placements[0].sign,null);assert.equal(a.placements[0].verified,false);assert.equal(a.verificationLevel,'needs_external_validation');assert.equal(a.publicEnabled,false);invalid++;
 }
}
assert.equal(placements,864);assert.equal(arcsecondCases,2592000);assert.equal(invalid,10);
console.log('STAGE2_INDEPENDENT_D9_D10_PASS '+JSON.stringify({dates:dates.size,placements,arcsecondCases,invalid,qualification:data.qualification,publicEnabled:false,expertCertified:false}));
