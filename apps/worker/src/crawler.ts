import { CheerioCrawler, RequestQueue, KeyValueStore } from "crawlee";
import { db } from "./db";
import { extractLinks } from "./extractor";

export interface CrawlJobData {
  runId: string;
  projectId: string;
  domain: string;
  seedUrls: string[];
  config: {
    maxDepth: number;
    maxPages: number;
    crawlDelayMs: number;
    respectRobotsTxt: boolean;
    includePatterns: string[];
    excludePatterns: string[];
  };
}

export type ProgressEvent =
  | { type: "progress"; runId: string; stats: { pages: number; broken: number; redirects: number } }
  | { type: "complete"; runId: string }
  | { type: "error"; runId: string; error: string };

export type ProgressFn = (event: ProgressEvent) => void;

async function getStats(runId: string) {
  const [pages, broken, redirects] = await Promise.all([
    db.pageNode.count({ where: { runId } }),
    db.pageNode.count({ where: { runId, statusCode: { gte: 400 } } }),
    db.pageNode.count({ where: { runId, statusCode: { gte: 300, lt: 400 } } }),
  ]);
  return { pages, broken, redirects };
}

export async function runCrawl(data: CrawlJobData, onProgress: ProgressFn) {
  const { runId, domain, seedUrls, config } = data;

  await db.crawlRun.update({
    where: { id: runId },
    data: { status: "RUNNING", startedAt: new Date() },
  });

  // Use a unique storage dir per run to avoid conflicts
  process.env.CRAWLEE_STORAGE_DIR = `${process.env.CRAWLEE_STORAGE_DIR ?? "/tmp/crawlee"}/${runId}`;

  try {
    const crawler = new CheerioCrawler({
      maxRequestsPerCrawl: config.maxPages,
      maxConcurrency: 3,
      navigationTimeoutSecs: 20,
      requestHandlerTimeoutSecs: 30,
      minConcurrency: 1,

      async requestHandler({ request, $, enqueueLinks }) {
        const url = request.url;
        const depth = (request.userData?.depth as number) ?? 0;
        const title = $("title").first().text().trim() || null;
        const contentType = request.headers?.["content-type"] ?? null;
        const responseMs = request.userData?.responseMs as number | undefined;

        await db.pageNode.upsert({
          where: { runId_url: { runId, url } },
          create: {
            runId,
            url,
            statusCode: 200,
            title,
            depth,
            contentType: typeof contentType === "string" ? contentType.split(";")[0] : null,
            responseMs: responseMs ?? null,
          },
          update: {
            statusCode: 200,
            title,
            contentType: typeof contentType === "string" ? contentType.split(";")[0] : null,
          },
        });

        if (depth < config.maxDepth) {
          const links = extractLinks($, url, domain, {
            includePatterns: config.includePatterns,
            excludePatterns: config.excludePatterns,
          });

          // Batch insert edges
          const edgeData = links.map((link) => ({
            runId,
            fromUrl: url,
            toUrl: link.href,
            anchorText: link.text || null,
            isExternal: link.isExternal,
          }));

          if (edgeData.length > 0) {
            await db.linkEdge.createMany({ data: edgeData, skipDuplicates: true });
          }

          // Enqueue internal links only
          const internalUrls = links
            .filter((l) => !l.isExternal)
            .map((l) => l.href);

          if (internalUrls.length > 0) {
            await enqueueLinks({
              urls: internalUrls,
              userData: { depth: depth + 1 },
            });
          }
        }

        if (config.crawlDelayMs > 0) {
          await new Promise((r) => setTimeout(r, config.crawlDelayMs));
        }

        const stats = await getStats(runId);
        onProgress({ type: "progress", runId, stats });
      },

      async failedRequestHandler({ request }) {
        const statusCode = (request as any).errorMessages?.includes("404") ? 404 :
          (request as any).statusCode ?? 0;
        await db.pageNode.upsert({
          where: { runId_url: { runId, url: request.url } },
          create: {
            runId,
            url: request.url,
            statusCode,
            depth: (request.userData?.depth as number) ?? 0,
          },
          update: { statusCode },
        });
        const stats = await getStats(runId);
        onProgress({ type: "progress", runId, stats });
      },
    });

    await crawler.run(seedUrls.map((url) => ({
      url,
      userData: { depth: 0 },
    })));

    await db.crawlRun.update({
      where: { id: runId },
      data: {
        status: "COMPLETE",
        finishedAt: new Date(),
        stats: await getStats(runId),
      },
    });
    onProgress({ type: "complete", runId });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(`Crawl ${runId} failed:`, error);
    await db.crawlRun.update({
      where: { id: runId },
      data: {
        status: "FAILED",
        finishedAt: new Date(),
        stats: { errorMessage: error },
      },
    });
    onProgress({ type: "error", runId, error });
    throw err;
  }
}
