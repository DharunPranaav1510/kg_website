"use client";

import { History, RotateCcw } from "lucide-react";
import { SidePanel, useUi } from "../../ui";
import type { CmsDoc } from "./useCmsDocument";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default function HistoryDrawer({ open, onClose, doc }: { open: boolean; onClose: () => void; doc: CmsDoc }) {
  const { toast, confirm } = useUi();

  async function use(id: number) {
    if (doc.changedFromLive) {
      const r = await confirm({ title: "Replace your unpublished changes?", body: "Your current draft will be replaced by this older version. You can undo it right after.", confirmLabel: "Use this version" });
      if (r.choice !== "confirm") return;
    }
    try {
      await doc.restore(id);
      onClose();
      toast({ text: "Old version loaded into your draft. Publish it when you are happy.", undo: () => doc.undo() });
    } catch (e) {
      toast({ text: (e as Error).message, tone: "error" });
    }
  }

  return (
    <SidePanel open={open} onClose={onClose} title="Version history" subtitle="Every time you publish, a version is kept here.">
      {doc.revisions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center text-secondary-text">
          <History size={32} strokeWidth={1.5} />
          <p className="text-base">Nothing has been published yet. Versions appear here after your first Publish.</p>
        </div>
      ) : (
        <ol className="space-y-3">
          {doc.revisions.map((r, i) => (
            <li key={r.id} className="kg-cms-pop rounded-2xl border border-warm-gray bg-white p-4" style={{ ["--d" as string]: `${Math.min(i, 10) * 30}ms` }}>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold">{when(r.saved_at)}</p>
                  <p className="truncate text-sm text-secondary-text">{r.saved_by ?? "Unknown"}</p>
                  {r.note && <p className="mt-1 text-base">“{r.note}”</p>}
                </div>
                {i === 0 ? (
                  <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">Live now</span>
                ) : (
                  <button type="button" onClick={() => void use(r.id)} className="flex min-h-10 flex-shrink-0 items-center gap-1.5 rounded-full border border-warm-gray px-3.5 text-sm font-medium transition-colors hover:border-accent hover:text-accent">
                    <RotateCcw size={14} /> Use this
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </SidePanel>
  );
}
