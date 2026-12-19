"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ExternalLink, Monitor, RefreshCw, Smartphone } from "lucide-react";
import { DEFAULT_IMAGES, type SiteText } from "@/lib/site-text";
import { flattenSiteText } from "./preview";

export interface PreviewHandle {
  focus: (section: string, hero?: number) => void;
  reload: () => void;
  goTo: (path: string) => void;
}

type Device = "desktop" | "phone";
const DESKTOP_W = 1280;
const PHONE = { w: 390, h: 800 };
const PAGES = [
  { path: "/", label: "Home" },
  { path: "/shop", label: "Shop" },
  { path: "/about", label: "About" },
  { path: "/contact", label: "Contact" },
  { path: "/policies", label: "Policies" },
];

const resolved = (t: SiteText) => ({
  ...Object.fromEntries(t.hero.map((h, i) => [`hero.${i}.image`, h.image || DEFAULT_IMAGES.hero[i]])),
  "why.image": t.why.image || DEFAULT_IMAGES.why,
});

/** The real website in a frame, kept in step with the draft as it is edited. */
const Preview = forwardRef<PreviewHandle, { draft: SiteText | null; published: SiteText | null; toolbarRight: React.ReactNode }>(function Preview({ draft, published, toolbarRight }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const draftRef = useRef(draft);
  const publishedRef = useRef(published);
  draftRef.current = draft;
  publishedRef.current = published;
  const pendingFocus = useRef<{ section: string; hero?: number } | null>(null);
  const touchedImages = useRef(new Set<string>());

  const [path, setPath] = useState("/");
  const [frameSrc, setFrameSrc] = useState("/");
  const [device, setDevice] = useState<Device>("desktop");
  const [ready, setReady] = useState(false);
  const [key, setKey] = useState(0);
  const [box, setBox] = useState({ w: 800, h: 600 });

  const post = useCallback((msg: unknown) => frame.current?.contentWindow?.postMessage(msg, window.location.origin), []);

  const push = useCallback(() => {
    const d = draftRef.current;
    if (!d) return;
    const values: Record<string, string> = flattenSiteText(d);
    const now = resolved(d);
    const base = publishedRef.current ? resolved(publishedRef.current) : now;
    for (const [k, v] of Object.entries(now)) {
      if (v !== base[k as keyof typeof base]) touchedImages.current.add(k);
      if (touchedImages.current.has(k)) values[k] = v;
    }
    post({ type: "kg-cms-set", values });
    post({ type: "kg-cms-notice", notice: d.announcement });
  }, [post]);

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(push, 60);
    return () => window.clearTimeout(t);
  }, [draft, ready, push]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as { type?: string; path?: string } | null;
      if (d?.type !== "kg-cms-ready") return;
      if (d.path) setPath(d.path);
      setReady(true);
      push();
      const f = pendingFocus.current;
      if (f) window.setTimeout(() => post({ type: "kg-cms-section", section: f.section, hero: f.hero }), 250);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [push, post]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const open = useCallback((p: string) => {
    setReady(false);
    setPath(p);
    setFrameSrc(p);
    setKey((k) => k + 1);
  }, []);
  const reload = useCallback(() => open(pathRef.current), [open]);
  const pathRef = useRef(path);
  pathRef.current = path;

  useImperativeHandle(ref, () => ({
    focus: (section, hero) => {
      pendingFocus.current = { section, hero };
      post({ type: "kg-cms-section", section, hero });
      // The pictures of a banner are replaced when it changes slides: send them again.
      if (hero !== undefined) window.setTimeout(push, 120);
    },
    reload,
    goTo: (p) => {
      if (p !== pathRef.current) open(p);
    },
  }), [post, push, reload, open]);

  const scale = device === "desktop" ? Math.min(1, (box.w - 8) / DESKTOP_W) : Math.min(1, (box.h - 8) / PHONE.h, (box.w - 8) / PHONE.w);
  const frameW = device === "desktop" ? DESKTOP_W : PHONE.w;
  const frameH = device === "desktop" ? Math.max(200, Math.round((box.h - 8) / scale)) : PHONE.h;
  const src = useMemo(() => `${frameSrc}${frameSrc.includes("?") ? "&" : "?"}cmspreview=1`, [frameSrc]);

  return (
    <section className="flex h-full min-h-[70vh] min-w-0 flex-col overflow-hidden rounded-2xl border border-warm-gray bg-cream lg:min-h-0" aria-label="Website preview">
      <div className="flex flex-wrap items-center gap-2 border-b border-warm-gray bg-white px-3 py-2">
        <select
          value={PAGES.some((p) => p.path === path) ? path : ""}
          onChange={(e) => open(e.target.value)}
          className="min-h-10 rounded-lg border border-warm-gray bg-white px-2 text-sm"
          aria-label="Page to preview"
        >
          {!PAGES.some((p) => p.path === path) && <option value="">{path}</option>}
          {PAGES.map((p) => <option key={p.path} value={p.path}>{p.label}</option>)}
        </select>
        <div className="flex overflow-hidden rounded-lg border border-warm-gray" role="group" aria-label="Screen size">
          {([["desktop", Monitor, "Computer"], ["phone", Smartphone, "Phone width"]] as const).map(([d, Icon, label]) => (
            <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`flex min-h-10 items-center gap-1.5 px-3 text-sm transition-colors ${device === d ? "bg-accent text-white" : "bg-white text-secondary-text hover:bg-cream"}`}>
              <Icon size={15} /> <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={reload} aria-label="Refresh preview" className="flex min-h-10 items-center gap-1.5 rounded-lg border border-warm-gray bg-white px-3 text-sm text-secondary-text hover:bg-cream">
          <RefreshCw size={14} className={ready ? "" : "animate-spin"} /> <span className="hidden sm:inline">Refresh</span>
        </button>
        <a href={path} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-1.5 rounded-lg border border-warm-gray bg-white px-3 text-sm text-secondary-text hover:bg-cream">
          <ExternalLink size={14} /> <span className="hidden sm:inline">Open site</span>
        </a>
        <div className="ml-auto flex items-center gap-2">{toolbarRight}</div>
      </div>
      <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden p-1">
        <div
          style={{
            width: frameW,
            height: frameH,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            marginLeft: device === "desktop" ? 0 : Math.max(0, (box.w - frameW * scale) / 2),
            transition: "width 0.4s cubic-bezier(0.2,0.8,0.2,1), height 0.4s cubic-bezier(0.2,0.8,0.2,1), margin 0.4s cubic-bezier(0.2,0.8,0.2,1), transform 0.4s cubic-bezier(0.2,0.8,0.2,1)",
          }}
          className={`relative overflow-hidden bg-white ${device === "phone" ? "rounded-[2.25rem] border-[10px] border-primary-text shadow-hover" : "shadow-soft"}`}
        >
          <iframe key={key} ref={frame} name="kg-cms-preview" src={src} title="Website preview" className={`h-full w-full border-0 transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`} />
          {!ready && <div className="kg-cms-shimmer absolute inset-0" aria-hidden />}
        </div>
      </div>
    </section>
  );
});

export default Preview;
