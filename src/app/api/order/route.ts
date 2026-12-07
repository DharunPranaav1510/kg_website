import { isSameOrigin } from "@/lib/admin-auth";
import { isValidSlot } from "@/lib/delivery";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { formatAddress, parseAddress } from "@/lib/address";
import { getBusinessFresh, getPolicyVersions } from "@/lib/content";
import { deliveryFeeFor } from "@/lib/delivery";
import {
  clientIpHash,
  evaluateOrderLimits,
  gatherOrderStats,
  LIMITS,
  orderFingerprint,
  verifyAfterInsert,
} from "@/lib/guard";
import { formatPhone, normalizeEmail, normalizeIndianMobile } from "@/lib/phone";
import { getProducts } from "@/lib/products-db";
import { distanceKm, isAllowedWeight, isPacked, priceCart, qtyText, unavailableNote } from "@/lib/pricing";
import type { Product } from "@/data/products";
import { allow } from "@/lib/ratelimit";
import { shopNow } from "@/lib/hours";
import { getShopStatusFresh } from "@/lib/settings";
import { getSupabase } from "@/lib/supabase";
import { verifyTurnstile } from "@/lib/turnstile";

// Email is optional: skipped when RESEND_API_KEY is not set.
const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const fractionText = (n: number) => {
  const whole = Math.floor(n + 1e-9);
  const rest = Math.round((n - whole) * 100) / 100;
  const sym = rest === 0.25 ? "¼" : rest === 0.5 ? "½" : rest === 0.75 ? "¾" : "";
  return rest !== 0 && !sym ? String(n) : `${whole || ""}${sym}` || "0";
};

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, ...extra }, { status });

