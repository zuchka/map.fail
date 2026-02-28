import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create test user
  const passwordHash = await bcrypt.hash("password123", 10);
  const user = await db.user.upsert({
    where: { email: "demo@map.fail" },
    update: {},
    create: {
      email: "demo@map.fail",
      name: "Demo User",
      passwordHash,
    },
  });
  console.log(`User: ${user.email}`);

  // Create project
  const project = await db.crawlProject.upsert({
    where: { id: "seed-project-1" },
    update: {},
    create: {
      id: "seed-project-1",
      userId: user.id,
      name: "Example.com",
      domain: "https://example.com",
      seedUrls: ["https://example.com"],
      config: {
        maxDepth: 3,
        maxPages: 500,
        crawlDelayMs: 500,
        respectRobotsTxt: true,
        includePatterns: [],
        excludePatterns: [],
      },
    },
  });
  console.log(`Project: ${project.name}`);

  // Create run
  const run = await db.crawlRun.upsert({
    where: { id: "seed-run-1" },
    update: {},
    create: {
      id: "seed-run-1",
      projectId: project.id,
      status: "COMPLETE",
      startedAt: new Date(Date.now() - 60000),
      finishedAt: new Date(),
      stats: { pages: 25, broken: 4, redirects: 3 },
    },
  });
  console.log(`Run: ${run.id}`);

  // Define page nodes
  const pages = [
    { url: "https://example.com/", statusCode: 200, title: "Example Domain", depth: 0 },
    { url: "https://example.com/about", statusCode: 200, title: "About Us", depth: 1 },
    { url: "https://example.com/about/team", statusCode: 200, title: "Our Team", depth: 2 },
    { url: "https://example.com/about/history", statusCode: 200, title: "Our History", depth: 2 },
    { url: "https://example.com/blog", statusCode: 200, title: "Blog", depth: 1 },
    { url: "https://example.com/blog/post-1", statusCode: 200, title: "First Post", depth: 2 },
    { url: "https://example.com/blog/post-2", statusCode: 200, title: "Second Post", depth: 2 },
    { url: "https://example.com/blog/post-3", statusCode: 200, title: "Third Post", depth: 2 },
    { url: "https://example.com/blog/post-4", statusCode: 404, title: null, depth: 2 },
    { url: "https://example.com/blog/post-5", statusCode: 404, title: null, depth: 2 },
    { url: "https://example.com/docs", statusCode: 200, title: "Documentation", depth: 1 },
    { url: "https://example.com/docs/getting-started", statusCode: 200, title: "Getting Started", depth: 2 },
    { url: "https://example.com/docs/api", statusCode: 200, title: "API Reference", depth: 2 },
    { url: "https://example.com/docs/guides", statusCode: 200, title: "Guides", depth: 2 },
    { url: "https://example.com/docs/old-guide", statusCode: 404, title: null, depth: 2 },
    { url: "https://example.com/products", statusCode: 200, title: "Products", depth: 1 },
    { url: "https://example.com/products/alpha", statusCode: 200, title: "Product Alpha", depth: 2 },
    { url: "https://example.com/products/beta", statusCode: 200, title: "Product Beta", depth: 2 },
    { url: "https://example.com/products/legacy", statusCode: 301, title: null, depth: 2, redirectTo: "https://example.com/products/alpha" },
    { url: "https://example.com/pricing", statusCode: 200, title: "Pricing", depth: 1 },
    { url: "https://example.com/contact", statusCode: 200, title: "Contact", depth: 1 },
    { url: "https://example.com/careers", statusCode: 302, title: null, depth: 1, redirectTo: "https://jobs.example.com" },
    { url: "https://example.com/status", statusCode: 503, title: null, depth: 1 },
    { url: "https://example.com/admin", statusCode: 403, title: null, depth: 1 },
    { url: "https://example.com/old-blog", statusCode: 301, title: null, depth: 1, redirectTo: "https://example.com/blog" },
  ];

  // Delete existing and re-insert
  await db.pageNode.deleteMany({ where: { runId: run.id } });
  await db.linkEdge.deleteMany({ where: { runId: run.id } });

  for (const page of pages) {
    await db.pageNode.create({
      data: {
        runId: run.id,
        url: page.url,
        statusCode: page.statusCode,
        title: page.title ?? null,
        depth: page.depth,
        contentType: page.statusCode === 200 ? "text/html" : null,
        redirectTo: (page as any).redirectTo ?? null,
        responseMs: page.statusCode === 200 ? Math.floor(Math.random() * 300) + 50 : null,
      },
    });
  }

  // Create edges
  const edges = [
    { from: "https://example.com/", to: "https://example.com/about" },
    { from: "https://example.com/", to: "https://example.com/blog" },
    { from: "https://example.com/", to: "https://example.com/docs" },
    { from: "https://example.com/", to: "https://example.com/products" },
    { from: "https://example.com/", to: "https://example.com/pricing" },
    { from: "https://example.com/", to: "https://example.com/contact" },
    { from: "https://example.com/about", to: "https://example.com/about/team" },
    { from: "https://example.com/about", to: "https://example.com/about/history" },
    { from: "https://example.com/about", to: "https://example.com/careers" },
    { from: "https://example.com/blog", to: "https://example.com/blog/post-1" },
    { from: "https://example.com/blog", to: "https://example.com/blog/post-2" },
    { from: "https://example.com/blog", to: "https://example.com/blog/post-3" },
    { from: "https://example.com/blog", to: "https://example.com/blog/post-4", anchor: "Deleted Post" },
    { from: "https://example.com/blog", to: "https://example.com/blog/post-5", anchor: "Another Deleted" },
    { from: "https://example.com/blog/post-1", to: "https://example.com/blog/post-4", anchor: "See also" },
    { from: "https://example.com/docs", to: "https://example.com/docs/getting-started" },
    { from: "https://example.com/docs", to: "https://example.com/docs/api" },
    { from: "https://example.com/docs", to: "https://example.com/docs/guides" },
    { from: "https://example.com/docs", to: "https://example.com/docs/old-guide", anchor: "Old Guide" },
    { from: "https://example.com/docs/getting-started", to: "https://example.com/docs/old-guide", anchor: "Legacy docs" },
    { from: "https://example.com/products", to: "https://example.com/products/alpha" },
    { from: "https://example.com/products", to: "https://example.com/products/beta" },
    { from: "https://example.com/products", to: "https://example.com/products/legacy" },
    { from: "https://example.com/products/alpha", to: "https://example.com/products/legacy" },
    { from: "https://example.com/pricing", to: "https://example.com/products/alpha" },
    { from: "https://example.com/contact", to: "https://example.com/status" },
  ];

  for (const edge of edges) {
    await db.linkEdge.create({
      data: {
        runId: run.id,
        fromUrl: edge.from,
        toUrl: edge.to,
        anchorText: (edge as any).anchor ?? null,
        isExternal: false,
      },
    });
  }

  console.log(`Created ${pages.length} nodes, ${edges.length} edges`);
  console.log("\nSeed complete!");
  console.log("Demo credentials: demo@map.fail / password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
