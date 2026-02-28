import { NextRequest, NextResponse } from "next/server";
import { auth } from "~/lib/auth";
import { db } from "~/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const [nodes, edges] = await Promise.all([
    db.pageNode.findMany({ where: { runId: id } }),
    db.linkEdge.findMany({ where: { runId: id } }),
  ]);

  return NextResponse.json({ nodes, edges });
}
