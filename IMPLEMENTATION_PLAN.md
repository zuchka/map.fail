# map.fail — The 404 Cartographer
## Detailed Implementation Plan

**Stack:** Next.js 15 (App Router) · TypeScript · PostgreSQL + Prisma · BullMQ + Redis · Crawlee · D3.js · tRPC · shadcn/ui · Docker Compose

---

## Table of Contents

1. [Phase 1 — Project Skeleton](#phase-1--project-skeleton-days-12)
2. [Phase 2 — Database & Auth](#phase-2--database--auth-days-12)
3. [Phase 3 — Crawl Engine](#phase-3--crawl-engine-days-37)
4. [Phase 4 — Map Visualization](#phase-4--map-visualization-days-612)
5. [Phase 5 — Project Management UI](#phase-5--project-management-ui-days-1014)
6. [Phase 6 — Polish & Launch Readiness](#phase-6--polish--launch-readiness-days-1316)
7. [File Structure Reference](#file-structure-reference)
8. [Environment Variables](#environment-variables)

---

## Phase 1 — Project Skeleton (Days 1–2)

### Step 1.1 — Initialize monorepo

```bash
mkdir mapfail && cd mapfail
pnpm init
```

Create `pnpm-workspace.yaml`:
```yaml
packages:
  - "apps/*"
  - "packages/*"
```

### Step 1.2 — Bootstrap Next.js app

```bash
mkdir -p apps/web
cd apps/web
pnpm create next-app@latest . --typescript --tailwind --app --src-dir=false --import-alias="~/*"
```

Install core dependencies:
```bash
pnpm add @trpc/server @trpc/client @trpc/react-query @trpc/next @tanstack/react-query
pnpm add @prisma/client ioredis bullmq next-auth@beta
pnpm add zod superjson
pnpm add -D prisma typescript @types/node
```

### Step 1.3 — Configure tRPC

`app/lib/trpc/server.ts` — create tRPC instance with context:
```ts
import { initTRPC, TRPCError } from "@trpc/server";
import { getServerSession } from "next-auth";
import { authOptions } from "~/lib/auth";
import { db } from "~/lib/db";

export const createTRPCContext = async () => {
  const session = await getServerSession(authOptions);
  return { session, db };
};

const t = initTRPC.context<typeof createTRPCContext>().create({ transformer: superjson });

export const router = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) throw new TRPCError({ code: "UNAUTHORIZED" });
  return next({ ctx: { ...ctx, user: ctx.session.user } });
});
```

`app/lib/trpc/routers/_app.ts` — root router combining all sub-routers.

`app/api/trpc/[trpc]/route.ts` — tRPC HTTP handler:
```ts
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "~/lib/trpc/routers/_app";
import { createTRPCContext } from "~/lib/trpc/server";

const handler = (req: Request) =>
  fetchRequestHandler({ endpoint: "/api/trpc", req, router: appRouter, createContext: createTRPCContext });

export { handler as GET, handler as POST };
```

### Step 1.4 — Install and configure shadcn/ui

```bash
pnpm dlx shadcn@latest init
```

- Style: New York
- Base color: Zinc
- CSS variables: Yes

Install needed components:
```bash
pnpm dlx shadcn@latest add card input label button form slider checkbox textarea sheet progress badge table dialog
```

### Step 1.5 — Tailwind + global styles

`app/globals.css` — atlas theme CSS custom properties:
```css
:root {
  --parchment: #f5ead0;
  --ink: #1a1208;
  --gold: #c9a84c;
  --sinkhole: #7b1c1c;
  --wormhole: #00b4d8;
  --storm: #ef4444;
  --fog: #6b7280;
}
```

Serif font (Playfair Display) for map labels, monospace (JetBrains Mono) for URLs — load via `next/font` in `app/layout.tsx`.

### Step 1.6 — Docker Compose

`docker-compose.yml` at repo root:
```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: mapfail
      POSTGRES_USER: mapfail
      POSTGRES_PASSWORD: mapfail
    ports: ["5432:5432"]
    volumes: [postgres_data:/var/lib/postgresql/data]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  worker:
    build:
      context: .
      dockerfile: apps/worker/Dockerfile
    environment:
      DATABASE_URL: postgres://mapfail:mapfail@postgres:5432/mapfail
      REDIS_URL: redis://redis:6379
      CRAWLEE_STORAGE_DIR: /tmp/crawlee
    depends_on: [postgres, redis]

volumes:
  postgres_data:
```

### Step 1.7 — Environment setup

`apps/web/.env.local`:
```
DATABASE_URL="postgresql://mapfail:mapfail@localhost:5432/mapfail"
REDIS_URL="redis://localhost:6379"
NEXTAUTH_SECRET="replace-me-with-a-long-random-string"
NEXTAUTH_URL="http://localhost:3000"
```

### Step 1.8 — Middleware for auth protection

`middleware.ts` at app root:
```ts
export { default } from "next-auth/middleware";

export const config = {
  matcher: ["/app/:path*"],
};
```

All routes under `/app/` require authentication. Public routes (`/`, `/login`, `/register`, `/share/:token`) are unprotected.

---

## Phase 2 — Database & Auth (Days 1–2)

### Step 2.1 — Prisma schema

`packages/db/prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id            String         @id @default(cuid())
  email         String         @unique
  emailVerified DateTime?
  passwordHash  String?
  name          String?
  createdAt     DateTime       @default(now())
  projects      CrawlProject[]
  accounts      Account[]
  sessions      Session[]
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?
  user              User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([provider, providerAccountId])
}

model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime
  @@unique([identifier, token])
}

model CrawlProject {
  id        String     @id @default(cuid())
  userId    String
  user      User       @relation(fields: [userId], references: [id])
  name      String
  domain    String
  seedUrls  String[]
  config    Json       @default("{}")
  createdAt DateTime   @default(now())
  runs      CrawlRun[]
}

model CrawlRun {
  id         String             @id @default(cuid())
  projectId  String
  project    CrawlProject       @relation(fields: [projectId], references: [id])
  status     RunStatus          @default(PENDING)
  startedAt  DateTime?
  finishedAt DateTime?
  stats      Json               @default("{}")
  nodes      PageNode[]
  edges      LinkEdge[]
  artifacts  WorldMapArtifact[]
}

enum RunStatus {
  PENDING
  RUNNING
  COMPLETE
  FAILED
  CANCELLED
}

model PageNode {
  id          String   @id @default(cuid())
  runId       String
  run         CrawlRun @relation(fields: [runId], references: [id])
  url         String
  statusCode  Int?
  title       String?
  depth       Int      @default(0)
  contentType String?
  redirectTo  String?
  responseMs  Int?
  firstSeen   DateTime @default(now())

  @@unique([runId, url])
  @@index([runId, statusCode])
}

model LinkEdge {
  id         String   @id @default(cuid())
  runId      String
  run        CrawlRun @relation(fields: [runId], references: [id])
  fromUrl    String
  toUrl      String
  anchorText String?
  isExternal Boolean  @default(false)

  @@index([runId])
  @@index([runId, toUrl])
}

model WorldMapArtifact {
  id           String   @id @default(cuid())
  runId        String
  run          CrawlRun @relation(fields: [runId], references: [id])
  layoutSeed   Float
  theme        String   @default("atlas")
  renderParams Json     @default("{}")
  snapshotUrl  String?
  shareToken   String   @unique @default(cuid())
  createdAt    DateTime @default(now())
}
```

### Step 2.2 — Run migrations and generate client

```bash
pnpm prisma migrate dev --name init
pnpm prisma generate
```

### Step 2.3 — Prisma singleton (HMR-safe)

`app/lib/db.ts`:
```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };
export const db = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
```

### Step 2.4 — Seed script

`packages/db/prisma/seed.ts` — insert one User + CrawlProject + CrawlRun with ~20 PageNodes and LinkEdges for `example.com`. Unblocks frontend development before any real crawl runs.

```bash
pnpm prisma db seed
```

### Step 2.5 — NextAuth setup

`app/lib/auth.ts`:
```ts
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { db } from "~/lib/db";

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(db),
  providers: [
    GitHub,
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize({ email, password }) {
        const user = await db.user.findUnique({ where: { email: String(email) } });
        if (!user?.passwordHash) return null;
        const valid = await bcrypt.compare(String(password), user.passwordHash);
        return valid ? user : null;
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
});
```

`app/api/auth/[...nextauth]/route.ts`:
```ts
import { handlers } from "~/lib/auth";
export const { GET, POST } = handlers;
```

### Step 2.6 — Auth pages

`app/(auth)/login/page.tsx` — server component:
- Renders `LoginForm` client component
- `LoginForm` calls `signIn("credentials", ...)` on submit
- Card layout with email + password fields

`app/(auth)/register/page.tsx`:
- Server action in the form hashes password with `bcrypt.hash(pw, 10)`, creates User, then calls `signIn`

`app/(auth)/layout.tsx` — centered layout for auth pages, no nav.

### Step 2.7 — Auth helper

`app/lib/auth-helpers.ts`:
```ts
import { auth } from "~/lib/auth";
import { redirect } from "next/navigation";

export async function requireUser() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session.user;
}
```

Used at the top of every protected Server Component page.

---

## Phase 3 — Crawl Engine (Days 3–7)

### Step 3.1 — Worker app scaffold

```bash
mkdir -p apps/worker/src
cd apps/worker
pnpm init
pnpm add bullmq ioredis crawlee @prisma/client
pnpm add -D typescript ts-node @types/node
```

`apps/worker/Dockerfile`:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
CMD ["node", "dist/index.js"]
```

### Step 3.2 — Redis connection

`apps/worker/src/redis.ts`:
```ts
import { Redis } from "ioredis";

export const redis = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null, // required by BullMQ
});
```

`app/lib/redis.ts` (Next.js side — producer only):
```ts
import { Redis } from "ioredis";

const globalForRedis = global as unknown as { redis: Redis };
export const redis = globalForRedis.redis ?? new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});
if (process.env.NODE_ENV !== "production") globalForRedis.redis = redis;
```

### Step 3.3 — Queue setup

`app/lib/queue.ts` (Next.js — producer only):
```ts
import { Queue } from "bullmq";
import { redis } from "~/lib/redis";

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

export const crawlQueue = new Queue<CrawlJobData>("crawl", { connection: redis });
```

Mirror the same `CrawlJobData` type in `apps/worker/src/queue.ts`.

### Step 3.4 — Crawl worker entry

`apps/worker/src/index.ts`:
```ts
import { Worker } from "bullmq";
import { redis } from "./redis";
import { runCrawl } from "./crawler";

const worker = new Worker("crawl", async (job) => {
  await runCrawl(job.data, (event) => job.updateProgress(event));
}, { connection: redis, concurrency: 2 });

worker.on("failed", (job, err) => console.error(`Job ${job?.id} failed:`, err));
```

### Step 3.5 — Crawlee crawler

`apps/worker/src/crawler.ts`:
```ts
import { CheerioCrawler } from "crawlee";
import { db } from "./db";
import { extractLinks } from "./extractor";

export async function runCrawl(data: CrawlJobData, onProgress: ProgressFn) {
  const { runId, domain, seedUrls, config } = data;

  await db.crawlRun.update({
    where: { id: runId },
    data: { status: "RUNNING", startedAt: new Date() },
  });

  const crawler = new CheerioCrawler({
    maxRequestsPerCrawl: config.maxPages,
    maxConcurrency: 3,
    navigationTimeoutSecs: 15,

    async requestHandler({ request, $, enqueueLinks }) {
      const url = request.url;
      const depth = request.userData.depth ?? 0;
      const title = $("title").first().text().trim() || null;

      await db.pageNode.upsert({
        where: { runId_url: { runId, url } },
        create: { runId, url, statusCode: 200, title, depth },
        update: { statusCode: 200, title },
      });

      const links = extractLinks($, url, domain);
      for (const link of links) {
        await db.linkEdge.create({
          data: { runId, fromUrl: url, toUrl: link.href, anchorText: link.text, isExternal: link.isExternal },
        });
        if (!link.isExternal && depth < config.maxDepth) {
          await enqueueLinks({ urls: [link.href], userData: { depth: depth + 1 } });
        }
      }

      const stats = await getStats(runId);
      onProgress({ type: "progress", runId, stats });
    },

    async failedRequestHandler({ request }) {
      await db.pageNode.upsert({
        where: { runId_url: { runId, url: request.url } },
        create: { runId, url: request.url, statusCode: request.statusCode ?? 0 },
        update: { statusCode: request.statusCode ?? 0 },
      });
    },
  });

  await crawler.run(seedUrls);
  await db.crawlRun.update({
    where: { id: runId },
    data: { status: "COMPLETE", finishedAt: new Date() },
  });
  onProgress({ type: "complete", runId });
}
```

### Step 3.6 — Link extractor

`apps/worker/src/extractor.ts`:
- `extractLinks($, baseUrl, domain)` — iterates `$("a[href]")`, resolves relative URLs with `new URL(href, base)`, strips fragments, deduplicates
- Returns `{ href, text, isExternal }[]`
- Filters `mailto:`, `tel:`, `javascript:` schemes
- Applies `includePatterns` / `excludePatterns` from config

### Step 3.7 — SSE bridge

`app/lib/emitter.ts` (HMR-safe singleton):
```ts
import { EventEmitter } from "events";

const globalForEmitter = global as unknown as { emitter: EventEmitter };
export const emitter = globalForEmitter.emitter ?? new EventEmitter();
if (process.env.NODE_ENV !== "production") globalForEmitter.emitter = emitter;
```

In `app/lib/queue.ts`, also instantiate `QueueEvents` to bridge Redis → emitter:
```ts
import { QueueEvents } from "bullmq";

const queueEvents = new QueueEvents("crawl", { connection: redis });
queueEvents.on("progress", ({ data }: { data: any }) => {
  emitter.emit(`run:${data.runId}`, data);
});
```

### Step 3.8 — SSE Route Handler

`app/api/runs/[id]/progress/route.ts`:
```ts
import { NextRequest } from "next/server";
import { auth } from "~/lib/auth";
import { emitter } from "~/lib/emitter";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const runId = params.id;
  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) =>
        controller.enqueue(`data: ${JSON.stringify(data)}\n\n`);

      emitter.on(`run:${runId}`, send);
      req.signal.addEventListener("abort", () => {
        emitter.off(`run:${runId}`, send);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
```

### Step 3.9 — tRPC crawl router

`app/lib/trpc/routers/crawl.ts`:
```ts
import { z } from "zod";
import { router, protectedProcedure } from "../server";
import { crawlQueue } from "~/lib/queue";
import { db } from "~/lib/db";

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
      // Remove job from queue if still pending
      const jobs = await crawlQueue.getJobs(["waiting", "active"]);
      const job = jobs.find(j => j.data.runId === input.runId);
      await job?.remove();
    }),
});
```

---

## Phase 4 — Map Visualization (Days 6–12)

### Step 4.1 — Graph data route handler

`app/api/runs/[id]/graph/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "~/lib/auth";
import { db } from "~/lib/db";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [nodes, edges] = await Promise.all([
    db.pageNode.findMany({ where: { runId: params.id } }),
    db.linkEdge.findMany({ where: { runId: params.id, isExternal: false } }),
  ]);

  return NextResponse.json({ nodes, edges });
}
```

### Step 4.2 — Map page (Server Component + Client Island)

`app/app/map/[runId]/page.tsx` (Server Component):
```tsx
import { requireUser } from "~/lib/auth-helpers";
import { db } from "~/lib/db";
import { MapView } from "~/components/map/MapView";

