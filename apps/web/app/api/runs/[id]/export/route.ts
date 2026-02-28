import { NextRequest } from "next/server";
import { auth } from "~/lib/auth";
import { db } from "~/lib/db";

function generateCsv(
  broken: Array<{ url: string; statusCode: number | null; title: string | null; depth: number }>,
  referrers: Array<{ fromUrl: string; toUrl: string; anchorText: string | null }>
): string {
  const header = "broken_url,status_code,title,depth,referring_page,anchor_text\n";
  const referrerMap = new Map<string, Array<{ from: string; anchor: string | null }>>();
  for (const r of referrers) {
    if (!referrerMap.has(r.toUrl)) referrerMap.set(r.toUrl, []);
    referrerMap.get(r.toUrl)!.push({ from: r.fromUrl, anchor: r.anchorText });
  }

  const rows: string[] = [];
  for (const node of broken) {
    const refs = referrerMap.get(node.url) ?? [{ from: "", anchor: "" }];
    for (const ref of refs) {
      const row = [
        `"${node.url}"`,
        node.statusCode ?? "",
        `"${(node.title ?? "").replace(/"/g, '""')}"`,
        node.depth,
        `"${ref.from}"`,
        `"${(ref.anchor ?? "").replace(/"/g, '""')}"`,
      ].join(",");
      rows.push(row);
    }
  }

  return header + rows.join("\n");
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;

  const broken = await db.pageNode.findMany({
    where: { runId: id, statusCode: { gte: 400 } },
  });
  const referrers = await db.linkEdge.findMany({
    where: { runId: id, toUrl: { in: broken.map((n) => n.url) } },
  });

  const csv = generateCsv(broken, referrers);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="broken-links-${id}.csv"`,
    },
  });
}
