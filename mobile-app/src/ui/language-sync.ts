export type AppLocale = "en" | "hi" | "hinglish";
export type PreferenceState = "device" | "loading" | "saving" | "synced" | "unavailable";
type Snapshot = {locale:AppLocale; connected:boolean; status:PreferenceState};
type Services = {
  local:()=>Promise<string|null>;
  store:(value:AppLocale|null)=>Promise<void>;
  session:()=>Promise<string|null>;
  onSession:(listener:(token:string|null)=>void)=>()=>void;
  read:(token:string)=>Promise<unknown>;
  write:(token:string,value:AppLocale)=>Promise<unknown>;
};

export function savedLocale(value:unknown):AppLocale|undefined {
  return value==="en" || value==="hi" || value==="hinglish" ? value : undefined;
}

function expiredSession(error:unknown){
  return typeof error==="object" && error!==null && "status" in error && error.status===401;
}

// A stored device selection is an explicit local override. Restoring an account
// default does not write that selection back to the account or pin it locally.
export class AppLanguageSync {
  private value:Snapshot;
  private listeners=new Set<()=>void>();
  private manual:AppLocale|undefined;
  private intent=0;
  private generation=0;
  private reading=0;
  private following:Promise<void>|undefined;
  private currentToken:Promise<string|null>=Promise.resolve(null);
  private deviceReady:Promise<void>=Promise.resolve();
  private deviceWrites:Promise<void>=Promise.resolve();
  private accountWrites:Promise<void>=Promise.resolve();

  constructor(private readonly fallback:AppLocale,private readonly services:Services){
    this.value={locale:fallback,connected:false,status:"device"};
  }

  snapshot=()=>this.value;
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return ()=>{this.listeners.delete(listener);};};
  private show(update:Partial<Snapshot>){
    this.value={...this.value,...update};
    for(const listener of this.listeners)listener();
  }

  start=()=>{
    const generation=++this.generation;
    const intent=this.intent;
    this.deviceReady=this.services.local().then(value=>{
      if(generation!==this.generation || intent!==this.intent || this.manual)return;
      this.manual=savedLocale(value);
      this.show({locale:this.manual??this.fallback});
    }).catch(()=>{});
    const setSession=(token:Promise<string|null>)=>{
      this.currentToken=token;
      this.following=undefined;
      this.reading++;
      this.show({locale:this.manual??this.fallback,connected:false,status:"device"});
      void this.refresh();
    };
    const unsubscribe=this.services.onSession(token=>setSession(Promise.resolve(token)));
    setSession(this.services.session().catch(()=>null));
    return ()=>{unsubscribe();this.generation++;this.reading++;this.currentToken=Promise.resolve(null);};
  };

  private persist(value:AppLocale|null){
    const save=this.deviceWrites.then(()=>this.services.store(value));
    this.deviceWrites=save.catch(()=>{});
    return save;
  }

  select=(next:AppLocale)=>{
    if(!savedLocale(next))return;
    const intent=++this.intent;
    this.following=undefined;
    const tokenAtSelection=this.currentToken;
    this.reading++;
    this.manual=next;
    this.show({locale:next,status:this.value.connected?"saving":"device"});
    const local=this.persist(next).then(()=>true,()=>false);
    const active=()=>intent===this.intent && tokenAtSelection===this.currentToken;
    this.accountWrites=this.accountWrites.then(async()=>{
      const token=await tokenAtSelection;
      if(!active())return;
      if(!token){const stored=await local;if(active())this.show({connected:false,status:stored?"device":"unavailable"});return;}
      this.show({connected:true,status:"saving"});
      try {
        const result=await this.services.write(token,next);
        if(result!==next)throw Error("Language preference acknowledgement did not match.");
        if(active())this.show({status:"synced"});
      } catch(error) {
        if(active())this.show({status:"unavailable",connected:!expiredSession(error)});
      }
    });
    return this.accountWrites;
  };

  refresh=()=>this.following??this.readAccount(false);
  useAccountDefault=()=>{
    const request=this.readAccount(true);
    this.following=request;
    void request.finally(()=>{if(this.following===request)this.following=undefined;});
    return request;
  };

  private async readAccount(replaceManual:boolean){
    const intent=replaceManual?++this.intent:this.intent;
    const read=++this.reading;
    const tokenAtRequest=this.currentToken;
    const active=()=>intent===this.intent && read===this.reading && tokenAtRequest===this.currentToken;
    await this.deviceReady;
    await this.accountWrites;
    const token=await tokenAtRequest;
    if(!active())return;
    if(!token){this.show({connected:false,locale:this.manual??this.fallback,status:"device"});return;}
    if(!this.manual || replaceManual)this.show({status:"loading"});
    try {
      const result=await this.services.read(token);
      if(result!==null && !savedLocale(result))throw Error("Invalid saved UI language.");
      if(!active())return;
      if(this.manual&&!replaceManual){
        this.show({connected:true,status:this.manual===result?"synced":"device"});
        return;
      }
      if(replaceManual){
        await this.persist(null);
        if(!active())return;
        this.manual=undefined;
      }
      this.show({connected:true,locale:savedLocale(result)??this.fallback,status:"synced"});
    } catch(error) {
      if(active())this.show(expiredSession(error)
        ? {status:"unavailable",connected:false,locale:this.manual??this.fallback}
        : {status:"unavailable",connected:true});
    }
  }
}