export default async function MapPage({ params }: { params: { runId: string } }) {
  await requireUser();
  const run = await db.crawlRun.findUniqueOrThrow({
    where: { id: params.runId },
    include: { project: true },
  });
  return <MapView run={run} />;
}
```

`app/components/map/MapView.tsx` (Client Component):
```tsx
"use client";
import { WorldMap } from "./WorldMap";
import { NodeDetailPanel } from "./NodeDetailPanel";
import { FilterPanel } from "./FilterPanel";
import { MapSearch } from "./MapSearch";

export function MapView({ run }: { run: CrawlRun & { project: CrawlProject } }) {
  const [selectedNode, setSelectedNode] = useState<PageNode | null>(null);
  return (
    <div className="flex h-screen flex-col">
      <MapTopBar run={run} />
      <div className="relative flex-1">
        <WorldMap runId={run.id} onNodeSelect={setSelectedNode} />
        <FilterPanel />
        <MapSearch runId={run.id} />
      </div>
      <NodeDetailPanel node={selectedNode} runId={run.id} onClose={() => setSelectedNode(null)} />
    </div>
  );
}
```

### Step 4.3 — WorldMap component

`app/components/map/WorldMap.tsx` (`"use client"`):
- Fetches graph data from `/api/runs/:id/graph` with `useEffect` + `fetch`
- Owns D3 simulation via `useRef`
- Two layers rendered side by side in a `position: relative` container:
  - `<svg>` — continent hulls + CSS-animated effects
  - `<canvas>` — nodes + edges (performance layer)

```tsx
"use client";
export function WorldMap({ runId, onNodeSelect }: WorldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<d3.Simulation<GraphNode, GraphEdge> | null>(null);
  const [graphData, setGraphData] = useState<GraphData | null>(null);

  useEffect(() => {
    fetch(`/api/runs/${runId}/graph`)
      .then(r => r.json())
      .then(setGraphData);
  }, [runId]);

  useEffect(() => {
    if (graphData) initSimulation(graphData, simRef, canvasRef, svgRef, onNodeSelect);
  }, [graphData]);

  return (
    <div className="relative w-full h-full">
      <svg ref={svgRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
```

### Step 4.4 — D3 force simulation

`app/components/map/simulation.ts`:
```ts
export function createSimulation(nodes: GraphNode[], edges: GraphEdge[]) {
  return d3.forceSimulation(nodes)
    .force("link", d3.forceLink(edges).id((d) => d.id).distance(60).strength(0.5))
    .force("charge", d3.forceManyBody().strength(-120))
    .force("center", d3.forceCenter(0, 0))
    .force("collision", d3.forceCollide().radius((d) => nodeRadius(d) + 4))
    .alphaDecay(0.02);
}
```

Cluster force: group nodes by `url.split("/")[1]` (top-level path), apply a weak attractive force toward each cluster centroid to form continents.

### Step 4.5 — Canvas renderer

`app/components/map/renderer.ts`:
```ts
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  nodes: GraphNode[],
  edges: GraphEdge[],
  transform: { x: number; y: number; k: number }
) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.translate(transform.x, transform.y);
  ctx.scale(transform.k, transform.k);

  for (const edge of edges) drawEdge(ctx, edge);
  for (const node of nodes) drawNode(ctx, node);
  ctx.restore();
}
```

Node shapes by status:
| Status | Shape | Color |
|--------|-------|-------|
| 2xx | circle | `--gold` amber |
| 3xx | diamond | cyan |
| 404 | X mark | dark red |
| 5xx | burst/star | hot red |
| uncrawled | dashed circle | grey |

Node size = inbound link count (city importance).

### Step 4.6 — SVG overlay (hulls + effects)

`app/components/map/SvgOverlay.tsx` (`"use client"`):
- Compute continent groups: `d3.group(nodes, d => d.url.split("/")[1])`
- Compute convex hull per group: `d3.polygonHull(points)`
- Render each hull as `<path>` with semi-transparent atlas fill + ink stroke
- Sinkhole pulse: `<circle>` with CSS `@keyframes pulse` (scale + opacity)
- Wormhole edges: `<path>` with `stroke-dasharray` + animated `stroke-dashoffset`
- Storm zone: `<circle>` with radial gradient red glow via SVG `<filter>`

### Step 4.7 — Zoom and pan

```ts
const zoom = d3.zoom<SVGSVGElement, unknown>()
  .scaleExtent([0.1, 8])
  .on("zoom", (event) => {
    const { x, y, k } = event.transform;
    svgGroup.attr("transform", event.transform.toString());
    setTransform({ x, y, k }); // React state → re-render canvas
  });

d3.select(svgRef.current).call(zoom);
```

Use `requestAnimationFrame` loop to redraw canvas when `alpha > 0.001` or transform changes.

### Step 4.8 — Node click + detail panel

Hit detection on canvas `click`:
```ts
canvas.addEventListener("click", (e) => {
  const wx = (e.offsetX - transform.x) / transform.k;
  const wy = (e.offsetY - transform.y) / transform.k;
  const hit = nodes.find(n => Math.hypot(n.x - wx, n.y - wy) < nodeRadius(n));
  if (hit) onNodeSelect(hit);
});
```

`app/components/map/NodeDetailPanel.tsx` (shadcn `Sheet`):
- Fetches referrers from tRPC `nodes.referrers` query on open
- Fields: URL, status badge, depth, content-type, response time
- Suggested fix per status code (table-driven)
- Copy URL button

### Step 4.9 — Filter controls

`app/components/map/FilterPanel.tsx` (`"use client"`):
- Status filter chips via `useState`
- Depth slider (shadcn `Slider`)
- Layer toggles: external links, redirects, images
- All client-side — no re-fetch needed, filter arrays before passing to renderer

### Step 4.10 — Real-time streaming during crawl

`app/components/map/useRunProgress.ts`:
```ts
export function useRunProgress(runId: string, isRunning: boolean) {
  const [stats, setStats] = useState<RunStats | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const es = new EventSource(`/api/runs/${runId}/progress`);
    es.onmessage = (e) => {
      const event = JSON.parse(e.data);
      if (event.type === "progress") setStats(event.stats);
      if (event.type === "complete") es.close();
    };
    return () => es.close();
  }, [runId, isRunning]);

  return stats;
}
```

On new graph data arrival, call `simulation.nodes(newNodes).alpha(0.3).restart()`.

### Step 4.11 — Search

`app/components/map/MapSearch.tsx` (`"use client"`):
- Input with fuzzy match using `fuse.js` against `{ url, title }[]`
- On select: pan + zoom to node using `d3.zoom.translateTo`
- Highlight node with ring on canvas

---

## Phase 5 — Project Management UI (Days 10–14)

### Step 5.1 — Dashboard page

`app/app/dashboard/page.tsx` (Server Component):
```tsx
export default async function DashboardPage() {
  const user = await requireUser();
  const projects = await db.crawlProject.findMany({
    where: { userId: user.id },
    include: { runs: { orderBy: { startedAt: "desc" }, take: 1 } },
  });
  return <DashboardView projects={projects} />;
}
```

`app/components/crawl/DashboardView.tsx` (`"use client"`): grid of Cards with domain, last run status badge, quick stats. "New Project" button opens dialog.

### Step 5.2 — tRPC project router

`app/lib/trpc/routers/projects.ts`:
```ts
export const projectsRouter = router({
  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      domain: z.string().url(),
      seedUrls: z.array(z.string().url()),
      config: crawlConfigSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.crawlProject.create({
        data: { ...input, userId: ctx.user.id },
      });
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.crawlProject.findMany({
      where: { userId: ctx.user.id },
      include: { runs: { orderBy: { startedAt: "desc" }, take: 1 } },
    });
  }),
});
```

### Step 5.3 — New project dialog

`app/components/crawl/NewProjectDialog.tsx` (`"use client"`):
- shadcn `Dialog`
- Fields: Name, Domain, Seed URLs, crawl config (depth, max pages, delay, robots.txt, patterns)
- Uses `trpc.projects.create.useMutation()` with `onSuccess` redirect to project page

### Step 5.4 — Project detail page

`app/app/project/[id]/page.tsx` (Server Component):
- Fetch project + all runs (newest first)
- Render crawl config summary card
- "Start Crawl" button (client component with tRPC mutation)
- Crawl history table: run ID, started, duration, pages, broken links, status badge

### Step 5.5 — CSV export route handler

`app/api/runs/[id]/export/route.ts`:
```ts
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const broken = await db.pageNode.findMany({
    where: { runId: params.id, statusCode: { gte: 400 } },
  });
  const referrers = await db.linkEdge.findMany({
    where: { runId: params.id, toUrl: { in: broken.map(n => n.url) } },
  });

  const csv = generateCsv(broken, referrers);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="broken-links-${params.id}.csv"`,
    },
  });
}
```

