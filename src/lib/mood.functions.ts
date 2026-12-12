import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { TmdbItem } from "./tmdb.functions";
import { recommendMood } from "./mood.server";
export type MoodResult = { items: TmdbItem[]; error: string | null };
export const moodRecommendations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ mood: z.string().trim().min(3).max(240) }))
  .handler(async ({ data, context }): Promise<MoodResult> => recommendMood(data.mood, context.userId));
