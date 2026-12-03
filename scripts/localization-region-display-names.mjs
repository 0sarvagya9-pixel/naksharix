// Exact CLDR territory names for detecting a country supplied as a planet or lunar mansion.
const locales = JSON.parse(process.argv[2]);
const names = {};
const english = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
const regions=[];
for(let a=65;a<=90;a++) for(let b=65;b<=90;b++){
  const code=String.fromCharCode(a,b);
  if(english.of(code))regions.push(code);
}
for(const locale of locales){
  let display;
  if(locale!=="hinglish" && Intl.DisplayNames.supportedLocalesOf([locale],{localeMatcher:"lookup"}).length){
    const exact = new Intl.DisplayNames(locale,{type:"region",fallback:"none"});
    if(new Intl.Locale(exact.resolvedOptions().locale).language===new Intl.Locale(locale).language)display=exact;
  }
  const entries={};
  for(const region of regions){
    for(const label of [english.of(region), display?.of(region)]){
      if(label && label.length>2)entries[label]=region;
    }
  }
  names[locale]=entries;
}
process.stdout.write(JSON.stringify({icu:process.versions.icu, cldr:process.versions.cldr, names}));