### Step 5.6 — Shareable permalink

tRPC mutation `maps.createShare`:
1. Find or create `WorldMapArtifact` for run
2. Return `{ shareToken }`

`app/share/[token]/page.tsx` (Server Component — no auth required):
- Fetch artifact by token, render read-only `<WorldMap>`
- "Explore full map" CTA linking to sign-up

### Step 5.7 — tRPC nodes router

`app/lib/trpc/routers/nodes.ts`:
```ts
export const nodesRouter = router({
  referrers: protectedProcedure
    .input(z.object({ runId: z.string(), url: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.linkEdge.findMany({
        where: { runId: input.runId, toUrl: input.url },
      });
    }),
});
```

---

## Phase 6 — Polish & Launch Readiness (Days 13–16)

### Step 6.1 — Empty states

- **No projects**: illustrated SVG map fragment + "Start your first crawl" CTA
- **Crawl in progress**: animated skeleton map (pulsing grey circles on canvas)
- **No broken links**: "All Clear" state with green checkmark cartouche
- **Robots.txt blocked**: specific message with link to docs

### Step 6.2 — Error handling

- `error.tsx` at each route segment level (Next.js error boundaries)
- `not-found.tsx` for 404 routes
- tRPC error handling: `onError` callback logs to console; client shows toast via `sonner`
- Crawl fail reason surfaced from `CrawlRun.stats.errorMessage`

