"use client";

import { useState } from "react";
import { ImagePlus, RotateCcw } from "lucide-react";
import { DEFAULT_IMAGES, DEFAULT_SITE_TEXT, type SiteText } from "@/lib/site-text";
import type { CmsDoc } from "./useCmsDocument";

export type OpenPicker = (current: string, done: (url: string) => void) => void;
export interface EditorProps {
  doc: CmsDoc;
  draft: SiteText;
  openPicker: OpenPicker;
  /** Ask the preview to scroll to a part of the page (and show banner N). */
  focus: (section: string, hero?: number) => void;
}

const inputCls = "min-h-12 w-full rounded-xl border border-warm-gray bg-white px-3.5 py-3 text-base outline-none transition-[border-color,box-shadow] focus:border-accent focus:shadow-glow";

// ------------------------------------------------------------------ building blocks
function Counter({ n, max }: { n: number; max: number }) {
  return <span className={`tabular-nums ${n >= max ? "text-red-600" : n > max * 0.9 ? "text-amber-700" : "text-secondary-text"}`}>{n} / {max}</span>;
}

export function Text({ label, value, onChange, max, hint, optional, multiline, rows = 3, placeholder }: { label: string; value: string; onChange: (v: string) => void; max: number; hint?: string; optional?: boolean; multiline?: boolean; rows?: number; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-medium text-primary-text">
        <span>{label}{optional && <span className="font-normal text-secondary-text"> (optional)</span>}</span>
        <span className="text-xs font-normal"><Counter n={value.length} max={max} /></span>
      </span>
      {multiline ? (
        <textarea className={`${inputCls} resize-y`} rows={rows} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={inputCls} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <span className="mt-1.5 block text-sm text-secondary-text">{hint}</span>}
    </label>
  );
}

/** A heading made of up to two lines, kept as "line one\nline two". */
export function TwoLines({ label, value, onChange, hint, max = 80 }: { label: string; value: string; onChange: (v: string) => void; hint?: string; max?: number }) {
  const [a, ...rest] = value.split("\n");
  const b = rest.join(" ");
  const join = (x: string, y: string) => (y ? `${x}\n${y}` : x);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <input className={inputCls} aria-label={`${label}, first line`} value={a} maxLength={max} onChange={(e) => onChange(join(e.target.value, b))} placeholder="First line" />
      <input className={inputCls} aria-label={`${label}, second line`} value={b} maxLength={max} onChange={(e) => onChange(join(a, e.target.value))} placeholder="Second line (optional)" />
      {hint && <p className="text-sm text-secondary-text">{hint}</p>}
    </fieldset>
  );
}

export function Group({ title, children, delay = 0 }: { title: string; children: React.ReactNode; delay?: number }) {
  return (
    <fieldset className="kg-cms-pop space-y-3 rounded-2xl border border-warm-gray bg-white p-3.5" style={{ ["--d" as string]: `${delay}ms` }}>
      <legend className="px-1.5 text-sm font-semibold text-secondary-text">{title}</legend>
      {children}
    </fieldset>
  );
}

export function ImageField({ label, value, fallback, onChange, openPicker, hint }: { label: string; value: string; fallback: string; onChange: (url: string) => void; openPicker: OpenPicker; hint?: string }) {
  const shown = value || fallback;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="flex items-stretch gap-3">
        <div className="relative aspect-[16/10] w-36 flex-shrink-0 overflow-hidden rounded-xl border border-warm-gray bg-cream sm:w-44">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={shown} src={shown} alt="" className="kg-cms-fade h-full w-full object-cover" />
          {!value && <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">Original</span>}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <button type="button" onClick={() => openPicker(value, onChange)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-warm-gray bg-white px-3 text-sm font-medium transition-colors hover:border-accent hover:text-accent">
            <ImagePlus size={16} /> {value ? "Change picture" : "Choose a picture"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-sm text-secondary-text underline-offset-4 hover:underline">
              <RotateCcw size={14} /> Go back to the original
            </button>
          )}
        </div>
      </div>
      {hint && <p className="mt-1.5 text-sm text-secondary-text">{hint}</p>}
    </div>
  );
}