export async function POST(req: NextRequest) {
  if (!(await isSameOrigin())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return fail("Invalid request");

    // Bot trap: real people never see or fill this field. Pretend it worked.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return NextResponse.json({ success: true, id: null, orderNumber: null, total: 0, deliveryFee: 0 });
    }
    // Hammering the endpoint (even with invalid orders) is cut off early.
    const ipHash = clientIpHash(req);
    if (!(await allow(getSupabase(), "order_attempt", ipHash, 30, 10 * 60 * 1000))) {
      return fail("Too many attempts. Please wait a few minutes or call the shop.", 429);
    }
    // A human cannot fill in the checkout form in a couple of seconds.
    const elapsed = Date.now() - Number(body.startedAt);
    if (!Number.isFinite(elapsed) || elapsed < LIMITS.minFormSeconds * 1000) {
      return fail("Please review your details and try again.");
    }

    if (!(await verifyTurnstile(body.turnstileToken, req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null))) {
      return fail("Please complete the security check and try again.", 400, { field: "turnstile" });
    }

    // Shop closed? Checked against the database, never a cached copy.
    const [shop, business] = await Promise.all([getShopStatusFresh(), getBusinessFresh()]);
    const live = shopNow(business.hours.schedule, shop);
    if (!live.open) {
      return fail(`We're not taking orders right now. ${live.message}`.trim(), 403, { closed: true, reason: live.reason });
    }

    const name = str(body.name, 80);
    if (name.length < 2) return fail("Please enter your name", 400, { field: "name" });

    const phone = normalizeIndianMobile(str(body.phone, 25));
    if (!phone) {
      return fail("Enter a valid 10-digit mobile number", 400, { field: "phone" });
    }

    const emailResult = normalizeEmail(str(body.email, 130));
    if (emailResult === null) return fail("That email doesn't look right", 400, { field: "email" });
    const email = emailResult ?? null;

    const addr = parseAddress(body.address);
    if ("error" in addr) return fail(addr.error, 400, { field: addr.field });
    const address = addr.value;

    if (body.consent !== true) {
      return fail("Please tick the box to accept the policies", 400, { field: "consent" });
    }

    const note = str(body.note, 300);
    const slot = str(body.slot, 60);
    if (!isValidSlot(slot, business.delivery.slots)) {
      return fail("Please choose a delivery slot", 400, { field: "slot" });
    }

    const rawItems: unknown = body.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) return fail("Your cart is empty");
    if (rawItems.length > 30) return fail("Too many items");

    // Prices, offers, GST, quantities and time rules all come from the shop's data, never from the browser.
    const catalogue = await getProducts();
    const now = Date.now();
    const chosen: { product: Product; weightKg: number }[] = [];
    const seen = new Set<string>();
    for (const item of rawItems as { id?: string; weightKg?: number }[]) {
      const product = catalogue.find((p) => p.id === item?.id);
      const weight = Math.round(Number(item?.weightKg) * 100) / 100;
      if (!product || !Number.isFinite(weight) || weight <= 0 || seen.has(product.id)) {
        return fail("Some items are no longer available. Please refresh and try again.");
      }
      seen.add(product.id);
      if (product.inStock === false) {
        return fail(`${product.name} is sold out. Please remove it and try again.`, 409);
      }
      const note = unavailableNote(product, now);
      if (note) return fail(`${product.name} can't be ordered right now. ${note}.`, 409);
      if (!isAllowedWeight(product, weight)) {
        return fail(`${qtyText(product, weight)} isn't available for ${product.name}. Please pick another quantity.`, 409);
      }
      chosen.push({ product, weightKg: weight });
    }

    const priced = priceCart(chosen, business.tax, now);
    const subtotal = priced.subtotal;
    if (subtotal < business.delivery.minOrder) return fail(`Minimum order is ₹${business.delivery.minOrder}.`);
    const deliveryFee = deliveryFeeFor(subtotal, business.delivery);
    const total = priced.payable + deliveryFee;
    const items = priced.lines.map((l) => {
      const product = chosen.find((c) => c.product.id === l.id)!.product;
      return {
        id: l.id,
        name: l.name,
        category: l.category,
        quantity: isPacked(product) ? (product.packLabel ? qtyText(product, l.weightKg) : `${qtyText(product, l.weightKg)} (${fractionText(l.weightKg)} kg)`) : `${fractionText(l.weightKg)} ${product.isEgg ? "dozen" : "kg"}`,
        weightKg: l.weightKg,
        price: l.price,
        unitPrice: l.unitPrice,
        listPrice: l.listPrice,
        gstRate: l.gstRate,
        gstAmount: l.gstAmount,
        gstInclusive: l.gstInclusive,
        hsn: l.hsn || undefined,
      };
    });

    // Delivery area: a circle around the shop. The customer's pin on the map decides.
    let distance: number | null = null;
    if (business.delivery.radiusKm > 0) {
      if (address.lat === undefined || address.lng === undefined) {
        return fail("Please pin your delivery location on the map so we can check we deliver there.", 400, { field: "location" });
      }
      distance = Math.round(distanceKm({ lat: address.lat, lng: address.lng }, business.maps) * 100) / 100;
      if (distance > business.delivery.radiusKm) {
        return fail(
          `Sorry, we only deliver within ${business.delivery.radiusKm} km of the shop and this location is about ${distance.toFixed(1)} km away. Please call us if you think this is wrong.`,
          422,
          { field: "location" }
        );
      }
    } else if (address.lat !== undefined && address.lng !== undefined) {
      distance = Math.round(distanceKm({ lat: address.lat, lng: address.lng }, business.maps) * 100) / 100;
    }

    // Abuse limits (blocked numbers, rate limits, duplicate orders).
    const supabase = getSupabase();
    // Production must persist orders. Never report success when the database is missing.
    if (!supabase) {
      console.error("[order] Supabase is not configured; refusing to accept the order.");
      return fail("Orders are temporarily unavailable. Please call the shop.", 503);
    }

    const stats = await gatherOrderStats(supabase, {
      phone,
      ipHash,
      fingerprint: orderFingerprint(items),
    });
    const verdict = evaluateOrderLimits(stats);
    if (!verdict.ok) return fail(verdict.error, verdict.status);

    let orderId: string | null = null;
    let orderNumber: number | null = null;
    const addressLine = formatAddress(address);
    const { data, error } = await supabase
      .from("orders")
      .insert({
        customer_name: name,
        phone,
        email,
        address: addressLine,
        area: address.area,
        landmark: address.landmark ?? null,
        pincode: address.pincode,
        lat: address.lat ?? null,
        lng: address.lng ?? null,
        note: note || null,
        items,
        total,
        delivery_fee: deliveryFee,
        subtotal,
        gst_total: priced.gstTotal,
        // Order-level flag: true when every line that carries GST has it inside its price.
        gst_inclusive: priced.gstTotal > 0 ? priced.gstExtra === 0 && priced.lines.filter((l) => l.gstAmount > 0).every((l) => l.gstInclusive) : business.tax.inclusive,
        distance_km: distance,
        slot,
        ip_hash: ipHash,
        consent_at: new Date().toISOString(),
        policy_versions: await getPolicyVersions(),
      })
      .select("id, order_number")
      .single();
    if (error) {
      console.error("Supabase order insert error:", error);
      return fail("We couldn't save your order. Please try again or call the shop.", 500);
    }
    orderId = data.id;
    orderNumber = data.order_number;

    // Requests sent at the same instant can all pass the check above, so look again now that this order
    // is saved. If it is over a limit, take it back out. Earlier orders always win.
    const recheck = await verifyAfterInsert(supabase, {
      orderId: data.id,
      phone,
      ipHash,
      fingerprint: orderFingerprint(items),
    });
    if (!recheck.ok) {
      await supabase.from("orders").delete().eq("id", data.id);
      return fail(recheck.error, recheck.status);
    }

    const itemRows = items
      .map(
        (item) =>
          `<tr>
            <td style="padding:6px 12px;border-bottom:1px solid #eee;">${esc(item.name)}</td>
            <td style="padding:6px 12px;border-bottom:1px solid #eee;">${esc(item.quantity)}</td>
            <td style="padding:6px 12px;border-bottom:1px solid #eee;">₹${item.price}</td>
          </tr>`
      )
      .join("");

    const html = `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;">
        <div style="background:#D63E0A;padding:24px 32px;border-radius:12px 12px 0 0;">
          <h1 style="color:white;margin:0;font-size:22px;">New Order${orderNumber ? ` #${orderNumber}` : ""} — call to confirm</h1>
          <p style="color:rgba(255,255,255,0.8);margin:6px 0 0;font-size:14px;">
            ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
          </p>
        </div>
        <div style="background:#fff;padding:28px 32px;border:1px solid #eee;border-top:none;">
          <p style="margin:4px 0;font-size:15px;"><strong>Name:</strong> ${esc(name)}</p>
          <p style="margin:4px 0;font-size:15px;"><strong>Phone:</strong> ${esc(formatPhone(phone))}</p>
          ${email ? `<p style="margin:4px 0;font-size:15px;"><strong>Email:</strong> ${esc(email)}</p>` : ""}
          <p style="margin:4px 0;font-size:15px;"><strong>Address:</strong> ${esc(addressLine)}</p>
          <p style="margin:4px 0;font-size:15px;"><strong>Slot:</strong> ${esc(slot)}</p>
          ${note ? `<p style="margin:4px 0;font-size:15px;"><strong>Note:</strong> ${esc(note)}</p>` : ""}
        </div>
        <div style="background:#fff;padding:0 32px 28px;border:1px solid #eee;border-top:none;">
          <table style="width:100%;border-collapse:collapse;font-size:15px;"><tbody>${itemRows}</tbody></table>
          ${priced.gstIncluded > 0 ? `<p style="margin:12px 0 0;font-size:14px;">GST included in prices: ₹${priced.gstIncluded.toFixed(2)}</p>` : ""}${priced.gstExtra > 0 ? `<p style="margin:6px 0 0;font-size:14px;">GST added: ₹${priced.gstExtra}</p>` : ""}
          <p style="margin:6px 0 0;font-size:14px;">Delivery: ${deliveryFee ? `₹${deliveryFee}` : "Free"}</p>
          <p style="margin:6px 0 0;font-size:18px;font-weight:700;color:#D63E0A;">Total ₹${total}</p>
        </div>
      </div>
    `;

    try {
      await resend?.emails.send({
        from: "onboarding@resend.dev",
        to: "kgbroilersandeggs@gmail.com",
        subject: `New Order from ${name} — ₹${total}`,
        html,
      });
    } catch (err) {
      // Email is best-effort; the order is already saved.
      console.error("Order email error:", err);
    }

    return NextResponse.json({ success: true, id: orderId, orderNumber, total, deliveryFee });
  } catch (err) {
    console.error("Order error:", err);
    return fail("Failed to send order", 500);
  }
}