### Step 6.3 — Form validation

All forms validated with `zod` schemas shared between tRPC input validators and client-side `react-hook-form` + `@hookform/resolvers/zod`. Field errors surface inline below each input.

### Step 6.4 — Atlas visual theme

Map background: SVG crosshatch texture overlay at 5% opacity.
Node labels: Playfair Display serif (loaded via `next/font/google`).
URL displays: JetBrains Mono monospace.
Status badges: custom color mapping via Tailwind `data-[status=...]` variants.

### Step 6.5 — Performance

- Cap crawl at 2,000 pages for v1; show warning above that
- Level-of-detail: hide node labels when `zoom.k < 0.5`
- Debounce filter changes 150ms before re-rendering canvas
- `requestAnimationFrame` loop only runs when `alpha > 0.001` or transform changes
- Virtualize referrer lists with `@tanstack/react-virtual`
- Canvas fallback already in place — no SVG node rendering above 1,000 nodes

### Step 6.6 — Loading states

- Route transitions: Next.js `loading.tsx` files with skeleton UIs per segment
- Graph load: shimmer skeleton canvas until fetch resolves
- Crawl start: button spinner + disabled state via `isPending` from tRPC mutation

### Step 6.7 — Final QA checklist

- [ ] Register → create project → start crawl → map renders live
- [ ] 404 nodes pulse; 3xx show diamond; 5xx show storm glow; 2xx show amber circles
- [ ] Continent hulls visible for sites with multiple path prefixes
- [ ] Node click opens detail panel with referrers
- [ ] Depth slider and status filter chips filter correctly client-side
- [ ] CSV export downloads with correct data
- [ ] Shareable permalink renders map without auth
- [ ] Cancel crawl stops the worker job
- [ ] Crawl respects robots.txt when enabled
- [ ] Zod validation surfaces field errors correctly
- [ ] Docker Compose `up` starts all services cleanly

