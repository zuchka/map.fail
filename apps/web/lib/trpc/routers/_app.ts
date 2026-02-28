import { router } from "../server";
import { projectsRouter } from "./projects";
import { crawlRouter } from "./crawl";
import { nodesRouter } from "./nodes";
import { mapsRouter } from "./maps";

export const appRouter = router({
  projects: projectsRouter,
  crawl: crawlRouter,
  nodes: nodesRouter,
  maps: mapsRouter,
});

export type AppRouter = typeof appRouter;
