// Pure selector. Never run live acceptance for a production or unpermitted build.
export function selectAcceptance({environment,branch,sha,permitMatches}){
 return environment==="preview"&&branch==="ops/naksharix-marketing-engine-20261130"&&typeof sha==="string"&&/^[a-f0-9]{40}$/.test(sha)&&permitMatches===true?"credit-only-acceptance.mjs":"acceptance.mjs";
}