---

## File Structure Reference

```
mapfail/
├── apps/
│   ├── web/                              # Next.js 15 App Router
│   │   ├── app/
│   │   │   ├── (auth)/                  # unprotected auth pages
│   │   │   │   ├── login/page.tsx
│   │   │   │   ├── register/page.tsx
│   │   │   │   └── layout.tsx
│   │   │   ├── app/                     # protected app pages
│   │   │   │   ├── dashboard/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── loading.tsx
│   │   │   │   ├── project/[id]/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── loading.tsx
│   │   │   │   └── map/[runId]/
│   │   │   │       ├── page.tsx
│   │   │   │       └── loading.tsx
│   │   │   ├── api/
│   │   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   │   ├── trpc/[trpc]/route.ts
│   │   │   │   └── runs/[id]/
│   │   │   │       ├── graph/route.ts   # GET graph JSON
│   │   │   │       ├── progress/route.ts # GET SSE stream
│   │   │   │       └── export/route.ts  # GET CSV download
│   │   │   ├── share/[token]/page.tsx   # public permalink
│   │   │   ├── layout.tsx
│   │   │   ├── globals.css
│   │   │   └── page.tsx                 # landing / redirect
│   │   ├── components/
│   │   │   ├── map/
│   │   │   │   ├── WorldMap.tsx         # D3 simulation owner
│   │   │   │   ├── MapView.tsx          # client layout wrapper
│   │   │   │   ├── SvgOverlay.tsx       # hulls + CSS effects
│   │   │   │   ├── NodeDetailPanel.tsx  # Sheet slide-in
│   │   │   │   ├── FilterPanel.tsx
│   │   │   │   ├── MapSearch.tsx
│   │   │   │   ├── MapLegend.tsx
│   │   │   │   ├── simulation.ts        # D3 force setup
│   │   │   │   └── renderer.ts          # Canvas draw loop
│   │   │   ├── crawl/
│   │   │   │   ├── NewProjectDialog.tsx
│   │   │   │   ├── CrawlConfigForm.tsx
│   │   │   │   ├── DashboardView.tsx
│   │   │   │   └── CrawlHistoryTable.tsx
│   │   │   └── ui/                      # shadcn components
│   │   ├── lib/
│   │   │   ├── auth.ts                  # NextAuth config
│   │   │   ├── auth-helpers.ts          # requireUser()
│   │   │   ├── db.ts                    # Prisma singleton
│   │   │   ├── redis.ts                 # IORedis singleton
│   │   │   ├── queue.ts                 # BullMQ Queue + QueueEvents
│   │   │   ├── emitter.ts               # EventEmitter singleton
│   │   │   └── trpc/
│   │   │       ├── server.ts            # tRPC init + context
│   │   │       ├── client.ts            # tRPC React client
│   │   │       └── routers/
│   │   │           ├── _app.ts          # root router
│   │   │           ├── projects.ts
│   │   │           ├── crawl.ts
│   │   │           ├── nodes.ts
│   │   │           └── maps.ts
│   │   ├── middleware.ts                # NextAuth route protection
│   │   ├── next.config.ts
│   │   └── tsconfig.json
│   │
│   └── worker/                          # Crawl worker service
│       ├── src/
│       │   ├── index.ts                 # BullMQ Worker entry
│       │   ├── crawler.ts               # Crawlee CheerioCrawler
│       │   ├── extractor.ts             # Link extraction
│       │   ├── db.ts                    # Prisma singleton
│       │   └── redis.ts                 # IORedis (maxRetriesPerRequest: null)
│       ├── Dockerfile
│       └── tsconfig.json
│
├── packages/
│   └── db/
│       └── prisma/
│           ├── schema.prisma
│           └── seed.ts
│
├── docker-compose.yml
├── pnpm-workspace.yaml
└── package.json
```

