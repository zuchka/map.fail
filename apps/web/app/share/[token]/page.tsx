import { db } from "~/lib/db";
import { notFound } from "next/navigation";
import { MapView } from "~/components/map/MapView";
import Link from "next/link";

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const artifact = await db.worldMapArtifact.findUnique({
    where: { shareToken: token },
    include: { run: { include: { project: true } } },
  });
  if (!artifact) notFound();

  return (
    <div className="h-screen flex flex-col">
      <div
        className="h-12 flex items-center justify-between px-4 border-b shrink-0"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <span style={{ fontFamily: "var(--font-serif)", color: "var(--ink)", fontWeight: "bold" }}>
          map.fail — {artifact.run.project.name}
        </span>
        <Link
          href="/register"
          className="px-3 py-1 rounded-md text-sm font-medium"
          style={{ background: "var(--gold)", color: "var(--ink)" }}
        >
          Explore full map →
        </Link>
      </div>
      <div className="flex-1">
        <MapView run={artifact.run as any} readOnly />
      </div>
    </div>
  );
}
