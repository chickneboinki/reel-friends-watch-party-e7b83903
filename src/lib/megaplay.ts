// MegaPlay hosts the anime library (sub + English dub). Only these hosts may pass the relay.
const ALLOWED = ["megaplay.buzz", "nexabloom.top", "nekotube.cc", "mysubsplay.com", "emeralddrift.world"];
export function isMegaHost(url: string): boolean {
  try { const u = new URL(url); return u.protocol === "https:" && ALLOWED.some(h => u.hostname === h || u.hostname.endsWith(`.${h}`)); } catch { return false; }
}
export const megaRelay = (url: string) => `/api/megaplay?u=${encodeURIComponent(url)}`;
