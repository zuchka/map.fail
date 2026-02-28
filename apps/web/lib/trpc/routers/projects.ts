import { z } from "zod";
import { router, protectedProcedure } from "../server";

const crawlConfigSchema = z.object({
  maxDepth: z.number().min(1).max(10).default(3),
  maxPages: z.number().min(10).max(2000).default(500),
  crawlDelayMs: z.number().min(0).default(500),
  respectRobotsTxt: z.boolean().default(true),
  includePatterns: z.array(z.string()).default([]),
  excludePatterns: z.array(z.string()).default([]),
});

export const projectsRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        domain: z.string().url(),
        seedUrls: z.array(z.string().url()).min(1),
        config: crawlConfigSchema,
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.crawlProject.create({
        data: { ...input, userId: ctx.user.id },
      });
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.crawlProject.findMany({
      where: { userId: ctx.user.id },
      include: {
        runs: { orderBy: { startedAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.crawlProject.findFirstOrThrow({
        where: { id: input.id, userId: ctx.user.id },
        include: {
          runs: { orderBy: { startedAt: "desc" } },
        },
      });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.crawlProject.deleteMany({
        where: { id: input.id, userId: ctx.user.id },
      });
    }),
});