---

## Environment Variables

### `apps/web/.env.local`
```
DATABASE_URL="postgresql://mapfail:mapfail@localhost:5432/mapfail"
REDIS_URL="redis://localhost:6379"
NEXTAUTH_SECRET="<32+ char random string>"
NEXTAUTH_URL="http://localhost:3000"
GITHUB_CLIENT_ID="<optional>"
GITHUB_CLIENT_SECRET="<optional>"
```

### `apps/worker/.env`
```
DATABASE_URL="postgresql://mapfail:mapfail@localhost:5432/mapfail"
REDIS_URL="redis://localhost:6379"
CRAWLEE_STORAGE_DIR="/tmp/crawlee"
```

---

## Key Gotchas (Quick Reference)

| # | Issue | Solution |
|---|-------|----------|
| 1 | SSE dies on Next.js dev HMR | `global.emitter` singleton |
| 2 | `QueueEvents` not firing in web process | Instantiate in `queue.ts`, not just worker |
| 3 | tRPC route returns 404 | Route must be `app/api/trpc/[trpc]/route.ts` with `GET` + `POST` exports |
| 4 | D3 crashes on SSR | Mark WorldMap and all D3 components `"use client"` |
| 5 | `useRouter` / `useSearchParams` in Server Component | Move to Client Component |
| 6 | BullMQ Redis connection hangs | `maxRetriesPerRequest: null` on IORedis |
| 7 | Crawlee writes temp files | Set `CRAWLEE_STORAGE_DIR` env var in Docker |
| 8 | D3 layout unstable during live crawl | Bump `alpha(0.3)` on update; freeze when `alpha < 0.001` |
| 9 | Canvas hit detection off after zoom | Apply inverse transform `(offsetX - t.x) / t.k` before distance check |
| 10 | NextAuth session missing in tRPC context | Use `getServerSession(authOptions)` in `createTRPCContext` |

---

*map.fail — MVP Implementation Plan · Confidential · 2026-02-27*
