import { Queue, QueueEvents } from "bullmq";
import { emitter } from "~/lib/emitter";

export type CrawlJobData = {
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
};

// Parse the Redis URL into ioredis-compatible config
function getRedisConfig() {
  const url = process.env.REDIS_URL ?? "redis://localhost:6379";
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port) || 6379,
    password: parsed.password || undefined,
    maxRetriesPerRequest: null as null,
    enableReadyCheck: false,
  };
}

export const crawlQueue = new Queue<CrawlJobData>("crawl", {
  connection: getRedisConfig(),
});

// Bridge Redis progress events → EventEmitter for SSE
const queueEvents = new QueueEvents("crawl", { connection: getRedisConfig() });
queueEvents.on("progress", ({ data }: { data: any }) => {
  if (data?.runId) {
    emitter.emit(`run:${data.runId}`, data);
  }
});
