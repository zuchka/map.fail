import { Worker } from "bullmq";
import { redis } from "./redis";
import { runCrawl, type CrawlJobData } from "./crawler";

console.log("Worker starting…");

const worker = new Worker<CrawlJobData>(
  "crawl",
  async (job) => {
    console.log(`[Job ${job.id}] Starting crawl for run ${job.data.runId}`);
    await runCrawl(job.data, (event) => {
      void job.updateProgress(event);
      if (event.type === "progress") {
        console.log(
          `[Job ${job.id}] Progress: ${event.stats.pages} pages, ${event.stats.broken} broken`
        );
      }
    });
    console.log(`[Job ${job.id}] Crawl complete for run ${job.data.runId}`);
  },
  {
    connection: redis,
    concurrency: 2,
  }
);

worker.on("completed", (job) => {
  console.log(`[Job ${job.id}] Completed`);
});

worker.on("failed", (job, err) => {
  console.error(`[Job ${job?.id}] Failed:`, err.message);
});

worker.on("error", (err) => {
  console.error("Worker error:", err);
});

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, closing worker…");
  await worker.close();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT received, closing worker…");
  await worker.close();
  process.exit(0);
});

console.log("Worker ready, waiting for jobs…");