function Reset({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 items-center gap-2 text-sm font-medium text-secondary-text underline-offset-4 hover:text-accent hover:underline">
      <RotateCcw size={14} /> Put back the original wording for this section
    </button>
  );
}

const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

// ------------------------------------------------------------------ sections
const SLIDES = ["Chicken", "Mutton", "Eggs", "Ready-to-Cook"];

export function HeroEditor({ doc, draft, openPicker, focus }: EditorProps) {
  const [i, setI] = useState(0);
  const slide = draft.hero[i];
  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Banner">
        {SLIDES.map((name, n) => (
          <button key={name} type="button" role="tab" aria-selected={i === n} onClick={() => { setI(n); focus("hero", n); }} className={`min-h-11 flex-shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${i === n ? "border-accent bg-accent text-white" : "border-warm-gray bg-white text-secondary-text hover:border-accent"}`}>
            {name}
          </button>
        ))}
      </div>
      <div key={i} className="kg-cms-pop space-y-4">
        <ImageField label="Banner picture" value={slide.image} fallback={DEFAULT_IMAGES.hero[i]} openPicker={openPicker} onChange={(url) => doc.edit((d) => (d.hero[i].image = url))} hint="A wide picture with the food on the right works best." />
        <TwoLines label="Heading" value={slide.headline} onChange={(v) => doc.edit((d) => (d.hero[i].headline = v))} hint="The second line is shown in colour." />
        <Text label="Short text under the heading" multiline rows={3} max={240} value={slide.subtext} onChange={(v) => doc.edit((d) => (d.hero[i].subtext = v))} />
      </div>
      <p className="text-sm text-secondary-text">The home banner shows while the shop is open. When the shop is closed, customers see the closed view instead.</p>
      <Reset onClick={() => doc.edit((d) => (d.hero = copy(DEFAULT_SITE_TEXT.hero)))} />
    </div>
  );
}

export function WhyEditor({ doc, draft, openPicker }: EditorProps) {
  const w = draft.why;
  return (
    <div className="space-y-4">
      <ImageField label="Photo" value={w.image} fallback={DEFAULT_IMAGES.why} openPicker={openPicker} onChange={(url) => doc.edit((d) => (d.why.image = url))} />
      <Text label="Small label" max={60} value={w.label} onChange={(v) => doc.edit((d) => (d.why.label = v))} />
      <TwoLines label="Heading" value={w.title} onChange={(v) => doc.edit((d) => (d.why.title = v))} />
      <Text label="Intro" multiline max={400} value={w.subtitle} onChange={(v) => doc.edit((d) => (d.why.subtitle = v))} />
      {w.pillars.map((p, n) => (
        <Group key={n} title={`Reason ${n + 1}`} delay={n * 30}>
          <Text label="Title" max={60} value={p.title} onChange={(v) => doc.edit((d) => (d.why.pillars[n].title = v))} />
          <Text label="Text" multiline max={300} value={p.description} onChange={(v) => doc.edit((d) => (d.why.pillars[n].description = v))} />
        </Group>
      ))}
      <Reset onClick={() => doc.edit((d) => (d.why = copy(DEFAULT_SITE_TEXT.why)))} />
    </div>
  );
}

export function ProcessEditor({ doc, draft }: EditorProps) {
  const p = draft.process;
  return (
    <div className="space-y-4">
      <Text label="Small label" max={60} value={p.label} onChange={(v) => doc.edit((d) => (d.process.label = v))} />
      <TwoLines label="Heading" value={p.title} onChange={(v) => doc.edit((d) => (d.process.title = v))} />
      <Text label="Intro" multiline max={400} value={p.subtitle} onChange={(v) => doc.edit((d) => (d.process.subtitle = v))} />
      {p.steps.map((s, n) => (
        <Group key={n} title={`Step ${n + 1}`} delay={n * 30}>
          <Text label="Title" max={40} value={s.title} onChange={(v) => doc.edit((d) => (d.process.steps[n].title = v))} />
          <Text label="Text" multiline max={300} value={s.description} onChange={(v) => doc.edit((d) => (d.process.steps[n].description = v))} />
        </Group>
      ))}
      <Text label="Line at the bottom" max={200} value={p.footer} onChange={(v) => doc.edit((d) => (d.process.footer = v))} />
      <Reset onClick={() => doc.edit((d) => (d.process = copy(DEFAULT_SITE_TEXT.process)))} />
    </div>
  );
}

