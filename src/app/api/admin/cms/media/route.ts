import { NextRequest, NextResponse } from "next/server";
import { getAdmin, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { isMissingTable } from "@/lib/cms-db";
import { dbDetail } from "@/lib/db-error";
import { sniffImageType } from "@/lib/image-sniff";
import { getSupabase } from "@/lib/supabase";

// Vercel rejects request bodies over ~4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await getSupabase()!.from("cms_media").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) {
    if (isMissingTable(error)) return NextResponse.json({ media: [], setupNeeded: true });
    return NextResponse.json({ error: "Could not load pictures", detail: dbDetail(error) }, { status: 500 });
  }
  return NextResponse.json({ media: data ?? [] });
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabase()!;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Picture must be under 4 MB" }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImageType(bytes); // trust the real bytes, not the browser's claim
  if (!kind) return NextResponse.json({ error: "Use a JPG, PNG or WebP picture" }, { status: 400 });

  const path = `cms/${crypto.randomUUID()}.${kind.ext}`;
  const up = await supabase.storage.from("product-images").upload(path, bytes, { contentType: kind.mime });
  if (up.error) {
    console.error("CMS upload error:", up.error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
  const url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  const name = String(file.name ?? "").replace(/[^\w .()-]/g, "").slice(0, 80) || "picture";
  const { data, error } = await supabase.from("cms_media").insert({ url, name, size_bytes: file.size, created_by: (await getAdmin())?.email ?? null }).select("*").single();
  if (error) {
    await supabase.storage.from("product-images").remove([path]);
    if (isMissingTable(error)) return NextResponse.json({ error: "The CMS tables are not set up yet.", setupNeeded: true }, { status: 409 });
    return NextResponse.json({ error: "Could not save the picture", detail: dbDetail(error) }, { status: 500 });
  }
  await audit("cms_media_changed", name, { added: true });
  return NextResponse.json({ media: data });
}
