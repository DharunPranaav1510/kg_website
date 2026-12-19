import { NextRequest, NextResponse } from "next/server";
import { getAdmin, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { readRevision, saveDraft } from "@/lib/cms-db";
import { dbDetail } from "@/lib/db-error";

/** Look at an old version without changing anything. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Unknown version" }, { status: 400 });
  try {
    const data = await readRevision(id);
    return data ? NextResponse.json({ data }) : NextResponse.json({ error: "That version no longer exists" }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ error: "Could not read that version", detail: dbDetail(e as Error) }, { status: 500 });
  }
}

/** Put an old version into the draft. The live site does not change until it is published. */
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Unknown version" }, { status: 400 });
  try {
    const data = await readRevision(id);
    if (!data) return NextResponse.json({ error: "That version no longer exists" }, { status: 404 });
    await saveDraft(data, (await getAdmin())?.email ?? "unknown");
    await audit("cms_restored", String(id));
    return NextResponse.json({ data });
  } catch (e) {
    return NextResponse.json({ error: "Could not restore that version", detail: dbDetail(e as Error) }, { status: 500 });
  }
}
