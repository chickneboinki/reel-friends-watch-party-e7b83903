import { generateEmbeddings } from "@lovable.dev/ai-gateway";
import type { TmdbItem } from "./tmdb.functions";

type Result = { items: TmdbItem[]; error: string | null };
let catalog: { expires: number; items: TmdbItem[]; vectors: number[][] } | null = null;
let catalogJob: Promise<void> | null = null;
const cache = new Map<string, { expires: number; result: Result }>();
const users = new Map<string, number>();
const schemaItem = (x: unknown): x is TmdbItem => typeof x === "object" && x !== null && "id" in x && typeof x.id === "number" && "overview" in x && typeof x.overview === "string";
async function loadCatalog() {
  if (catalog && catalog.expires > Date.now()) return;
  if (catalogJob) return catalogJob;
  catalogJob = (async () => {
    const key = process.env["TMDB_API_KEY"];
    if (!key) throw new Error("Catalog unavailable");
    const groups = await Promise.all(["/trending/movie/week", "/trending/tv/week", "/discover/tv"].map(async path => {
      const url = new URL(`https://api.themoviedb.org/3${path}`);
      url.searchParams.set("include_adult", "false");
      if (path === "/discover/tv") { url.searchParams.set("with_genres", "16"); url.searchParams.set("with_original_language", "ja"); }
      if (key.length <= 40) url.searchParams.set("api_key", key);
      const response = await fetch(url, { headers: key.length > 40 ? { Authorization: `Bearer ${key}` } : {} });
      if (!response.ok) throw new Error("Catalog unavailable");
      const data = await response.json() as { results?: unknown[] };
      return (data.results ?? []).filter(schemaItem).slice(0, 16).map(x => ({ ...x, media_type: path.includes("movie") ? "movie" : "tv" }));
    }));
    const items = groups.flat().filter((item, index, all) => all.findIndex(x => x.id === item.id && x.media_type === item.media_type) === index);
    if (!items.length) throw new Error("No catalog titles");
    const embedded = await generateEmbeddings({ model: "google/gemini-embedding-2", input: items.map(item => `${item.title ?? item.name}. ${item.overview?.slice(0, 500)}`) }, { maxRetries: 0 });
    const vectors = items.map((_, index) => {
      const vector = embedded.data.find(row => row.index === index)?.embedding;
      if (!Array.isArray(vector)) throw new Error("Invalid vectors");
      return vector;
    });
    catalog = { expires: Date.now() + 6 * 3600000, items, vectors };
  })().finally(() => { catalogJob = null; });
  return catalogJob;
}
function similarity(a: number[], b: number[]) {
  if (a.length !== b.length) return -1;
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] ?? 0, y = b[i] ?? 0; dot += x * y; aa += x * x; bb += y * y; }
  return aa && bb ? dot / Math.sqrt(aa * bb) : -1;
}
export async function recommendMood(mood: string, userId: string): Promise<Result> {
  const normalized = mood.toLowerCase().trim();
  const found = cache.get(normalized);
  if (found && found.expires > Date.now()) return found.result;
  const now = Date.now();
  if (now - (users.get(userId) ?? 0) < 30000) return { items: [], error: "Please wait 30 seconds before another mood search." };
  if (users.size > 500) users.clear();
  users.set(userId, now);
  try {
    await loadCatalog();
    const selected = catalog;
    if (!selected) throw new Error("Catalog unavailable");
    const response = await generateEmbeddings({ model: "google/gemini-embedding-2", input: mood }, { maxRetries: 0 });
    const vector = response.data[0]?.embedding;
    if (!Array.isArray(vector)) throw new Error("Invalid mood vector");
    const items = selected.items.map((item, index) => ({ item, score: similarity(vector, selected.vectors[index] ?? []) })).sort((a, b) => b.score - a.score).slice(0, 4).map(row => row.item);
    const result = { items, error: null };
    if (cache.size >= 50) { const first = cache.keys().next().value; if (first) cache.delete(first); }
    cache.set(normalized, { expires: now + 6 * 3600000, result });
    return result;
  } catch (error) {
    console.error("Mood recommendations unavailable", error instanceof Error ? error.name : "Unknown error");
    return { items: [], error: "Mood recommendations are unavailable right now. Your title search still works." };
  }
}
