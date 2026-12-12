import { createFileRoute } from "@tanstack/react-router";
import { isMegaHost, megaRelay } from "@/lib/megaplay";

function rewrite(text: string, base: string) {
  const abs = (u: string) => { try { return new URL(u, base).toString(); } catch { return u; } };
  return text.split(/\r?\n/).map(line => {
    const t = line.trim();
    if (!t) return line;
    if (t.startsWith("#")) return line.replace(/URI="([^"]+)"/g, (_m, u: string) => `URI="${megaRelay(abs(u))}"`);
    return megaRelay(abs(t));
  }).join("\n");
}

// Fixed-host relay: only MegaPlay and its CDNs, never arbitrary URLs.
export const Route = createFileRoute("/api/megaplay")({ server: { handlers: { GET: async ({ request }) => {
  const target = new URL(request.url).searchParams.get("u") ?? "";
  if (target.length > 4096 || !isMegaHost(target)) return new Response("Blocked destination", { status: 403 });
  const range = request.headers.get("range");
  const up = await fetch(target, { redirect: "follow", headers: { Referer: "https://megaplay.buzz/", Origin: "https://megaplay.buzz", "User-Agent": request.headers.get("user-agent") ?? "Mozilla/5.0", ...(range ? { Range: range } : {}) } }).catch(() => null);
  if (!up) return new Response("Unreachable", { status: 502 });
  if (!isMegaHost(up.url || target)) return new Response("Blocked redirect", { status: 403 });
  const path = new URL(target).pathname;
  if (up.ok && /\.m3u8$/i.test(path)) {
    const text = await up.text();
    if (text.length > 2_000_000) return new Response("Too large", { status: 413 });
    return new Response(rewrite(text, up.url || target), { headers: { "content-type": "application/vnd.apple.mpegurl", "cache-control": "no-store" } });
  }
  const headers = new Headers();
  for (const h of ["content-length", "content-range", "accept-ranges"]) { const v = up.headers.get(h); if (v) headers.set(h, v); }
  headers.set("content-type", /\.vtt$/i.test(path) ? "text/vtt" : "video/mp2t");
  headers.set("cache-control", "public, max-age=3600");
  return new Response(up.body, { status: up.status, headers });
} } } });
