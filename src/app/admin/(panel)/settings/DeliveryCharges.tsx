"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../../api";
import { useUi } from "../../ui";

type Rules = { fee: number; minOrder: number; freeAbove: number };

const field =
  "min-h-12 w-full rounded-xl border border-warm-gray px-4 text-base outline-none focus:border-accent";

/** Day-to-day controls for delivery charge and the minimum order amount. */
export default function DeliveryCharges() {
  const { toast } = useUi();
  const [form, setForm] = useState<{ fee: string; minOrder: string; freeAbove: string } | null>(null);
  const [saved, setSaved] = useState<Rules | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const d = (await adminApi("/api/admin/delivery")) as Rules;
      setSaved(d);
      setForm({
        fee: String(d.fee),
        minOrder: String(d.minOrder),
        freeAbove: d.freeAbove > 0 ? String(d.freeAbove) : "",
      });
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!form || !saved) {
    return <p className="py-8 text-center text-base text-secondary-text">{error || "Loading…"}</p>;
  }

  const current = form;
  const savedRules = saved;

  const feeOk = current.fee !== "" && Number.isInteger(Number(current.fee));
  const minOk = current.minOrder !== "" && Number.isInteger(Number(current.minOrder));
  const freeOk = current.freeAbove.trim() === "" || Number.isInteger(Number(current.freeAbove));
  const nextFree = current.freeAbove.trim() === "" ? 0 : Number(current.freeAbove);
  const dirty =
    feeOk &&
    minOk &&
    freeOk &&
    (Number(current.fee) !== savedRules.fee || Number(current.minOrder) !== savedRules.minOrder || nextFree !== savedRules.freeAbove);
  const canSave = feeOk && minOk && freeOk;

  async function save() {
    if (!canSave) {
      setError("Enter whole numbers for delivery charge and minimum order.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const d = (await adminApi("/api/admin/delivery", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fee: current.fee,
          minOrder: current.minOrder,
          freeAbove: current.freeAbove.trim() === "" ? 0 : current.freeAbove,
        }),
      })) as Rules;
      setSaved(d);
      setForm({
        fee: String(d.fee),
        minOrder: String(d.minOrder),
        freeAbove: d.freeAbove > 0 ? String(d.freeAbove) : "",
      });
      toast({ text: "Delivery charges saved. The shop website uses them straight away." });
    } catch (e) {
      setError((e as Error).message);
      toast({ text: `Not saved. ${(e as Error).message}`, tone: "error" });
    }
    setBusy(false);
  }

  return (
    <section className="max-w-xl space-y-5 rounded-2xl border border-warm-gray bg-white p-4 sm:p-5">
      <div>
        <h2 className="font-body text-lg font-semibold">Delivery charges</h2>
        <p className="text-base text-secondary-text">
          These apply in the cart, at checkout, and when an order is placed. Radius and time slots stay under{" "}
          <a href="/admin/content?tab=business" className="font-medium text-accent underline">
            Website content → Business details
          </a>
          .
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-base text-red-700">
          {error}
        </p>
      )}

      <label className="block">
        <span className="mb-1.5 block text-base font-medium">Delivery charge (₹)</span>
        <input
          className={field}
          inputMode="numeric"
          value={form.fee}
          onChange={(e) => setForm({ ...form, fee: e.target.value.replace(/[^\d]/g, "") })}
          aria-describedby="fee-hint"
        />
        <span id="fee-hint" className="mt-1 block text-sm text-secondary-text">
          Charged on every order below the free-delivery amount.
        </span>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-base font-medium">Minimum order for delivery (₹)</span>
        <input
          className={field}
          inputMode="numeric"
          value={form.minOrder}
          onChange={(e) => setForm({ ...form, minOrder: e.target.value.replace(/[^\d]/g, "") })}
          aria-describedby="min-hint"
        />
        <span id="min-hint" className="mt-1 block text-sm text-secondary-text">
          Customers cannot send an order unless the items total at least this amount.
        </span>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-base font-medium">
          Free delivery from (₹) <span className="font-normal text-secondary-text">(optional)</span>
        </span>
        <input
          className={field}
          inputMode="numeric"
          placeholder="Never free"
          value={form.freeAbove}
          onChange={(e) => setForm({ ...form, freeAbove: e.target.value.replace(/[^\d]/g, "") })}
          aria-describedby="free-hint"
        />
        <span id="free-hint" className="mt-1 block text-sm text-secondary-text">
          Leave empty if delivery is never free. Example: 500 means free when the cart is ₹500 or more.
        </span>
      </label>

      <p className="rounded-xl bg-cream px-4 py-3 text-base">
        Right now: delivery ₹{form.fee || 0}
        {Number(form.freeAbove) > 0 ? `, free from ₹${form.freeAbove}` : ", never free"}. Minimum order ₹
        {form.minOrder || 0}.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy || !dirty || !canSave} className="btn-primary min-h-12 !px-8 !text-base disabled:opacity-50">
          {busy ? "Saving…" : "Save"}
        </button>
        {dirty && (
          <button
            type="button"
            onClick={() =>
              setForm({
                fee: String(savedRules.fee),
                minOrder: String(savedRules.minOrder),
                freeAbove: savedRules.freeAbove > 0 ? String(savedRules.freeAbove) : "",
              })
            }
            className="min-h-12 px-3 text-base text-secondary-text underline"
          >
            Discard
          </button>
        )}
      </div>
    </section>
  );
}
