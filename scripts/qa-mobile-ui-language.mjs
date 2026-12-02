import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const source=fs.readFileSync("mobile-app/src/ui/language-sync.ts","utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {AppLanguageSync}=await import("data:text/javascript;base64,"+Buffer.from(compiled.outputText).toString("base64"));
const pause=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
let checks=0;
const equal=(actual,expected)=>{assert.equal(actual,expected);checks++;};

function device(options={}){
  let stored=options.stored??null,token=options.token??null,listener=()=>{};
  const values=new Map([["deviceA","hi"],["deviceB","hinglish"]]),writes=[],reads=[];
  const services={
    local:async()=>stored,store:async value=>{stored=value;},session:async()=>token,
    onSession:fn=>{listener=fn;return ()=>{listener=()=>{};};},
    read:async key=>{reads.push(key);return values.get(key)??null;},
    write:async(key,value)=>{writes.push([key,value]);values.set(key,value);return value;},
    ...options.services
  };
  const sync=new AppLanguageSync(options.fallback??"en",services);
  const stop=sync.start();
  return {sync,stop,services,writes,reads,values,replace:key=>{token=key;listener(key);},local:()=>stored};
}

const linked=device({token:"deviceA"});
await pause();equal(linked.sync.snapshot().locale,"hi");equal(linked.local(),null);
linked.values.set("deviceA","hinglish");await linked.sync.refresh();equal(linked.sync.snapshot().locale,"hinglish");
await linked.sync.select("en");equal(linked.values.get("deviceA"),"en");equal(linked.local(),"en");
linked.values.set("deviceA","hi");await linked.sync.refresh();equal(linked.sync.snapshot().locale,"en");equal(linked.sync.snapshot().status,"device");
await linked.sync.useAccountDefault();equal(linked.local(),null);equal(linked.sync.snapshot().locale,"hi");
linked.values.set("deviceA",null);await linked.sync.refresh();equal(linked.sync.snapshot().locale,"en");
linked.replace("deviceB");await pause();equal(linked.sync.snapshot().locale,"hinglish");
linked.replace(null);await pause();equal(linked.sync.snapshot().locale,"en");equal(linked.sync.snapshot().connected,false);

const localRead=deferred(),accountRead=deferred();
const delayed=device({token:"deviceA",services:{local:()=>localRead.promise,read:()=>accountRead.promise}});
await delayed.sync.select("hinglish");
localRead.resolve("en");accountRead.resolve("hi");await pause();
equal(delayed.sync.snapshot().locale,"hinglish");equal(delayed.local(),"hinglish");

const earlier=deferred(),next=deferred();
const racing=device({token:"deviceA",services:{read:key=>key==="deviceA"?earlier.promise:next.promise}});
await pause();racing.replace("deviceB");await pause();next.resolve("hinglish");await pause();earlier.resolve("hi");await pause();
equal(racing.sync.snapshot().locale,"hinglish");

const slow=deferred(),observed=[];
const rapid=device({token:"deviceA",services:{write:async(key,value)=>{observed.push([key,value]);if(observed.length===1)await slow.promise;return value;}}});
await pause();const first=rapid.sync.select("hi");await pause();const skipped=rapid.sync.select("en");const latest=rapid.sync.select("hinglish");
slow.resolve();await Promise.all([first,skipped,latest]);
assert.deepEqual(observed,[["deviceA","hi"],["deviceA","hinglish"]]);checks++;
equal(rapid.local(),"hinglish");equal(rapid.sync.snapshot().status,"synced");

const network=deferred(),sent=[];
const switched=device({token:"deviceA",services:{write:async(key,value)=>{sent.push([key,value]);await network.promise;return value;}}});
await pause();const old=switched.sync.select("hi");await pause();const unsent=switched.sync.select("en");
switched.replace("deviceB");network.resolve();await Promise.all([old,unsent]);await pause();
assert.deepEqual(sent,[["deviceA","hi"]]);checks++;
equal(switched.sync.snapshot().locale,"en");equal(switched.sync.snapshot().status,"device");
await switched.sync.useAccountDefault();equal(switched.sync.snapshot().locale,"hinglish");

const failed=device({token:"deviceA",stored:"en",services:{store:async()=>{throw Error("fixture storage unavailable");}}});
await pause();await failed.sync.useAccountDefault();equal(failed.sync.snapshot().locale,"en");equal(failed.sync.snapshot().status,"unavailable");
await failed.sync.select("hinglish");equal(failed.values.get("deviceA"),"hinglish");equal(failed.sync.snapshot().status,"synced");
const guest=device({services:{local:async()=>{throw Error("storage unavailable");},store:async()=>{throw Error("not writable");}}});
await pause();await guest.sync.select("hi");equal(guest.sync.snapshot().locale,"hi");equal(guest.sync.snapshot().status,"unavailable");
const invalid=device({token:"deviceA",services:{read:async()=>"fr"}});await pause();equal(invalid.sync.snapshot().locale,"en");equal(invalid.sync.snapshot().status,"unavailable");
const revoked=device({token:"deviceA",services:{read:async()=>{throw Object.assign(Error("revoked"),{status:401});}}});
await pause();equal(revoked.sync.snapshot().connected,false);equal(revoked.sync.snapshot().locale,"en");
const deliberate=deferred();
const wake=device({token:"deviceA",stored:"hi"});
await pause();wake.services.read=()=>deliberate.promise;
const following=wake.sync.useAccountDefault();await pause();const foreground=wake.sync.refresh();
deliberate.resolve("hinglish");await Promise.all([following,foreground]);
equal(wake.sync.snapshot().locale,"hinglish");equal(wake.local(),null);
for(const item of [linked,delayed,racing,rapid,switched,failed,guest,invalid,revoked,wake])item.stop();
console.log("MOBILE_UI_LANGUAGE_STATE_PASS "+JSON.stringify({checks,devices:10}));
