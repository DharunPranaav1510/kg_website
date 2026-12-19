"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Search, Trash2, UploadCloud, X } from "lucide-react";
import { adminApi } from "../../api";
import { useUi } from "../../ui";

export interface MediaItem { id: string; url: string; name: string; alt: string; size_bytes: number; created_at: string }

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * The picture library. Opened to pick a picture for a section (onPick given) or just to manage pictures.
 * Uploading, renaming the description (alt text) and deleting all happen here.
 */
export default function MediaLibrary({ onClose, onPick, current }: { onClose: () => void; onPick?: (url: string) => void; current?: string }) {
  const { toast, confirm } = useUi();
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [setup, setSetup] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(0);
  const [over, setOver] = useState(false);
  const [selected, setSelected] = useState<string | null>(current ?? null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const d = await adminApi("/api/admin/cms/media");
      setItems(d.media ?? []);
      setSetup(!!d.setupNeeded);
    } catch (e) {
      setItems([]);
      toast({ text: (e as Error).message, tone: "error" });
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!list.length) return toast({ text: "Choose JPG, PNG or WebP pictures.", tone: "error" });
    setBusy((n) => n + list.length);
    for (const file of list) {
      try {
        const form = new FormData();
        form.append("file", file);
        const d = await adminApi("/api/admin/cms/media", { method: "POST", body: form });
        setItems((cur) => [d.media, ...(cur ?? [])]);
        setSelected(d.media.url);
      } catch (e) {
        toast({ text: `${file.name}: ${(e as Error).message}`, tone: "error" });
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }

  async function saveAlt(m: MediaItem, alt: string) {
    if (alt === m.alt) return;
    try {
      const d = await adminApi(`/api/admin/cms/media/${m.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ alt }) });
      setItems((cur) => cur?.map((x) => (x.id === m.id ? d.media : x)) ?? null);
    } catch (e) {
      toast({ text: (e as Error).message, tone: "error" });
    }
  }

  async function remove(m: MediaItem) {
    const r = await confirm({ title: "Delete this picture?", body: "It will be removed from the library for good.", confirmLabel: "Delete picture", danger: true });
    if (r.choice !== "confirm") return;
    try {
      await adminApi(`/api/admin/cms/media/${m.id}`, { method: "DELETE" });
      setItems((cur) => cur?.filter((x) => x.id !== m.id) ?? null);
      if (selected === m.url) setSelected(null);
    } catch (e) {
      toast({ text: (e as Error).message, tone: "error" });
    }
  }

  const shown = (items ?? []).filter((m) => !q.trim() || `${m.name} ${m.alt}`.toLowerCase().includes(q.trim().toLowerCase()));
  const sel = items?.find((m) => m.url === selected) ?? null;

  return (
    <div className="kg-cms-fade fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Picture library" className="kg-cms-pop flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-background shadow-hover sm:h-[80vh] sm:rounded-3xl">
        <header className="flex flex-wrap items-center gap-3 border-b border-warm-gray bg-white px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl">{onPick ? "Choose a picture" : "Picture library"}</h2>
            <p className="text-sm text-secondary-text">JPG, PNG or WebP, up to 4 MB each. Wide pictures work best for banners.</p>
          </div>
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-secondary-text" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search pictures" className="min-h-11 w-40 rounded-full border border-warm-gray bg-white pl-9 pr-3 text-sm outline-none focus:border-accent sm:w-52" />
          </div>
          <button type="button" onClick={() => input.current?.click()} className="flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-white transition-transform hover:bg-accent-light active:scale-95">
            <UploadCloud size={16} /> Upload
          </button>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = ""; }} />
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full border border-warm-gray bg-white text-secondary-text hover:bg-cream">
            <X size={18} />
          </button>
        </header>

        <div
          className={`relative min-h-0 flex-1 overflow-y-auto p-4 transition-colors sm:p-5 ${over ? "bg-accent/5" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) void upload(e.dataTransfer.files); }}
        >
          {over && <div className="pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-white/80 text-lg font-semibold text-accent">Drop pictures to upload</div>}
          {setup && <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-base text-amber-900">The CMS database tables are not set up yet, so pictures cannot be saved. Run the CMS SQL first (shown on the CMS screen).</p>}
          {items === null ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => <div key={i} className="kg-cms-shimmer aspect-[4/3] rounded-2xl" />)}
            </div>
          ) : shown.length === 0 && busy === 0 ? (
            <button type="button" onClick={() => input.current?.click()} className="flex h-full min-h-[16rem] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-warm-gray text-secondary-text transition-colors hover:border-accent hover:text-accent">
              <ImagePlus size={32} strokeWidth={1.5} />
              <span className="text-base font-medium">{q ? "No picture matches your search" : "No pictures yet. Click to upload, or drop files here."}</span>
            </button>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: busy }).map((_, i) => (
                <li key={`u${i}`} className="kg-cms-shimmer flex aspect-[4/3] items-center justify-center rounded-2xl text-sm text-secondary-text">Uploading…</li>
              ))}
              {shown.map((m, i) => {
                const on = selected === m.url;
                return (
                  <li key={m.id} className="kg-cms-pop" style={{ ["--d" as string]: `${Math.min(i, 12) * 25}ms` }}>
                    <button type="button" aria-pressed={on} onClick={() => setSelected(m.url)} onDoubleClick={() => onPick?.(m.url)} className={`group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 bg-cream transition-all ${on ? "border-accent shadow-card" : "border-transparent hover:border-warm-gray"}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.url} alt={m.alt || m.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      {on && <span className="kg-cms-check absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white shadow"><Check size={16} /></span>}
                    </button>
                    <p className="mt-1 truncate text-sm text-secondary-text">{m.name}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-3 border-t border-warm-gray bg-white px-4 py-3 sm:px-5">
          {sel ? (
            <>
              <label className="flex min-w-[12rem] flex-1 items-center gap-2 text-sm">
                <span className="flex-shrink-0 font-medium">Description</span>
                <input key={sel.id} defaultValue={sel.alt} maxLength={160} placeholder="What is in the picture? (helps blind visitors and Google)" onBlur={(e) => void saveAlt(sel, e.target.value)} className="min-h-11 w-full rounded-xl border border-warm-gray px-3 text-base outline-none focus:border-accent" />
              </label>
              <span className="text-sm text-secondary-text">{kb(sel.size_bytes)}</span>
              <button type="button" onClick={() => void remove(sel)} className="flex min-h-11 items-center gap-1.5 rounded-full border border-red-200 px-4 text-sm font-medium text-red-700 hover:bg-red-50">
                <Trash2 size={15} /> Delete
              </button>
            </>
          ) : (
            <p className="flex-1 text-sm text-secondary-text">Click a picture to select it.</p>
          )}
          {onPick && (
            <button type="button" disabled={!sel} onClick={() => sel && onPick(sel.url)} className="min-h-11 rounded-full bg-accent px-6 text-base font-semibold text-white transition-transform active:scale-95 disabled:opacity-40">
              Use this picture
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
