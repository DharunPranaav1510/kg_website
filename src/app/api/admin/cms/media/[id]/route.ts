import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { readCmsState } from "@/lib/cms-db";
import { dbDetail } from "@/lib/db-error";
import { getSupabase } from "@/lib/supabase";

const UUID = /^[0-9a-f-]{36}$/i;

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = (await ctx.params).id;
  if (!UUID.test(id)) return NextResponse.json({ error: "Unknown picture" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { alt?: unknown; name?: unknown };
  const patch: Record<string, string> = {};
  if (typeof body.alt === "string") patch.alt = body.alt.trim().slice(0, 160);
  if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim().slice(0, 80);
  if (!Object.keys(patch).length) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  const { data, error } = await getSupabase()!.from("cms_media").update(patch).eq("id", id).select("*").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not save", detail: dbDetail(error) }, { status: 500 });
  return data ? NextResponse.json({ media: data }) : NextResponse.json({ error: "Picture not found" }, { status: 404 });
}

/** A picture that the live site or the draft still uses cannot be deleted. */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const id = (await ctx.params).id;
  if (!UUID.test(id)) return NextResponse.json({ error: "Unknown picture" }, { status: 400 });
  const supabase = getSupabase()!;
  const { data: row } = await supabase.from("cms_media").select("*").eq("id", id).maybeSingle();
  if (!row) return NextResponse.json({ error: "Picture not found" }, { status: 404 });
  const state = await readCmsState();
  const inUse = [state.published, state.draft].some((t) => t && JSON.stringify(t).includes(row.url));
  if (inUse) return NextResponse.json({ error: "This picture is used on the website or in your draft. Choose another picture there first." }, { status: 409 });
  const marker = "/product-images/";
  const path = row.url.includes(marker) ? row.url.slice(row.url.indexOf(marker) + marker.length) : null;
  if (path) await supabase.storage.from("product-images").remove([path]);
  const { error } = await supabase.from("cms_media").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Could not delete", detail: dbDetail(error) }, { status: 500 });
  await audit("cms_media_changed", row.name, { deleted: true });
  return NextResponse.json({ ok: true });
}
