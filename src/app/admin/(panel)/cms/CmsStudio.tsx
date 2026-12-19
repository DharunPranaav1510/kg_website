"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ExternalLink, Eye, Monitor, Pencil, RefreshCw, Smartphone } from "lucide-react";
import { DEFAULT_SITE_TEXT, mergeSiteText, type SiteText } from "@/lib/site-text";
import { adminApi } from "../../api";
import { useUi } from "../../ui";
import BusinessEditor from "../content/BusinessEditor";
import FaqEditor from "../content/FaqEditor";
import PoliciesEditor from "../content/PoliciesEditor";
import TestimonialsEditor from "../content/TestimonialsEditor";
import { Field, Notice, fieldCls, useFlash } from "../content/ui";
import { flattenSiteText, sameText } from "./preview";

type TextSection = "hero" | "why" | "process" | "cta";
type SectionId = TextSection | "faq" | "reviews" | "policies" | "business";

interface SectionDef {
  id: SectionId;
  label: string;
  hint: string;
  /** Typed text shows on the page straight away (before saving). Others refresh after you save. */
  live: boolean;
  page: string;
  scroll: string;
}

const SECTIONS: SectionDef[] = [
  { id: "hero", label: "Home page banner", hint: "The big pictures and headings at the top", live: true, page: "/", scroll: "hero" },
  { id: "why", label: "Why choose us", hint: "Intro and four reasons", live: true, page: "/", scroll: "why" },
  { id: "process", label: "Our process", hint: "Farm to doorstep steps", live: true, page: "/", scroll: "process" },
  { id: "reviews", label: "Customer reviews", hint: "Reviews shown on the home page", live: false, page: "/", scroll: "reviews" },
  { id: "faq", label: "Questions & answers (FAQ)", hint: "Common questions on the home page", live: false, page: "/", scroll: "faq" },
  { id: "cta", label: "Closing call to action", hint: "The dark box near the bottom", live: true, page: "/", scroll: "cta" },
  { id: "business", label: "Contact, delivery & notice bar", hint: "Phone, address, delivery fees, top notice", live: false, page: "/contact", scroll: "top" },
  { id: "policies", label: "Policies", hint: "Privacy, terms, delivery, refunds", live: false, page: "/policies", scroll: "top" },
];

const PAGES = [
  { path: "/", label: "Home" },
  { path: "/shop", label: "Shop" },
  { path: "/about", label: "About" },
  { path: "/contact", label: "Contact" },
  { path: "/policies", label: "Policies" },
];

type Device = "desktop" | "phone";
const DESKTOP_W = 1280;
const PHONE = { w: 390, h: 780 };

