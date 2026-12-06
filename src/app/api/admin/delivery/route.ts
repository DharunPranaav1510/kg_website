import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { getBusinessFresh, readBusinessOverrides, revalidateContent } from "@/lib/content";
import { dbDetail } from "@/lib/db-error";
import { getSupabase } from "@/lib/supabase";

function whole(v: unknown, label: string, max: number): number | NextResponse {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < 0 || n > max) {
    return NextResponse.json({ error: `${label} must be a whole number between 0 and ${max}.` }, { status: 400 });
  }
  return n;
}

/** Current delivery charge rules shown to customers. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await getBusinessFresh();
  return NextResponse.json({
    fee: b.delivery.fee,
    minOrder: b.delivery.minOrder,
    freeAbove: b.delivery.freeAbove,
  });
}

/** Update delivery charge, minimum order, and free-delivery threshold only. */
export async function PUT(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const fee = whole(body.fee, "Delivery charge", 1000);
  if (fee instanceof NextResponse) return fee;
  const minOrder = whole(body.minOrder, "Minimum order", 5000);
  if (minOrder instanceof NextResponse) return minOrder;
  const freeRaw = body.freeAbove === "" || body.freeAbove == null ? 0 : body.freeAbove;
  const freeAbove = whole(freeRaw, "Free delivery from", 20000);
  if (freeAbove instanceof NextResponse) return freeAbove;

  const live = await getBusinessFresh();
  const supabase = getSupabase();
  if (!supabase) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  // Re-read overrides immediately before write so a concurrent Business details
  // save is less likely to be clobbered by a stale merge of contact/legal/tax.
  const fresh = (await readBusinessOverrides()) ?? {};
  const merged = {
    ...fresh,
    delivery: {
      ...fresh.delivery,
      fee,
      minOrder,
      freeAbove,
      // Keep radius/slots/areas so a charges-only save does not wipe them.
      radiusKm: fresh.delivery?.radiusKm ?? live.delivery.radiusKm,
      slots: fresh.delivery?.slots ?? live.delivery.slots,
      areas: fresh.delivery?.areas ?? live.delivery.areas,
    },
  };

  const { error } = await supabase.from("settings").upsert({
    key: "business",
    value: merged,
    updated_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ error: "Failed to save", detail: dbDetail(error) }, { status: 500 });

  await audit("business_changed", undefined, { delivery: { fee, minOrder, freeAbove } });
  revalidateContent();

  const business = await getBusinessFresh();
  return NextResponse.json({
    fee: business.delivery.fee,
    minOrder: business.delivery.minOrder,
    freeAbove: business.delivery.freeAbove,
  });
}
