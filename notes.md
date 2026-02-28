map.fail
The 404 Cartographer — MVP Implementation Plan
Focus: Crawl Engine + Visualization POC  |  Target: 2–3 weeks

Executive Summary
map.fail is a web-crawl visualization tool that renders any domain as an interactive old-world atlas — pages become cities, links become roads, 404s become sinkholes. This plan covers the minimum viable product: a working crawl engine and an interactive graph visualization. Multi-tenancy, scheduling, and plugin systems are explicitly out of scope for this phase.

MVP Success Criteria
✓ User enters a domain, kicks off a crawl, and sees a force-directed map populate in real time.
✓ Map distinguishes 200s, 301/302s, 404s, and 5xxs via visual metaphor (cities, wormholes, sinkholes, storms).
✓ Clicking a node shows referrers, status, and a suggested fix.
✓ CSV export of broken links works.
✓ Shareable permalink to a map snapshot works.


Tech Stack
Chosen for speed of development, type safety, and zero-ops deployment. All choices are reversible as the app scales.

Layer
Choice
Rationale
Frontend
Next.js 15 (App Router)
React Server Components for fast initial loads; streaming for real-time crawl progress
Visualization
D3.js + custom SVG canvas
Force-directed graph with D3-force; hull rendering for continent clusters; zoom/pan with D3-zoom
Backend / API
Next.js API Routes + tRPC
Type-safe API layer; easy to extend later; colocated with frontend in monorepo
Crawl Worker
Node.js worker threads or separate service
Playwright for JS-rendered pages (optional v1); got + cheerio for fast static crawls; BullMQ + Redis for job queue
Database
PostgreSQL + Prisma ORM
Graph data fits relational well for MVP; pgvector optional later; strong JSON support for metadata
Cache / Queue
Redis (Upstash serverless)
BullMQ job queue; crawl-state caching; rate-limit counters
Auth
NextAuth.js / Clerk
Clerk recommended for faster setup; magic link + GitHub OAuth
Storage
Cloudflare R2 or S3
Snapshot exports; postcard images; map artifacts
Deployment
Vercel (Next.js) + Railway/Render (worker)
Vercel for web app; dedicated Node service for crawl workers (long-running)


Core Data Model (MVP)
Five tables cover everything needed for the POC. No workspace/user scoping yet — single-user mode for now.

CrawlProject
	•	id
	•	name
	•	domain
	•	seed_urls
	•	config (JSON)
	•	created_at

CrawlRun
	•	id
	•	project_id
	•	status
	•	started_at
	•	finished_at
	•	stats (JSON)

PageNode
	•	id
	•	run_id
	•	url
	•	status_code
	•	title
	•	depth
	•	content_type
	•	redirect_to
	•	first_seen

LinkEdge
	•	id
	•	run_id
	•	from_url
	•	to_url
	•	anchor_text
	•	is_external

WorldMapArtifact
	•	id
	•	run_id
	•	layout_seed
	•	theme
	•	render_params (JSON)
	•	snapshot_url
	•	created_at

Key Design Decision
PageNode is run-scoped (not project-latest) so every crawl is a full snapshot. Diffs between runs can be computed later by joining on URL. This simplifies the MVP massively.


Phase 1: Project Skeleton + Auth (Days 1–2)

Phase 1: Foundation  Days 1–2
Stand up the monorepo, database, auth, and basic routing before touching any crawl logic.
Area
Tasks & Deliverables
Tech / Notes
Repo Setup
	•	Next.js 15 with App Router, TypeScript, Tailwind
	•	Prisma ORM connected to Postgres
	•	tRPC configured with React Query
	•	ESLint + Prettier + Husky pre-commit
