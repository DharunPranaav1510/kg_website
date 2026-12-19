import { NextRequest, NextResponse } from "next/server";
import { getAdmin, requireAdmin } from "@/lib/admin-auth";
import { discardDraft, isMissingTable, listRevisions, readCmsState, saveDraft } from "@/lib/cms-db";
import { CMS_SETUP_SQL } from "@/lib/cms-setup-sql";
import { dbDetail } from "@/lib/db-error";
import { mergeSiteText } from "@/lib/site-text";

const SETUP = { error: "The CMS tables are not set up yet. Run the CMS SQL in Supabase first.", setupNeeded: true };

/** Everything the CMS screen needs in one go: published copy, saved draft, recent versions. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const state = await readCmsState();
    if (!state.ready) return NextResponse.json({ ...state, revisions: [], setupSql: CMS_SETUP_SQL });
    return NextResponse.json({ ...state, revisions: await listRevisions() });
  } catch (e) {
    return NextResponse.json({ error: "Could not load the CMS", detail: dbDetail(e as Error) }, { status: 500 });
  }
}

/** Autosave: store the work in progress without publishing it. */
export async function PUT(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Nothing to save." }, { status: 400 });
  try {
    await saveDraft(mergeSiteText(body), (await getAdmin())?.email ?? "unknown");
    return NextResponse.json({ ok: true, draftSavedAt: new Date().toISOString() });
  } catch (e) {
    if (isMissingTable(e as Error)) return NextResponse.json(SETUP, { status: 409 });
    return NextResponse.json({ error: "Could not save the draft", detail: dbDetail(e as Error) }, { status: 500 });
  }
}

export async function DELETE() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    await discardDraft();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: "Could not discard the draft", detail: dbDetail(e as Error) }, { status: 500 });
  }
}