export function CtaEditor({ doc, draft }: EditorProps) {
  const c = draft.cta;
  return (
    <div className="space-y-4">
      <Text label="Small label" max={80} value={c.eyebrow} onChange={(v) => doc.edit((d) => (d.cta.eyebrow = v))} />
      <Text label="Heading" max={80} value={c.headline} onChange={(v) => doc.edit((d) => (d.cta.headline = v))} />
      <Text label="Coloured second line" optional max={40} value={c.highlight} onChange={(v) => doc.edit((d) => (d.cta.highlight = v))} />
      <Text label="Text" multiline max={300} value={c.subtext} onChange={(v) => doc.edit((d) => (d.cta.subtext = v))} />
      <p className="text-sm text-secondary-text">The delivery fee line under the buttons follows your delivery settings.</p>
      <Reset onClick={() => doc.edit((d) => (d.cta = copy(DEFAULT_SITE_TEXT.cta)))} />
    </div>
  );
}

export function NoticeEditor({ doc, draft }: EditorProps) {
  const a = draft.announcement ?? { enabled: false, text: "", link: "" };
  const set = (patch: Partial<typeof a>) => doc.edit((d) => (d.announcement = { ...a, ...patch }));
  return (
    <div className="space-y-4">
      <p className="text-sm text-secondary-text">A one-line message above every page, for festival timings or a special offer. Customers can close it.</p>
      <button type="button" role="switch" aria-checked={a.enabled} onClick={() => set({ enabled: !a.enabled })} className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-warm-gray bg-white px-3.5 text-left">
        <span className="flex-1 text-base font-medium">Show the notice bar</span>
        <span className={`relative h-7 w-12 flex-shrink-0 rounded-full transition-colors duration-200 ${a.enabled ? "bg-success" : "bg-gray-300"}`}>
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all duration-200 ${a.enabled ? "left-[22px]" : "left-0.5"}`} />
        </span>
      </button>
      <div className={`space-y-4 transition-opacity ${a.enabled ? "" : "pointer-events-none opacity-50"}`}>
        <Text label="Message" max={160} value={a.text} onChange={(v) => set({ text: v })} placeholder="Closed on Sunday for Diwali. Back Monday 6:30 AM." />
        <Text label="Link" optional max={300} value={a.link} onChange={(v) => set({ link: v })} placeholder="/delivery" hint="Starts with / or https://" />
      </div>
      {draft.announcement && (
        <button type="button" onClick={() => doc.edit((d) => (d.announcement = null))} className="flex min-h-11 items-center gap-2 text-sm font-medium text-secondary-text underline-offset-4 hover:text-accent hover:underline">
          <RotateCcw size={14} /> Stop managing the notice here (use the older setting)
        </button>
      )}
    </div>
  );
}

export function SeoEditor({ doc, draft }: EditorProps) {
  const s = draft.seo;
  const url = "kgfoods.co.in";
  return (
    <div className="space-y-4">
      <p className="text-sm text-secondary-text">What Google and link previews show for the home page. You will not see this on the page itself.</p>
      <Text label="Title" max={70} value={s.title} onChange={(v) => doc.edit((d) => (d.seo.title = v))} />
      <Text label="Description" multiline rows={3} optional max={200} value={s.description} onChange={(v) => doc.edit((d) => (d.seo.description = v))} hint="Leave empty to use the standard description." />
      <div className="rounded-2xl border border-warm-gray bg-white p-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-secondary-text">How it may look on Google</p>
        <p className="truncate text-sm text-secondary-text">{url}</p>
        <p className="truncate text-xl text-[#1a0dab]">{s.title || "KG Foods"}</p>
        <p className="line-clamp-2 text-sm text-secondary-text">{s.description || "The standard description of the shop is used."}</p>
      </div>
    </div>
  );
}
