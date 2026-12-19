import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { getSiteTextFresh, revalidateContent } from "@/lib/content";
import { dbDetail } from "@/lib/db-error";
import { validateSiteText } from "@/lib/site-text";
import { getSupabase } from "@/lib/supabase";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return NextResponse.json({ siteText: await getSiteTextFresh() });
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const checked = validateSiteText(await req.json().catch(() => null));
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });

  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const { error } = await supabase.from("settings").upsert({ key: "site_text", value: checked.value, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: "Failed to save", detail: dbDetail(error) }, { status: 500 });
  await audit("content_changed", undefined, { what: "home page wording" });
  revalidateContent();
  return NextResponse.json({ siteText: await getSiteTextFresh() });
}
