import assert from "node:assert/strict";
import vm from "node:vm";
import { initialFestivalFragmentGuard } from "../lib/navigation/initial-festival-fragment.mjs";
const id="observance-2027-04-07-gudi-padwa-ugadi";
let cases=0;
function fixture(path="/festival-calendar",hasTarget=true){
  let location=new URL("https://example.test"+path);
  const window=new EventTarget(),document=new EventTarget();
  document.getElementById=x=>hasTarget&&x===id?{}:null;
  const original=function(state,unused,url){
    assert.equal(this,history);
    history.state=state;
    if(url!=null)location.href=new URL(url,location.href).href;
  };
  const history={state:null,replaceState:original};
  let expire;
  vm.runInNewContext(initialFestivalFragmentGuard,{location,window,document,history,URL,setTimeout:fn=>{expire=fn;return 1;},clearTimeout:()=>{}});
  return {location,window,document,history,original,expire:()=>expire?.()};
}
const eq=(x,y)=>{assert.equal(x,y);cases++;};
for(const path of ["/festival-calendar","/hi/festival-calendar","/festival-calendar?view=year"]){
  const f=fixture(path);f.location.hash=id;
  f.history.replaceState({__NA:true},"",f.location.pathname+f.location.search);
  eq(f.location.hash,"#"+id);
  f.window.dispatchEvent(new Event("naksharix:festival-fragment-hydrated"));
  eq(f.history.replaceState,f.original);
  f.history.replaceState({__NA:true},"",f.location.pathname+f.location.search);
  eq(f.location.hash,"");
}
for(const [path,hash,state,target,dest] of [
  ["/shop",id,{__NA:true},true,"/shop"],
  ["/festival-calendar","main-content",{__NA:true},true,"/festival-calendar"],
  ["/festival-calendar",id,{unrelated:true},true,"/festival-calendar"],
  ["/festival-calendar",id,{__NA:true},false,"/festival-calendar"],
  ["/festival-calendar",id,{__NA:true},true,"/festival-calendar?different=1"],
  ["/festival-calendar",id,{__NA:true},true,"/panchang"],
  ["/festival-calendar",id,{__NA:true},true,"/festival-calendar#main-content"],
]){
  const f=fixture(path,target);f.location.hash=hash;
  f.history.replaceState(state,"",dest);eq(f.location.href,new URL(dest,"https://example.test").href);
}
// Same-document hash assignment is allowed to dispatch popstate synchronously.
{
 const f=fixture();f.location.hash=id;
 f.window.dispatchEvent(new Event("popstate"));
 f.history.replaceState({__NA:true},"","/festival-calendar");eq(f.location.hash,"#"+id);
 // Real back navigation to no hash must not resurrect the old selection.
 f.location.hash="";f.window.dispatchEvent(new Event("popstate"));
 f.history.replaceState({__NA:true},"","/festival-calendar");eq(f.location.hash,"");
 // Back/forward to another route/query terminates the initial guard.
 f.location.href="https://example.test/festival-calendar?other=1";f.window.dispatchEvent(new Event("popstate"));eq(f.history.replaceState,f.original);
}
for(const event of ["pagehide","naksharix:festival-fragment-hydrated"]){
 const f=fixture();f.location.hash=id;f.window.dispatchEvent(new Event(event));
 f.history.replaceState({__NA:true},"","/festival-calendar");eq(f.location.hash,"");
}
{
 const f=fixture();f.location.hash=id;f.expire();eq(f.history.replaceState,f.original);
}
{
 const f=fixture();const installed=f.history.replaceState;
 const later=function(...args){return installed.apply(this,args)};
 f.history.replaceState=later;f.window.dispatchEvent(new Event("naksharix:festival-fragment-hydrated"));
 eq(f.history.replaceState,later);f.location.hash=id;f.history.replaceState({__NA:true},"","/festival-calendar");eq(f.location.hash,"");
}
console.log("Initial festival fragment guard: "+cases+" deterministic assertions PASS");
