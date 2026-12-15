// Protected-token policy shared with the existing scoped offline MT validator.
// Preserve URLs, emails and placeholders as indivisible tokens. Only standalone
// PDF/OTP plurals and the exact historical 1,500-byte limit admit alternate forms.
const tokenPattern=/(?:[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}|\{\{[^{}]+\}\}|\{[A-Za-z_][A-Za-z0-9_.-]*\}|%[sdif]|https?:\/\/[^\s]+|\b(?:NAKSHARIX|Naksharix|Razorpay|OTP|PDF|UPI|INR|GST|UTC)\b|\d+(?:[.,]\d+)?)/g;
const pluralPattern=new RegExp(tokenPattern.source.replace("OTP|PDF", "OTPs?|PDFs?"),"g");
const tokens=(text,pattern=tokenPattern)=>[...text.matchAll(pattern)].map(m=>m[0]).sort();
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const plural=token=>token==="PDFs"||token==="OTPs";
const singular=token=>plural(token)?token.slice(0,-1):token;
export function legacyProtectedTokensMatch(unit,text){return equal(tokens(unit.source),tokens(text));}
export function protectedTokensMatch(unit,text){
 const source=unit.source;
 if(unit.id==="ai.widget.invalidFile"&&source==="Choose a plain-text (.txt) file up to 1,500 bytes."){
  const actual=tokens(text);
  return equal(actual,tokens(source))||equal(actual,["1500"]);
 }
 const expanded=tokens(source,pluralPattern);
 if(expanded.some(plural))return equal(expanded.map(singular).sort(),tokens(text,pluralPattern).map(singular).sort());
 return equal(tokens(source),tokens(text));
}
