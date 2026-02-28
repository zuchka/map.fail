import { requireUser } from "~/lib/auth-helpers";
import { db } from "~/lib/db";
import { notFound } from "next/navigation";
import { ProjectView } from "~/components/crawl/ProjectView";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const project = await db.crawlProject.findFirst({
    where: { id, userId: user.id },
    include: {
      runs: { orderBy: { startedAt: "desc" } },
    },
  });
  if (!project) notFound();
  return <ProjectView project={project as any} />;
}
