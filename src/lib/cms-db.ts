import { getSupabase } from "@/lib/supabase";
import { CMS_KEY, mergeSiteText, type SiteText } from "@/lib/site-text";

/** True when an error only means "the CMS tables have not been created yet" (cms.sql not run). */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /cms_(documents|revisions|media)/.test(error.message ?? "") && /does not exist|schema cache/i.test(error.message ?? "");
}

export interface CmsState {
  ready: boolean;
  published: SiteText;
  /** The saved work in progress, or null when there is none. */
  draft: SiteText | null;
  publishedAt: string | null;
  publishedBy: string | null;
  draftSavedAt: string | null;
  draftSavedBy: string | null;
}

export interface CmsRevision { id: number; saved_at: string; saved_by: string | null; note: string | null }

const empty = (ready: boolean): CmsState => ({ ready, published: mergeSiteText(null), draft: null, publishedAt: null, publishedBy: null, draftSavedAt: null, draftSavedBy: null });

/** What customers see. Falls back to the built-in wording if nothing is published or the tables are missing. */
export async function readPublishedSiteText(): Promise<SiteText> {
  const supabase = getSupabase();
  if (!supabase) return mergeSiteText(null);
  const { data, error } = await supabase.from("cms_documents").select("published").eq("key", CMS_KEY).maybeSingle();
  if (error) {
    if (!isMissingTable(error)) console.error("CMS read error:", error);
    return mergeSiteText(null);
  }
  return mergeSiteText(data?.published);
}

export async function readCmsState(): Promise<CmsState> {
  const supabase = getSupabase();
  if (!supabase) return empty(false);
  const { data, error } = await supabase.from("cms_documents").select("*").eq("key", CMS_KEY).maybeSingle();
  if (error) {
    if (!isMissingTable(error)) throw error;
    return empty(false);
  }
  return {
    ready: true,
    published: mergeSiteText(data?.published),
    draft: data?.draft ? mergeSiteText(data.draft) : null,
    publishedAt: data?.published_at ?? null,
    publishedBy: data?.published_by ?? null,
    draftSavedAt: data?.draft_saved_at ?? null,
    draftSavedBy: data?.draft_saved_by ?? null,
  };
}

export async function listRevisions(limit = 30): Promise<CmsRevision[]> {
  const { data, error } = await getSupabase()!.from("cms_revisions").select("id, saved_at, saved_by, note").eq("key", CMS_KEY).order("saved_at", { ascending: false }).order("id", { ascending: false }).limit(limit);
  if (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
  return (data ?? []) as CmsRevision[];
}

export async function readRevision(id: number): Promise<SiteText | null> {
  const { data, error } = await getSupabase()!.from("cms_revisions").select("data").eq("key", CMS_KEY).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? mergeSiteText(data.data) : null;
}

export async function saveDraft(value: SiteText, by: string) {
  const { error } = await getSupabase()!.from("cms_documents").upsert({ key: CMS_KEY, draft: value, draft_saved_at: new Date().toISOString(), draft_saved_by: by });
  if (error) throw error;
}

export async function discardDraft() {
  const { error } = await getSupabase()!.from("cms_documents").update({ draft: null, draft_saved_at: null, draft_saved_by: null }).eq("key", CMS_KEY);
  if (error) throw error;
}

export async function publish(value: SiteText, by: string, note?: string) {
  const supabase = getSupabase()!;
  const now = new Date().toISOString();
  const { error } = await supabase.from("cms_documents").upsert({ key: CMS_KEY, published: value, published_at: now, published_by: by, draft: null, draft_saved_at: null, draft_saved_by: null });
  if (error) throw error;
  const rev = await supabase.from("cms_revisions").insert({ key: CMS_KEY, data: value, saved_by: by, note: note ?? null });
  if (rev.error) console.error("CMS revision write failed:", rev.error.message);
}
