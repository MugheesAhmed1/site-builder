// A small per-visitor rate limit for the API routes: at most 12 calls a minute from one address
// (fewer where a route asks for it).
// It lives in the server's memory, so each warm instance keeps its own count.
const hits = new Map<string, number[]>();

/** True when this address has made more than `max` calls in the last minute. */
export function limited(ip: string, max = 12): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}
