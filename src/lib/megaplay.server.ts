import { createDecipheriv } from "node:crypto";
import { megaRelay } from "./megaplay";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";
// Static key/IV published in MegaPlay's own player script (newclient.min.js).
const KEY = Buffer.from("i?LMTAx0Q6,:}50U".padEnd(32, "\0"));
const IV = Buffer.from("W0;27ToaUpl_P%'c");

export type MegaResult = { url: string | null; subtitles: { label: string; src: string }[]; intro: { start: number; end: number } | null; error: string | null };

export async function fetchMegaPlay(d: { aniId: number | null; malId: number | null; episode: number; audio: "sub" | "dub" }): Promise<MegaResult> {
  const fail = (error: string): MegaResult => ({ url: null, subtitles: [], intro: null, error });
  const embeds = [d.aniId ? `https://megaplay.buzz/stream/ani/${d.aniId}/${d.episode}/${d.audio}` : null, d.malId ? `https://megaplay.buzz/stream/mal/${d.malId}/${d.episode}/${d.audio}` : null].filter(Boolean) as string[];
  for (const embed of embeds) {
    try {
      const page = await fetch(embed, { headers: { "User-Agent": UA, Referer: "https://megaplay.buzz/" }, signal: AbortSignal.timeout(8000) });
      if (page.status === 429 || page.status === 403) return fail("MegaPlay is limiting requests right now.");
      const html = (await page.text()).slice(0, 200_000);
      const id = /data-id="(\d{1,12})"/.exec(html)?.[1];
      if (!id) continue;
      const res = await fetch(`https://megaplay.buzz/stream/getSources?id=${id}&type=${d.audio}`, { headers: { "User-Agent": UA, Referer: embed, "X-Requested-With": "XMLHttpRequest" }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const j = JSON.parse((await res.text()).slice(0, 200_000)) as { enc?: string; sources?: { file?: string }; tracks?: { file?: string; label?: string; kind?: string }[]; intro?: { start: number; end: number } };
      let file = j.sources?.file ?? "";
      if (!file && j.enc) {
        const dec = createDecipheriv("aes-256-cbc", KEY, IV);
        const raw = Buffer.from(j.enc.replace(/-/g, "+").replace(/_/g, "/"), "base64");
        file = (JSON.parse(Buffer.concat([dec.update(raw), dec.final()]).toString("utf8")) as { file?: string }).file ?? "";
      }
      if (!/^https:\/\//.test(file)) continue;
      const subtitles = (j.tracks ?? []).filter(t => t.kind === "captions" && t.file?.startsWith("https://")).slice(0, 30).map(t => ({ label: (t.label ?? "Subtitles").slice(0, 60), src: megaRelay(t.file!) }));
      return { url: megaRelay(file), subtitles, intro: j.intro && j.intro.end > 0 ? j.intro : null, error: null };
    } catch { /* try next id form */ }
  }
  return fail(`MegaPlay has no ${d.audio === "dub" ? "English dub" : "sub"} for this episode.`);
}
