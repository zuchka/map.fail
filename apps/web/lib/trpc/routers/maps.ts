import { z } from "zod";
import { router, protectedProcedure, publicProcedure } from "../server";

export const mapsRouter = router({
  createShare: protectedProcedure
    .input(z.object({ runId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.worldMapArtifact.findFirst({
        where: { runId: input.runId },
      });
      if (existing) return { shareToken: existing.shareToken };
      const artifact = await ctx.db.worldMapArtifact.create({
        data: {
          runId: input.runId,
          layoutSeed: Math.random(),
          theme: "atlas",
        },
      });
      return { shareToken: artifact.shareToken };
    }),

  getByToken: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.worldMapArtifact.findUniqueOrThrow({
        where: { shareToken: input.token },
        include: { run: { include: { project: true } } },
      });
    }),
});
