"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ExternalLink, Eye, History, Images, Lock, Pencil, Redo2, Undo2, UploadCloud } from "lucide-react";
import { useUi } from "../../ui";
import BusinessEditor from "../content/BusinessEditor";
import FaqEditor from "../content/FaqEditor";
import PoliciesEditor from "../content/PoliciesEditor";
import TestimonialsEditor from "../content/TestimonialsEditor";
import type { SiteText } from "@/lib/site-text";
import { CtaEditor, HeroEditor, NoticeEditor, ProcessEditor, SeoEditor, WhyEditor, type EditorProps } from "./editors";
import HistoryDrawer from "./HistoryDrawer";
import MediaLibrary from "./MediaLibrary";
import Preview, { type PreviewHandle } from "./Preview";
import SetupCard from "./SetupCard";
import { useCmsDocument } from "./useCmsDocument";

type SectionId = "hero" | "why" | "process" | "reviews" | "faq" | "cta" | "notice" | "seo" | "business" | "policies";

interface SectionDef {
  id: SectionId;
  label: string;
  hint: string;
  /** Part of the document this section edits (undefined for sections that save on their own). */
  part?: (t: SiteText) => unknown;
  page: string;
  scroll: string;
  Editor?: (p: EditorProps) => React.ReactNode;
  /** Typing shows on the page straight away. */
  live?: boolean;
}

const SECTIONS: SectionDef[] = [
  { id: "hero", label: "Home page banner", hint: "Pictures, headings and text at the top", part: (t) => t.hero, page: "/", scroll: "hero", Editor: HeroEditor, live: true },
  { id: "notice", label: "Top notice bar", hint: "Festival timings, offers", part: (t) => t.announcement, page: "/", scroll: "top", Editor: NoticeEditor, live: true },
  { id: "why", label: "Why choose us", hint: "Intro, photo and four reasons", part: (t) => t.why, page: "/", scroll: "why", Editor: WhyEditor, live: true },
  { id: "process", label: "Our process", hint: "Farm to doorstep steps", part: (t) => t.process, page: "/", scroll: "process", Editor: ProcessEditor, live: true },
  { id: "reviews", label: "Customer reviews", hint: "Saves on its own", page: "/", scroll: "reviews" },
  { id: "faq", label: "Questions & answers", hint: "Saves on its own", page: "/", scroll: "faq" },
  { id: "cta", label: "Closing call to action", hint: "The dark box near the bottom", part: (t) => t.cta, page: "/", scroll: "cta", Editor: CtaEditor, live: true },
  { id: "seo", label: "Google title & description", hint: "How the shop appears in search", part: (t) => t.seo, page: "/", scroll: "top", Editor: SeoEditor },
  { id: "business", label: "Contact & delivery details", hint: "Saves on its own", page: "/contact", scroll: "top" },
  { id: "policies", label: "Policies", hint: "Saves on its own", page: "/policies", scroll: "top" },
];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const clock = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "");

