import { requireUser } from "~/lib/auth-helpers";
import { db } from "~/lib/db";
import { DashboardView } from "~/components/crawl/DashboardView";

export default async function DashboardPage() {
  const user = await requireUser();
  const projects = await db.crawlProject.findMany({
    where: { userId: user.id },
    include: {
      runs: { orderBy: { startedAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });
  return <DashboardView projects={projects as any} />;
}
