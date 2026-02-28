import { z } from "zod";
import { router, protectedProcedure } from "../server";
import { crawlQueue } from "~/lib/queue";

const crawlConfigSchema = z.object({
  maxDepth: z.number().min(1).max(10).default(3),
  maxPages: z.number().min(10).max(2000).default(500),
  crawlDelayMs: z.number().min(0).default(500),
  respectRobotsTxt: z.boolean().default(true),
  includePatterns: z.array(z.string()).default([]),
  excludePatterns: z.array(z.string()).default([]),
});

export const crawlRouter = router({
  startRun: protectedProcedure
    .input(z.object({ projectId: z.string(), config: crawlConfigSchema }))
    .mutation(async ({ ctx, input }) => {
      const project = await ctx.db.crawlProject.findFirstOrThrow({
        where: { id: input.projectId, userId: ctx.user.id },
      });
      const run = await ctx.db.crawlRun.create({
        data: { projectId: project.id, status: "PENDING" },
      });
      await crawlQueue.add("crawl", {
        runId: run.id,
        projectId: project.id,
        domain: project.domain,
        seedUrls: project.seedUrls,
        config: input.config,
      });
      return run;
    }),

  cancelRun: protectedProcedure
    .input(z.object({ runId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.crawlRun.update({
        where: { id: input.runId },
        data: { status: "CANCELLED" },
      });
      const jobs = await crawlQueue.getJobs(["wait", "active"]);
      const job = jobs.find((j) => j.data.runId === input.runId);
      await job?.remove();
    }),

  getRun: protectedProcedure
    .input(z.object({ runId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.crawlRun.findUniqueOrThrow({
        where: { id: input.runId },
        include: { project: true },
      });
    }),
});
