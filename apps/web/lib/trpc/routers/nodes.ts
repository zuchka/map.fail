import { z } from "zod";
import { router, protectedProcedure } from "../server";

export const nodesRouter = router({
  referrers: protectedProcedure
    .input(z.object({ runId: z.string(), url: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.linkEdge.findMany({
        where: { runId: input.runId, toUrl: input.url },
        take: 50,
      });
    }),

  broken: protectedProcedure
    .input(z.object({ runId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.pageNode.findMany({
        where: { runId: input.runId, statusCode: { gte: 400 } },
        orderBy: { statusCode: "asc" },
      });
    }),
});
