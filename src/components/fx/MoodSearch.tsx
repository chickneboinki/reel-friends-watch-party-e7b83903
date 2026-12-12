import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Sparkles, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { moodRecommendations, type MoodResult } from "@/lib/mood.functions";
import { supabase } from "@/integrations/supabase/client";
import { Grid } from "./Shell";
export function MoodSearch() {
  const recommend = useServerFn(moodRecommendations);
  const [mood, setMood] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [result, setResult] = useState<MoodResult | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const request = async () => {
    if (locked.current || mood.trim().length < 3) return;
    locked.current = true; setBusy(true); setSignedOut(false);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { setSignedOut(true); return; }
      setResult(await recommend({ data: { mood: mood.trim() } }));
    } catch { setResult({ items: [], error: "Couldn't find mood picks right now. Try title search instead." }); }
    finally { locked.current = false; setBusy(false); }
  };
  return <section className="mb-8 border-b border-border pb-8">
    <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold"><Sparkles className="size-5 text-primary" />What’s the mood?</h2>
    <form className="flex flex-col gap-3 sm:flex-row" onSubmit={event => { event.preventDefault(); void request(); }}>
      <Input aria-label="Your watching mood" maxLength={240} value={mood} onChange={event => setMood(event.target.value)} placeholder="A funny anime for a late night with friends…" />
      <Button type="submit" disabled={busy || mood.trim().length < 3} className="shrink-0">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}{busy ? "Finding picks…" : "Find my picks"}</Button>
    </form>
    {signedOut && <p className="mt-3 text-sm text-muted-foreground"><Link to="/auth" className="text-primary underline">Sign in</Link> for mood picks.</p>}
    {result?.error && <p role="alert" className="mt-3 text-sm text-muted-foreground">{result.error}</p>}
    {Boolean(result?.items.length) && <div className="mt-6"><Grid items={result?.items ?? []} type="movie" /></div>}
  </section>;
}
