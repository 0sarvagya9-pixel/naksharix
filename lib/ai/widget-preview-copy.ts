import data from "@/lib/localization/ai-widget-drafts.json";
type Copy=Readonly<Record<string,string>>;
type Topic={name:string;prompt:string};
type Pack={labels:Copy;topics:readonly Topic[]};
export function resolveAiWidgetDraft(english:Copy,topics:readonly {names:readonly string[];prompts:readonly string[]}[],previewCode: string|undefined,enabled:boolean):Pack|undefined {
 if(!enabled||!previewCode||data.status!=="DRAFT_NATIVE_REVIEW_REQUIRED"||data.releaseAuthorized!==false)return undefined;
 const packs:Readonly<Record<string,Pack>>=data.packs;
 if(!Object.hasOwn(packs,previewCode))return undefined;
 const expected:Copy=data.source.labels,keys=Object.keys(english);
 if(Object.keys(expected).length!==keys.length||!keys.every(key=>Object.hasOwn(expected,key)&&expected[key]===english[key]))return undefined;
 if(topics.length!==data.source.topics.length||!topics.every((t,i)=>t.names[0]===data.source.topics[i].name&&t.prompts[0]===data.source.topics[i].prompt))return undefined;
 const result=packs[previewCode];
 if(Object.keys(result.labels).length!==keys.length||!keys.every(key=>Object.hasOwn(result.labels,key)&&typeof result.labels[key]==="string"&&result.labels[key].trim())||result.topics.length!==topics.length||!result.topics.every((t,i)=>typeof t.name==="string"&&t.name.trim()&&typeof t.prompt==="string"&&(!data.source.topics[i].prompt||t.prompt.trim())))return undefined;
 return result;
}
