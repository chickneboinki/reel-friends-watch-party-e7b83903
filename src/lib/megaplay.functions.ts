import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchMegaPlay } from "./megaplay.server";

const input = z.object({ aniId: z.number().int().positive().nullable(), malId: z.number().int().positive().nullable(), episode: z.number().int().min(1).max(5000) });

/** Resolves MegaPlay's direct HLS stream for both Japanese (sub) and English dub. */
export const resolveMegaPlay = createServerFn({ method: "GET" })
  .inputValidator((v: unknown) => input.parse(v))
  .handler(async ({ data }) => {
    const [sub, dub] = await Promise.all([fetchMegaPlay({ ...data, audio: "sub" }), fetchMegaPlay({ ...data, audio: "dub" })]);
    return { sub, dub };
  });