export default function CmsStudio() {
  const { toast } = useUi();
  const [saved, setSaved] = useState<SiteText | null>(null);
  const [draft, setDraft] = useState<SiteText | null>(null);
  const [open, setOpen] = useState<SectionId>("hero");
  const [heroIdx, setHeroIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [path, setPath] = useState("/");
  const [device, setDevice] = useState<Device>("desktop");
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [frameKey, setFrameKey] = useState(0);
  const [ready, setReady] = useState(false);
  const { msg, flash } = useFlash();

  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 800, h: 600 });
  const draftRef = useRef<SiteText | null>(null);
  draftRef.current = draft;

  const dirty = !!saved && !!draft && !sameText(saved, draft);

  // ---- load the saved wording
  useEffect(() => {
    adminApi("/api/admin/site-text")
      .then((d) => {
        const t = mergeSiteText(d.siteText);
        setSaved(t);
        setDraft(t);
      })
      .catch((e) => flash("error", (e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- keep the preview area measured so the page can be scaled to fit
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [mobileTab]);

  // ---- send to the preview
  const post = useCallback((msg: unknown) => {
    frame.current?.contentWindow?.postMessage(msg, window.location.origin);
  }, []);
  const pushDraft = useCallback(() => {
    if (draftRef.current) post({ type: "kg-cms-set", values: flattenSiteText(draftRef.current) });
  }, [post]);

  useEffect(() => {
    if (!ready || !draft) return;
    const t = window.setTimeout(pushDraft, 80);
    return () => window.clearTimeout(t);
  }, [draft, ready, pushDraft]);

  const scrollPreview = useCallback(
    (section: string, hero?: number) => post({ type: "kg-cms-section", section, hero }),
    [post]
  );

  // The page inside the frame says when it has loaded (also after every reload).
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as { type?: string; path?: string } | null;
      if (d?.type !== "kg-cms-ready") return;
      setReady(true);
      if (d.path) setPath(d.path);
      pushDraft();
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [pushDraft]);

  // Anything saved in the embedded editors (reviews, FAQ, policies, contact) refreshes the page.
  useEffect(() => {
    const onSaved = () => window.setTimeout(() => reload(), 400);
    window.addEventListener("kg-admin-saved", onSaved);
    return () => window.removeEventListener("kg-admin-saved", onSaved);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function reload() {
    setReady(false);
    setFrameKey((k) => k + 1);
  }

  function choose(s: SectionDef) {
    const next = open === s.id ? null : s.id;
    if (next) {
      setOpen(next);
      if (s.page !== path && !(s.page === "/" && path === "/")) {
        setReady(false);
        setPath(s.page);
        setFrameKey((k) => k + 1);
      }
      scrollPreview(s.scroll, s.id === "hero" ? heroIdx : undefined);
    } else {
      setOpen("" as SectionId);
    }
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      const d = await adminApi("/api/admin/site-text", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      const t = mergeSiteText(d.siteText);
      setSaved(t);
      setDraft(t);
      toast({ text: "Published. The shop now shows your changes." });
    } catch (e) {
      flash("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const upd = (fn: (d: SiteText) => void) =>
    setDraft((cur) => {
      if (!cur) return cur;
      const next = JSON.parse(JSON.stringify(cur)) as SiteText;
      fn(next);
      return next;
    });

  const resetSection = (id: TextSection) => upd((d) => Object.assign(d, { [id]: JSON.parse(JSON.stringify(DEFAULT_SITE_TEXT[id])) }));

  // ---- preview sizing
  const frameW = device === "desktop" ? DESKTOP_W : PHONE.w;
  const frameH = device === "desktop" ? Math.max(200, Math.round(box.h / Math.min(1, (box.w - 8) / DESKTOP_W))) : PHONE.h;
  const scale = device === "desktop" ? Math.min(1, (box.w - 8) / DESKTOP_W) : Math.min(1, (box.h - 8) / PHONE.h, (box.w - 8) / PHONE.w);
  const src = useMemo(() => `${path}${path.includes("?") ? "&" : "?"}cmspreview=1`, [path]);

  const heroTabs = (
    <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Banner">
      {DEFAULT_SITE_TEXT.hero.map((_, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={heroIdx === i}
          onClick={() => {
            setHeroIdx(i);
            scrollPreview("hero", i);
          }}
          className={`min-h-11 flex-shrink-0 rounded-full border px-4 text-sm font-medium ${heroIdx === i ? "border-accent bg-accent text-white" : "border-warm-gray bg-white text-secondary-text"}`}
        >
          {["Chicken", "Mutton", "Eggs", "Ready-to-Cook"][i]}
        </button>
      ))}
    </div>
  );

  function textSection(id: TextSection) {
    if (!draft) return null;
    return (
      <div className="space-y-4">
        {id === "hero" && (
          <>
            {heroTabs}
            <Area label="Heading" hint="Two lines: press Enter between them. The second line is shown in colour." rows={2} max={80} value={draft.hero[heroIdx].headline} onChange={(v) => upd((d) => (d.hero[heroIdx].headline = v))} />
            <Area label="Short text under the heading" rows={3} max={240} value={draft.hero[heroIdx].subtext} onChange={(v) => upd((d) => (d.hero[heroIdx].subtext = v))} />
            <p className="text-sm text-secondary-text">The pictures and the Shop button for each banner are not changed here.</p>
          </>
        )}
        {id === "why" && (
          <>
            <Line label="Small label" max={60} value={draft.why.label} onChange={(v) => upd((d) => (d.why.label = v))} />
            <Area label="Heading" rows={2} max={80} value={draft.why.title} onChange={(v) => upd((d) => (d.why.title = v))} />
            <Area label="Intro" rows={3} max={400} value={draft.why.subtitle} onChange={(v) => upd((d) => (d.why.subtitle = v))} />
            {draft.why.pillars.map((p, i) => (
              <Card key={i} title={`Reason ${i + 1}`}>
                <Line label="Title" max={60} value={p.title} onChange={(v) => upd((d) => (d.why.pillars[i].title = v))} />
                <Area label="Text" rows={3} max={300} value={p.description} onChange={(v) => upd((d) => (d.why.pillars[i].description = v))} />
              </Card>
            ))}
          </>
        )}
        {id === "process" && (
          <>
            <Line label="Small label" max={60} value={draft.process.label} onChange={(v) => upd((d) => (d.process.label = v))} />
            <Area label="Heading" rows={2} max={80} value={draft.process.title} onChange={(v) => upd((d) => (d.process.title = v))} />
            <Area label="Intro" rows={3} max={400} value={draft.process.subtitle} onChange={(v) => upd((d) => (d.process.subtitle = v))} />
            {draft.process.steps.map((p, i) => (
              <Card key={i} title={`Step ${i + 1}`}>
                <Line label="Title" max={40} value={p.title} onChange={(v) => upd((d) => (d.process.steps[i].title = v))} />
                <Area label="Text" rows={3} max={300} value={p.description} onChange={(v) => upd((d) => (d.process.steps[i].description = v))} />
              </Card>
            ))}
            <Line label="Line at the bottom" max={200} value={draft.process.footer} onChange={(v) => upd((d) => (d.process.footer = v))} />
          </>
        )}
        {id === "cta" && (
          <>
            <Line label="Small label" max={80} value={draft.cta.eyebrow} onChange={(v) => upd((d) => (d.cta.eyebrow = v))} />
            <Line label="Heading" max={80} value={draft.cta.headline} onChange={(v) => upd((d) => (d.cta.headline = v))} />
            <Line label="Coloured word on the second line" optional max={40} value={draft.cta.highlight} onChange={(v) => upd((d) => (d.cta.highlight = v))} />
            <Area label="Text" rows={3} max={300} value={draft.cta.subtext} onChange={(v) => upd((d) => (d.cta.subtext = v))} />
            <p className="text-sm text-secondary-text">The delivery fee line under the buttons follows your delivery settings.</p>
          </>
        )}
        <button type="button" onClick={() => resetSection(id)} className="min-h-11 text-sm font-medium text-secondary-text underline underline-offset-4">
          Put back the original wording for this section
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[110rem] space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">CMS</h1>
          <p className="text-base text-secondary-text">Pick a part of the website, change it, and watch the page next to it.</p>
        </div>
        <div className="flex items-center gap-2 lg:hidden" role="tablist">
          {(["edit", "preview"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={mobileTab === t} onClick={() => setMobileTab(t)} className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${mobileTab === t ? "border-accent bg-accent text-white" : "border-warm-gray bg-white text-secondary-text"}`}>
              {t === "edit" ? <Pencil size={15} /> : <Eye size={15} />}
              {t === "edit" ? "Edit" : "Preview"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:h-[calc(100vh-13rem)] lg:min-h-[34rem] lg:grid-cols-[minmax(22rem,30rem)_1fr]">
        {/* ------------------------------------------------ editor */}
        <section className={`${mobileTab === "edit" ? "block" : "hidden"} min-h-0 overflow-y-auto rounded-2xl border border-warm-gray bg-white lg:block`} aria-label="Edit">
          {msg && <div className="p-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
          <ul className="divide-y divide-warm-gray">
            {SECTIONS.map((s) => {
              const isOpen = open === s.id;
              return (
                <li key={s.id}>
                  <button type="button" aria-expanded={isOpen} onClick={() => choose(s)} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold">{s.label}</span>
                      <span className="block text-sm text-secondary-text">{s.hint}</span>
                    </span>
                    {s.live && <span className="hidden flex-shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success sm:block">Live as you type</span>}
                    <ChevronDown size={18} className={`flex-shrink-0 text-secondary-text transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="border-t border-warm-gray bg-background/60 p-4">
                      {s.live ? (
                        draft ? textSection(s.id as TextSection) : <p className="text-secondary-text">Loading…</p>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-sm text-secondary-text">Saving here publishes straight away, and the page on the right refreshes by itself.</p>
                          {s.id === "faq" && <FaqEditor />}
                          {s.id === "reviews" && <TestimonialsEditor />}
                          {s.id === "policies" && <PoliciesEditor />}
                          {s.id === "business" && <BusinessEditor />}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
            <li>
              <a href="/admin/products" className="flex min-h-16 items-center gap-3 px-4 py-3">
                <span className="flex-1">
                  <span className="block text-base font-semibold">Products, prices &amp; photos</span>
                  <span className="block text-sm text-secondary-text">Open the product list to change prices, stock, offers and pictures</span>
                </span>
                <ExternalLink size={16} className="text-secondary-text" />
              </a>
            </li>
          </ul>
        </section>

        {/* ------------------------------------------------ preview */}
        <section className={`${mobileTab === "preview" ? "flex" : "hidden"} min-h-[70vh] min-w-0 flex-col overflow-hidden rounded-2xl border border-warm-gray bg-cream lg:flex`} aria-label="Website preview">
          <div className="flex flex-wrap items-center gap-2 border-b border-warm-gray bg-white px-3 py-2">
            <select value={PAGES.some((p) => p.path === path) ? path : ""} onChange={(e) => { setReady(false); setPath(e.target.value); setFrameKey((k) => k + 1); }} className="min-h-10 rounded-lg border border-warm-gray bg-white px-2 text-sm" aria-label="Page to preview">
              {!PAGES.some((p) => p.path === path) && <option value="">{path}</option>}
              {PAGES.map((p) => <option key={p.path} value={p.path}>{p.label}</option>)}
            </select>
            <div className="flex overflow-hidden rounded-lg border border-warm-gray" role="group" aria-label="Screen size">
              {([["desktop", Monitor, "Computer"], ["phone", Smartphone, "Phone width"]] as const).map(([d, Icon, label]) => (
                <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`flex min-h-10 items-center gap-1.5 px-3 text-sm ${device === d ? "bg-accent text-white" : "bg-white text-secondary-text"}`}>
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={reload} className="flex min-h-10 items-center gap-1.5 rounded-lg border border-warm-gray bg-white px-3 text-sm text-secondary-text">
              <RefreshCw size={14} /> Refresh
            </button>
            <a href={path} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-1.5 rounded-lg border border-warm-gray bg-white px-3 text-sm text-secondary-text">
              <ExternalLink size={14} /> Open site
            </a>
            <div className="ml-auto flex items-center gap-2">
              {dirty && <span className="text-sm font-medium text-amber-700">Not published yet</span>}
              {dirty && (
                <button type="button" onClick={() => saved && setDraft(saved)} disabled={saving} className="min-h-10 rounded-lg border border-warm-gray bg-white px-3 text-sm font-medium">
                  Undo changes
                </button>
              )}
              <button type="button" onClick={save} disabled={!dirty || saving} className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-40">
                {saving ? "Publishing…" : "Publish"}
              </button>
            </div>
          </div>
          <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden p-1">
            <div
              style={{
                width: frameW,
                height: frameH,
                transform: `scale(${scale})`,
                transformOrigin: device === "desktop" ? "top left" : "top center",
                marginLeft: device === "desktop" ? 0 : Math.max(0, (box.w - frameW * scale) / 2),
              }}
              className={device === "phone" ? "overflow-hidden rounded-[2rem] border-8 border-primary-text bg-white shadow-card" : "bg-white"}
            >
              <iframe
                key={frameKey}
                ref={frame}
                name="kg-cms-preview"
                src={src}
                title="Website preview"
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-warm-gray bg-white p-3">
      <legend className="px-1 text-sm font-semibold text-secondary-text">{title}</legend>
      {children}
    </fieldset>
  );
}

function Line({ label, value, onChange, max, hint, optional }: { label: string; value: string; onChange: (v: string) => void; max: number; hint?: string; optional?: boolean }) {
  return (
    <Field label={label} hint={hint} optional={optional}>
      <input className={fieldCls} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function Area({ label, value, onChange, max, rows, hint }: { label: string; value: string; onChange: (v: string) => void; max: number; rows: number; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <textarea className={fieldCls} rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