export default function CmsStudio() {
  const { toast, confirm } = useUi();
  const doc = useCmsDocument();
  const { draft, published } = doc;
  const preview = useRef<PreviewHandle>(null);

  const [open, setOpen] = useState<SectionId | null>("hero");
  const [visited, setVisited] = useState<Set<SectionId>>(new Set(["hero"]));
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [picker, setPicker] = useState<{ current: string; done: (url: string) => void } | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [checking, setChecking] = useState(false);

  const setup = doc.status === "setup";
  const changed = useMemo(() => SECTIONS.filter((s) => s.part && draft && published && !same(s.part(draft), s.part(published))), [draft, published]);

  // ---- section handling
  const choose = (s: SectionDef) => {
    if (open === s.id) return setOpen(null);
    setOpen(s.id);
    setVisited((v) => new Set(v).add(s.id));
    preview.current?.goTo(s.page);
    preview.current?.focus(s.scroll, s.id === "hero" ? 0 : undefined);
  };
  const focus = useCallback((section: string, hero?: number) => preview.current?.focus(section, hero), []);
  const openPicker = useCallback((current: string, done: (url: string) => void) => setPicker({ current, done }), []);

  // ---- the existing editors (reviews, FAQ, policies, contact) refresh the page after they save
  useEffect(() => {
    const onSaved = () => window.setTimeout(() => preview.current?.reload(), 500);
    window.addEventListener("kg-admin-saved", onSaved);
    return () => window.removeEventListener("kg-admin-saved", onSaved);
  }, []);

  // ---- keyboard: Ctrl/Cmd+S saves, Ctrl+Z / Ctrl+Y outside text boxes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      const typing = e.target instanceof HTMLElement && /^(input|textarea|select)$/i.test(e.target.tagName);
      if (k === "s") {
        e.preventDefault();
        void doc.flush().then(() => toast({ text: "Draft saved.", ms: 2000 }));
      } else if (!typing && k === "z") {
        e.preventDefault();
        e.shiftKey ? doc.redo() : doc.undo();
      } else if (!typing && k === "y") {
        e.preventDefault();
        doc.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, toast]);

  // ---- leaving with work that has not reached the server
  useEffect(() => {
    if (!doc.unsynced) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [doc.unsynced]);

  async function discard() {
    const r = await confirm({ title: "Throw away your unpublished changes?", body: "The draft goes back to what is live on the website.", confirmLabel: "Throw away changes", danger: true });
    if (r.choice !== "confirm") return;
    try {
      await doc.discard();
      toast({ text: "Draft cleared. It matches the live site again." });
    } catch (e) {
      toast({ text: (e as Error).message, tone: "error" });
    }
  }

  async function recheck() {
    setChecking(true);
    await doc.load();
    setChecking(false);
  }

  // ------------------------------------------------------------------ status pill
  const pill = (() => {
    if (doc.status === "loading") return <span className="kg-cms-shimmer h-9 w-40 rounded-full" />;
    if (doc.saveState === "saving") return <Pill tone="muted"><span className="kg-cms-pulse h-2 w-2 rounded-full bg-accent" /> Saving…</Pill>;
    if (doc.saveState === "error") {
      return (
        <button type="button" onClick={() => void doc.flush()} title={doc.saveError} className="flex min-h-9 items-center gap-1.5 rounded-full bg-red-50 px-3 text-sm font-medium text-red-700">
          <AlertTriangle size={14} /> Not saved. Try again
        </button>
      );
    }
    if (doc.changedFromLive) return <Pill tone="warn"><Check size={14} className="kg-cms-check" /> Draft saved {clock(doc.meta.draftSavedAt)}</Pill>;
    return <Pill tone="ok"><Check size={14} className="kg-cms-check" /> Live site is up to date</Pill>;
  })();

  const toolbarRight = (
    <>
      <button type="button" onClick={doc.undo} disabled={!doc.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)" className="flex h-10 w-10 items-center justify-center rounded-lg border border-warm-gray bg-white text-secondary-text transition-colors hover:bg-cream disabled:opacity-35"><Undo2 size={16} /></button>
      <button type="button" onClick={doc.redo} disabled={!doc.canRedo} aria-label="Redo" title="Redo (Ctrl+Y)" className="flex h-10 w-10 items-center justify-center rounded-lg border border-warm-gray bg-white text-secondary-text transition-colors hover:bg-cream disabled:opacity-35"><Redo2 size={16} /></button>
    </>
  );

  return (
    <div className="mx-auto max-w-[110rem] space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="font-display text-2xl sm:text-3xl">CMS</h1>
          <p className="text-base text-secondary-text">Change the website and watch it update. Nothing is public until you press Publish.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pill}
          <button type="button" onClick={() => setLibraryOpen(true)} className="flex min-h-11 items-center gap-2 rounded-full border border-warm-gray bg-white px-4 text-sm font-medium transition-colors hover:border-accent hover:text-accent"><Images size={16} /> Pictures</button>
          <button type="button" onClick={() => setHistoryOpen(true)} className="flex min-h-11 items-center gap-2 rounded-full border border-warm-gray bg-white px-4 text-sm font-medium transition-colors hover:border-accent hover:text-accent"><History size={16} /> History</button>
          {doc.changedFromLive && <button type="button" onClick={discard} className="min-h-11 rounded-full px-3 text-sm font-medium text-secondary-text underline-offset-4 hover:text-red-700 hover:underline">Throw away changes</button>}
          <button type="button" onClick={() => setPublishOpen(true)} disabled={!doc.changedFromLive || setup || doc.publishing} className="relative flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 text-base font-semibold text-white shadow-soft transition-all hover:bg-accent-light active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
            <UploadCloud size={17} /> Publish
            {changed.length > 0 && <span className="kg-cms-pop absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-text px-1 text-xs font-bold">{changed.length}</span>}
          </button>
        </div>
      </div>

      <div className="flex gap-2 lg:hidden" role="tablist">
        {(["edit", "preview"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={mobileTab === t} onClick={() => setMobileTab(t)} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border text-sm font-medium transition-colors ${mobileTab === t ? "border-accent bg-accent text-white" : "border-warm-gray bg-white text-secondary-text"}`}>
            {t === "edit" ? <Pencil size={15} /> : <Eye size={15} />} {t === "edit" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:h-[calc(100vh-14rem)] lg:min-h-[36rem] lg:grid-cols-[minmax(23rem,31rem)_1fr]">
        {/* ------------------------------------------------ editor */}
        <section className={`${mobileTab === "edit" ? "block" : "hidden"} min-h-0 overflow-y-auto overscroll-contain rounded-2xl border border-warm-gray bg-white lg:block`} aria-label="Edit">
          {doc.status === "error" && (
            <div className="m-3 space-y-2 rounded-xl bg-red-50 p-4 text-red-800">
              <p className="font-medium">{doc.error || "The CMS could not load."}</p>
              <button type="button" onClick={() => void doc.load()} className="min-h-11 rounded-full bg-red-700 px-5 text-sm font-semibold text-white">Try again</button>
            </div>
          )}
          {setup && <SetupCard sql={doc.setupSql} onCheck={recheck} checking={checking} />}
          {doc.status === "loading" ? (
            <ul className="space-y-px p-3">{Array.from({ length: 6 }).map((_, i) => <li key={i} className="kg-cms-shimmer h-16 rounded-xl" />)}</ul>
          ) : (
            <ul className="divide-y divide-warm-gray">
              {SECTIONS.map((s, i) => {
                const isOpen = open === s.id;
                const dirty = changed.some((c) => c.id === s.id);
                const locked = setup && !!s.part;
                return (
                  <li key={s.id} className="kg-cms-pop" style={{ ["--d" as string]: `${i * 25}ms` }}>
                    <button type="button" aria-expanded={isOpen} onClick={() => choose(s)} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-cream/60">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-base font-semibold">
                          {s.label}
                          {dirty && <span title="Changed, not published" className="kg-cms-pop h-2.5 w-2.5 rounded-full bg-amber-500" />}
                        </span>
                        <span className="block text-sm text-secondary-text">{s.hint}</span>
                      </span>
                      {s.live && <span className="hidden flex-shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success sm:block">Live preview</span>}
                      {locked ? <Lock size={16} className="text-secondary-text" /> : <ChevronDown size={18} className={`flex-shrink-0 text-secondary-text transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />}
                    </button>
                    <div className="kg-cms-collapse" data-open={isOpen && !locked}>
                      <div inert={!isOpen || locked}>
                        {visited.has(s.id) && !locked && (
                          <div className="border-t border-warm-gray bg-background/60 p-4">
                            {s.Editor && draft ? (
                              <s.Editor doc={doc} draft={draft} openPicker={openPicker} focus={focus} />
                            ) : (
                              <div className="space-y-3">
                                <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900">This part has its own Save button and goes live straight away. The page on the right then refreshes.</p>
                                {s.id === "faq" && <FaqEditor />}
                                {s.id === "reviews" && <TestimonialsEditor />}
                                {s.id === "policies" && <PoliciesEditor />}
                                {s.id === "business" && <BusinessEditor hideNotice />}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
              <li>
                <a href="/admin/products" className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-cream/60">
                  <span className="flex-1">
                    <span className="block text-base font-semibold">Products, prices &amp; photos</span>
                    <span className="block text-sm text-secondary-text">Prices, stock, offers and product pictures</span>
                  </span>
                  <ExternalLink size={16} className="text-secondary-text" />
                </a>
              </li>
            </ul>
          )}
        </section>

        {/* ------------------------------------------------ preview */}
        <div className={`${mobileTab === "preview" ? "block" : "hidden"} min-h-0 min-w-0 lg:block`}>
          <Preview ref={preview} draft={draft} published={published} toolbarRight={toolbarRight} />
        </div>
      </div>

      <HistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} doc={doc} />
      {libraryOpen && <MediaLibrary onClose={() => setLibraryOpen(false)} />}
      {picker && (
        <MediaLibrary
          current={picker.current}
          onClose={() => setPicker(null)}
          onPick={(url) => {
            picker.done(url);
            setPicker(null);
          }}
        />
      )}
      {publishOpen && (
        <PublishDialog
          sections={changed.map((c) => c.label)}
          busy={doc.publishing}
          onClose={() => setPublishOpen(false)}
          onPublish={async (note) => {
            try {
              await doc.publish(note);
              setPublishOpen(false);
              toast({ text: "Published. The shop now shows your changes.", undo: undefined });
              preview.current?.reload();
            } catch (e) {
              toast({ text: (e as Error).message, tone: "error" });
            }
          }}
        />
      )}
    </div>
  );
}

function Pill({ tone, children }: { tone: "ok" | "warn" | "muted"; children: React.ReactNode }) {
  const cls = { ok: "bg-success/10 text-success", warn: "bg-amber-100 text-amber-900", muted: "bg-cream text-secondary-text" }[tone];
  return <span className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${cls}`} aria-live="polite">{children}</span>;
}

function PublishDialog({ sections, busy, onClose, onPublish }: { sections: string[]; busy: boolean; onClose: () => void; onPublish: (note: string) => void }) {
  const [note, setNote] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  return (
    <div className="kg-cms-fade fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Publish changes"
        onSubmit={(e) => { e.preventDefault(); onPublish(note); }}
        className="kg-cms-pop w-full max-w-md space-y-4 rounded-t-3xl bg-white p-6 shadow-hover sm:rounded-3xl"
      >
        <div>
          <h2 className="font-display text-2xl">Publish to the website?</h2>
          <p className="mt-1 text-base text-secondary-text">Customers will see these changes straight away.</p>
        </div>
        <ul className="space-y-1.5 rounded-2xl bg-cream/70 p-3">
          {sections.map((s) => (
            <li key={s} className="flex items-center gap-2 text-base"><Check size={16} className="text-success" /> {s}</li>
          ))}
        </ul>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">What did you change? <span className="font-normal text-secondary-text">(optional, shown in History)</span></span>
          <input ref={ref} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="e.g. New Diwali banner" className="min-h-12 w-full rounded-xl border border-warm-gray px-3.5 text-base outline-none focus:border-accent" />
        </label>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={busy} className="min-h-12 rounded-full border border-warm-gray px-6 text-base font-medium">Not yet</button>
          <button type="submit" disabled={busy} className="min-h-12 rounded-full bg-accent px-7 text-base font-semibold text-white transition-transform active:scale-95 disabled:opacity-60">{busy ? "Publishing…" : "Publish now"}</button>
        </div>
      </form>
    </div>
  );
}

