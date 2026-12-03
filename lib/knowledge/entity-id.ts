// Source keys remain verbatim; URI-escape the key to avoid namespace collisions.
export function canonicalEntityId(kind: string, key: string): string {
  if (!/^[a-z][a-z0-9-]*$/.test(kind) || !key.length || key !== key.trim()) throw new Error("Invalid entity key");
  return kind + ":" + key.split(":").map(segment=>encodeURIComponent(segment)).join(":");
}
