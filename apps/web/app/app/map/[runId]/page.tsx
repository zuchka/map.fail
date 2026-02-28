import { requireUser } from "~/lib/auth-helpers";
import { db } from "~/lib/db";
import { notFound } from "next/navigation";
import { MapView } from "~/components/map/MapView";

export default async function MapPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  await requireUser();
  const { runId } = await params;
  const run = await db.crawlRun.findUnique({
    where: { id: runId },
    include: { project: true },
  });
  if (!run) notFound();
  return (
    <div className="h-[calc(100vh-3.5rem)]">
      <MapView run={run as any} />
    </div>
  );
}