pnpm monorepo; shadcn/ui for components
Auth
	•	Clerk or NextAuth with GitHub + magic link
	•	Protected /app/* routes
	•	User record synced to Postgres on first login
Clerk fastest; NextAuth if open-source preferred
DB Schema
	•	Run Prisma migration for all 5 core tables
	•	Seed script with a sample crawl result for UI dev
Seed data unblocks frontend work in parallel
CI/CD
	•	GitHub Actions: lint, typecheck, test on PR
	•	Auto-deploy to Vercel on main merge
	•	Railway/Render service for crawl worker (separate deploy)
Worker needs persistent process — can't run on Vercel


Phase 2: Crawl Engine (Days 3–7)

Phase 2: Crawl Engine  Days 3–7
The crawl runner is the backbone of the app. Build it well — correctness over speed for the POC.
Area
Tasks & Deliverables
Tech / Notes
Job Queue
	•	BullMQ + Redis (Upstash) for crawl jobs
	•	CrawlRun record created on job enqueue
	•	Worker process polls queue and executes crawls
	•	Job progress events streamed to client via SSE or WebSocket
BullMQ handles retries, concurrency, visibility
HTTP Fetcher
	•	got for HTTP requests with configurable timeouts
	•	Respect robots.txt via robots-parser package
	•	Configurable rate limiting (req/sec per domain)
	•	Follow redirects and record full chain
	•	Capture: final URL, status, content-type, response time
got is battle-tested; add Playwright later for SPAs
Link Extractor
	•	cheerio for HTML parsing
	•	Extract all <a href>, <link rel>, <img src> references
	•	Normalize URLs (resolve relative, strip fragments)
	•	Classify internal vs external links
	•	Detect soft 404s via title/content heuristics (v2)
cheerio is fast and sufficient for static HTML
Crawl Config
	•	Max depth (default: 3)
	•	Max pages (default: 500)
	•	Include/exclude URL regex patterns
	•	Respect robots.txt toggle
	•	Crawl delay (ms between requests)
All stored as JSON in CrawlProject.config
Graph Storage
	•	Upsert PageNode for each fetched URL
	•	Insert LinkEdge for each link discovered
	•	Update CrawlRun stats (pages crawled, errors) incrementally
	•	Mark run as complete/failed when queue empties
Upsert on (run_id, url) prevents duplicate nodes

Crawl Architecture Note
The crawl worker runs as a separate Node.js service (not a serverless function) because crawls are long-running. The Next.js app communicates with it via the shared database and Redis queue. For MVP, one worker process is fine — scale horizontally later with BullMQ's built-in concurrency controls.


Phase 3: Map Visualization (Days 6–12)

This is the core product differentiator. Build the visualization in parallel with the crawl engine once the seed data is available.

Phase 3: The World Map  Days 6–12
Force-directed graph with geographic metaphors. Build on D3 — it's the right tool for this.
Area
Tasks & Deliverables
Tech / Notes
Graph Layout
	•	D3-force simulation: link force + charge force + centering
	•	Cluster nodes by top-level path segment (continents)
	•	Hull rendering with d3-convex-hull for continent outlines
	•	Stable layout seed stored in WorldMapArtifact for reproducibility
d3-force-cluster for continent grouping
Node Rendering
	•	SVG-based rendering (scales to large graphs)
	•	Node size = inbound link count (city importance)
	•	Node shape by type: circle (page), diamond (redirect), X (404), burst (5xx)
	•	Animate sinkholes (404s) with subtle CSS pulse
	•	Edge thickness = link count between pages
Consider canvas fallback for 5k+ nodes
Visual Metaphors
	•	Continent hulls: filled polygon per path cluster with semi-transparent fill
	•	Sinkholes: dark pulsing node with a downward indicator
	•	Wormholes: dashed curved edge with animated dash-offset
	•	Storm zones: red aura/glow on 5xx nodes, animated
	•	Fog: grey dashed outline for uncrawled/blocked pages
CSS animations preferred over JS for performance
Interactivity
	•	Zoom + pan with D3-zoom; double-click to zoom to node
	•	Click node: open slide-in detail panel
	•	Detail panel: URL, status, depth, referrers list, suggested fix
	•	Search bar: fuzzy match on URL/title, fly to node on select
	•	Hover tooltip: URL + status badge
Framer Motion for panel animations
Filters & Layers
	•	Status filter chips: 200 / 3xx / 404 / 5xx / all
	•	Depth slider: hide nodes beyond depth N
	•	Toggle layers: show/hide external links, images, redirects
	•	Live legend card that updates on hover region
All filters are client-side — no re-query needed
Real-time Updates
	•	SSE endpoint streams new PageNode + LinkEdge events during crawl
	•	D3 simulation restarts incrementally as nodes are added
	•	Progress bar + stats counter in header during crawl
EventSource API; fall back to polling if needed


Phase 4: Project Management UI (Days 10–14)

Phase 4: User Flows  Days 10–14
Wrap the engine and visualization in a minimal but polished UI shell.
Area
Tasks & Deliverables
Tech / Notes
Dashboard
	•	List of CrawlProjects with last-run status badge
	•	Quick stats: total pages, total broken links, last crawl date
	•	New Project button → modal with domain + config form
shadcn/ui DataTable + Card components
Crawl Runner UI
	•	Start crawl button with confirmation + config summary
	•	Real-time progress: pages crawled, queue depth, errors found
	•	Cancel crawl button (sends stop signal to worker)
	•	Crawl history list per project (past runs, duration, stats)
BullMQ job events → SSE → React state
Node Detail Panel
	•	Slide-in panel on node click
	•	Fields: URL, HTTP status, content-type, depth, response time
	•	Referrers: list of pages linking here with anchor text
	•	Suggested fix based on status code
	•	Copy URL button
Right-side drawer; Framer Motion slide animation
Export
	•	CSV download: all broken links (404s) with referrers
	•	Shareable permalink: saves WorldMapArtifact record, generates /map/:id route
	•	Postcard export: server-side SVG → PNG with run badge (v1.1)
csv-stringify; nanoid for permalink tokens


Phase 5: Polish & Launch Readiness (Days 13–16)

Phase 5: Polish  Days 13–16
Make it feel like a product, not a demo. Focus on the first 5 minutes of user experience.
Area
Tasks & Deliverables
Tech / Notes
Empty States
	•	No projects yet: illustrated empty state with CTA
	•	Crawl in progress: animated map loading skeleton
	•	No broken links found: celebratory 'All clear' map state
	•	Crawl blocked by robots.txt: clear explanation
Lottie animations or CSS for empty states
Error Handling
	•	Crawl fails: surface error reason in run record
	•	Network errors during crawl: retry with backoff, then fail gracefully
	•	Invalid domain: client-side validation before job creation
Zod schema validation on all form inputs
Visual Theme
	•	Atlas-inspired color palette: aged parchment + ink + gold
	•	Typography: serif for map labels, monospace for URLs
	•	Custom node icons for each status type
	•	Loading states with map-appropriate shimmer effects
Tailwind + CSS custom properties for theming
Performance
	•	Paginate large graphs (> 1000 nodes) with level-of-detail
	•	Virtualize node list in detail panels
	•	Debounce filter changes (150ms)
	•	Cache static map renders in R2/S3
Canvas fallback for very large graphs (> 5k nodes)


Project File Structure

mapfail/
├── apps/
│   ├── web/                  # Next.js app
│   │   ├── app/
│   │   │   ├── (auth)/       # login, signup
│   │   │   ├── app/
│   │   │   │   ├── dashboard/ # project list
│   │   │   │   ├── project/[id]/  # project detail + crawl runner
│   │   │   │   └── map/[runId]/   # world map view
│   │   │   └── share/[token]/  # public read-only map
│   │   ├── components/
│   │   │   ├── map/          # D3 map components
│   │   │   ├── crawl/        # crawl runner UI
│   │   │   └── ui/           # shadcn components
│   │   └── lib/
│   │       ├── trpc/         # tRPC router + client
│   │       └── db/           # Prisma client
│   └── worker/               # Crawl worker service
│       ├── crawler.ts        # Core crawl logic
│       ├── extractor.ts      # Link + metadata extraction
│       ├── queue.ts          # BullMQ setup
│       └── index.ts          # Worker entrypoint
└── packages/
    └── db/                   # Shared Prisma schema + client


Risks & Mitigations

Risk
Impact
Mitigation
Large sites (10k+ pages) overload the graph renderer
High
Cap crawl at 2k pages for v1; implement canvas fallback + level-of-detail clustering
JS-rendered pages return empty HTML
Medium
Scope v1 to static HTML only; add Playwright as optional in v2
Rate limiting / IP blocks from target sites
Medium
Configurable delays; respect robots.txt; make rate limits obvious in UI
D3 layout unstable on incremental node addition
Medium
Freeze layout after crawl completes; stream updates to separate queue, apply on pause
Vercel 10s function timeout breaks long crawls
High
Worker is a separate Railway/Render service — not serverless; confirmed architecture


Out of Scope for This MVP

Not Building Yet
Multi-tenant workspaces + roles | Crawl scheduling / cron runs | Run diffing (new sinkholes since last crawl) | In-app notifications | Procedural themes (noir, blueprint) | Story mode / guided tours | Plugin system | Playwright JS rendering | Postcard image export (v1.1) | Any mobile optimization

These are all well-defined in the original plan and can be layered on after the POC validates the core experience. The schema is designed to support them without migration pain.


Timeline Summary

Days
Phase
Done When...
1–2
Foundation
Auth works, DB migrated, seed data renders in a placeholder UI
3–7
Crawl Engine
Can crawl docs.example.com and see PageNode + LinkEdge rows in DB
6–12
World Map
Force-directed graph renders seeded data; live crawl populates map in real time
10–14
Project UI
Full user flow: create project → start crawl → explore map → export CSV
13–16
Polish
Empty states, error handling, atlas visual theme, shareable permalink live


map.fail — MVP Implementation Plan  |  Confidential
