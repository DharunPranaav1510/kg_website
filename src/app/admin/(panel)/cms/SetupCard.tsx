"use client";

import { useState } from "react";
import { Check, Copy, DatabaseZap } from "lucide-react";

/** Shown until the CMS tables exist. Walks through running the SQL, with a Copy button. */
export default function SetupCard({ sql, onCheck, checking }: { sql: string; onCheck: () => void; checking: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* the text can still be selected by hand */
    }
  }
  return (
    <div className="kg-cms-pop m-3 space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
      <div className="flex items-center gap-2">
        <DatabaseZap size={20} />
        <h2 className="font-body text-lg font-semibold">One-time setup</h2>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-base">
        <li>Press <b>Copy SQL</b>.</li>
        <li>Open your Supabase project, go to <b>SQL Editor</b>, paste it and press <b>Run</b>.</li>
        <li>Come back here and press <b>I have run it</b>.</li>
      </ol>
      <p className="text-sm">Until then the website keeps showing its current wording, and nothing is lost. The script is safe to run more than once.</p>
      <pre className="max-h-40 overflow-auto rounded-xl bg-white/80 p-3 text-xs leading-relaxed">{sql}</pre>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-white transition-transform active:scale-95">
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy SQL"}
        </button>
        <button type="button" onClick={onCheck} disabled={checking} className="min-h-11 rounded-full border border-amber-400 bg-white px-5 text-sm font-semibold disabled:opacity-50">
          {checking ? "Checking…" : "I have run it"}
        </button>
      </div>
    </div>
  );
}
