"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { mergeSiteText, type SiteText } from "@/lib/site-text";
import { adminApi } from "../../api";

export interface Revision { id: number; saved_at: string; saved_by: string | null; note: string | null }
export type SaveState = "idle" | "saving" | "saved" | "error";
type Status = "loading" | "setup" | "ready" | "error";

const AUTOSAVE_MS = 1200;
const GROUP_MS = 900; // typing within this window is one undo step
const MAX_UNDO = 100;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/**
 * The CMS document: what is live, the draft being edited, undo/redo, autosave to the server,
 * publish, discard and restore. All screens read from here so they never disagree.
 */
export function useCmsDocument() {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [setupSql, setSetupSql] = useState("");
  const [published, setPublished] = useState<SiteText | null>(null);
  const [draft, setDraftState] = useState<SiteText | null>(null);
  const [meta, setMeta] = useState<{ publishedAt: string | null; publishedBy: string | null; draftSavedAt: string | null }>({ publishedAt: null, publishedBy: null, draftSavedAt: null });
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const draftRef = useRef<SiteText | null>(null);
  const publishedRef = useRef<SiteText | null>(null);
  const serverDraft = useRef<SiteText | null>(null); // what the server holds as draft (or published when none)
  const past = useRef<SiteText[]>([]);
  const future = useRef<SiteText[]>([]);
  const lastPush = useRef(0);
  const timer = useRef<number | null>(null);
  const inflight = useRef<Promise<void> | null>(null);

  const syncFlags = () => {
    setCanUndo(past.current.length > 0);
    setCanRedo(future.current.length > 0);
  };

  const apply = useCallback((next: SiteText) => {
    draftRef.current = next;
    setDraftState(next);
  }, []);

  // ---------------------------------------------------------------- load
  const load = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const d = await adminApi("/api/admin/cms");
      if (!d.ready) {
        setSetupSql(d.setupSql ?? "");
        setStatus("setup");
        // The built-in wording is still editable in memory so the rest of the screen works.
      }
      const pub = mergeSiteText(d.published);
      const dr = d.draft ? mergeSiteText(d.draft) : pub;
      publishedRef.current = pub;
      serverDraft.current = dr;
      past.current = [];
      future.current = [];
      syncFlags();
      setPublished(pub);
      apply(dr);
      setMeta({ publishedAt: d.publishedAt ?? null, publishedBy: d.publishedBy ?? null, draftSavedAt: d.draftSavedAt ?? null });
      setRevisions(d.revisions ?? []);
      setSaveState(d.draft ? "saved" : "idle");
      if (d.ready) setStatus("ready");
    } catch (e) {
      setError((e as Error).message);
      setStatus("error");
    }
  }, [apply]);

  useEffect(() => {
    load();
  }, [load]);

  // ---------------------------------------------------------------- autosave
  const flush = useCallback(async () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    const cur = draftRef.current;
    if (!cur || same(cur, serverDraft.current)) return;
    if (inflight.current) await inflight.current;
    setSaveState("saving");
    let ok = true;
    const run = (async () => {
      try {
        if (same(cur, publishedRef.current)) await adminApi("/api/admin/cms", { method: "DELETE" });
        else await adminApi("/api/admin/cms", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cur) });
        serverDraft.current = cur;
        setMeta((m) => ({ ...m, draftSavedAt: new Date().toISOString() }));
        setSaveError("");
        setSaveState(same(cur, draftRef.current) ? "saved" : "saving");
      } catch (e) {
        ok = false;
        setSaveError((e as Error).message);
        setSaveState("error");
      }
    })();
    inflight.current = run;
    await run;
    inflight.current = null;
    // Typing carried on while saving: save the newest version too.
    if (ok && !same(draftRef.current, serverDraft.current)) schedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const schedule = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), AUTOSAVE_MS);
  }, [flush]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  // ---------------------------------------------------------------- editing
  /** Change the draft. Rapid typing is grouped into a single undo step. */
  const edit = useCallback(
    (fn: (d: SiteText) => void) => {
      const cur = draftRef.current;
      if (!cur) return;
      const next = JSON.parse(JSON.stringify(cur)) as SiteText;
      fn(next);
      if (same(next, cur)) return;
      const now = Date.now();
      if (now - lastPush.current > GROUP_MS || past.current.length === 0) {
        past.current.push(cur);
        if (past.current.length > MAX_UNDO) past.current.shift();
      }
      lastPush.current = now;
      future.current = [];
      syncFlags();
      apply(next);
      setSaveState("saving");
      schedule();
    },
    [apply, schedule]
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    const cur = draftRef.current;
    if (!prev || !cur) return;
    future.current.push(cur);
    lastPush.current = 0;
    syncFlags();
    apply(prev);
    setSaveState("saving");
    schedule();
  }, [apply, schedule]);

  const redo = useCallback(() => {
    const nxt = future.current.pop();
    const cur = draftRef.current;
    if (!nxt || !cur) return;
    past.current.push(cur);
    lastPush.current = 0;
    syncFlags();
    apply(nxt);
    setSaveState("saving");
    schedule();
  }, [apply, schedule]);

  /** Replace the whole draft (restore, reset). Undoable. */
  const replace = useCallback(
    (next: SiteText) => {
      edit((d) => Object.assign(d, JSON.parse(JSON.stringify(next))));
      lastPush.current = 0;
    },
    [edit]
  );

  // ---------------------------------------------------------------- publish, discard, restore
  const refreshRevisions = useCallback(async () => {
    try {
      const d = await adminApi("/api/admin/cms");
      setRevisions(d.revisions ?? []);
    } catch {
      /* the list is a convenience */
    }
  }, []);

  const publish = useCallback(
    async (note?: string) => {
      const cur = draftRef.current;
      if (!cur) return;
      setPublishing(true);
      try {
        if (timer.current) window.clearTimeout(timer.current);
        if (inflight.current) await inflight.current;
        const d = await adminApi("/api/admin/cms/publish", json({ data: cur, note }));
        const live = mergeSiteText(d.data);
        publishedRef.current = live;
        serverDraft.current = live;
        setPublished(live);
        apply(live);
        past.current = [];
        future.current = [];
        syncFlags();
        setMeta({ publishedAt: d.publishedAt, publishedBy: d.publishedBy, draftSavedAt: null });
        setSaveState("idle");
        void refreshRevisions();
      } finally {
        setPublishing(false);
      }
    },
    [apply, refreshRevisions]
  );

  const discard = useCallback(async () => {
    const pub = publishedRef.current;
    if (!pub) return;
    if (timer.current) window.clearTimeout(timer.current);
    if (inflight.current) await inflight.current;
    if (!same(serverDraft.current, pub)) await adminApi("/api/admin/cms", { method: "DELETE" });
    serverDraft.current = pub;
    past.current = [];
    future.current = [];
    syncFlags();
    apply(pub);
    setSaveState("idle");
  }, [apply]);

  const restore = useCallback(
    async (id: number) => {
      if (timer.current) window.clearTimeout(timer.current);
      const d = await adminApi(`/api/admin/cms/revisions/${id}`, { method: "POST" });
      const next = mergeSiteText(d.data);
      past.current.push(draftRef.current as SiteText);
      future.current = [];
      syncFlags();
      serverDraft.current = next;
      apply(next);
      setSaveState("saved");
    },
    [apply]
  );

  const readRevision = useCallback(async (id: number) => mergeSiteText((await adminApi(`/api/admin/cms/revisions/${id}`)).data), []);

  const changedFromLive = !!draft && !!published && !same(draft, published);
  const unsynced = !!draft && !same(draft, serverDraft.current);

  return {
    status, error, setupSql, published, draft, meta, revisions,
    saveState, saveError, publishing, canUndo, canRedo, changedFromLive, unsynced,
    load, edit, undo, redo, replace, flush, publish, discard, restore, readRevision,
  };
}

export type CmsDoc = ReturnType<typeof useCmsDocument>;
