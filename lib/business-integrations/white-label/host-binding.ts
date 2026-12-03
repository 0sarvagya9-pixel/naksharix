// Only hosts explicitly attached by the operator participate in public branding.
// Use the incoming HTTP authority, never a client-supplied forwarded-host header.
export function publicBrandBinding(authority: string | null, bindings = process.env.B2B_WHITE_LABEL_PUBLIC_HOSTS) {
  if (!authority || !bindings) return null;
  const hostname = authority.toLowerCase().replace(/:443$/, "").replace(/\.$/, "");
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(hostname) ||
      /(?:^|\.)(?:naksharix\.com|vercel\.app|localhost|local|internal|test|invalid|onion)$/.test(hostname)) return null;
  for (const binding of bindings.split(",")) {
    const [host, profileId, ...extra] = binding.trim().split("=");
    if (host !== hostname) continue;
    // A misconfigured attached host remains isolated from the main application.
    return { hostname, profileId: extra.length === 0 && /^[a-zA-Z0-9_-]{1,100}$/.test(profileId || "") ? profileId : null };
  }
  return null;
}
