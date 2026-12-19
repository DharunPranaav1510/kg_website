import { NextRequest, NextResponse } from "next/server";
import { getAdmin, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { isMissingTable, publish } from "@/lib/cms-db";
import { revalidateContent } from "@/lib/content";
import { dbDetail } from "@/lib/db-error";
import { validateSiteText } from "@/lib/site-text";

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as { data?: unknown; note?: unknown } | null;
  const checked = validateSiteText(body?.data);
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 120) : undefined;
  try {
    const by = (await getAdmin())?.email ?? "unknown";
    await publish(checked.value, by, note || undefined);
    await audit("cms_published", undefined, { note });
    revalidateContent();
    return NextResponse.json({ ok: true, publishedAt: new Date().toISOString(), publishedBy: by, data: checked.value });
  } catch (e) {
    if (isMissingTable(e as Error)) return NextResponse.json({ error: "The CMS tables are not set up yet.", setupNeeded: true }, { status: 409 });
    return NextResponse.json({ error: "Failed to publish", detail: dbDetail(e as Error) }, { status: 500 });
  }
}
