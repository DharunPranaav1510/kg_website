import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SITE_TEXT, mergeSiteText, validateSiteText } from "../src/lib/site-text";

test("nothing saved gives the original wording", () => {
  assert.deepEqual(mergeSiteText(null), DEFAULT_SITE_TEXT);
  assert.deepEqual(mergeSiteText("junk"), DEFAULT_SITE_TEXT);
});

test("saved wording is laid over the defaults, and bad values fall back", () => {
  const t = mergeSiteText({ cta: { headline: "Hello", highlight: 5 }, why: { pillars: [{ title: "One" }] } });
  assert.equal(t.cta.headline, "Hello");
  assert.equal(t.cta.highlight, DEFAULT_SITE_TEXT.cta.highlight);
  assert.equal(t.why.pillars[0].title, "One");
  assert.equal(t.why.pillars[0].description, DEFAULT_SITE_TEXT.why.pillars[0].description);
  assert.equal(t.why.pillars.length, DEFAULT_SITE_TEXT.why.pillars.length);
});

test("validation refuses an empty heading and trims the rest", () => {
  const bad = structuredClone(DEFAULT_SITE_TEXT);
  bad.cta.headline = "   ";
  assert.equal(validateSiteText(bad).ok, false);
  const ok = structuredClone(DEFAULT_SITE_TEXT);
  ok.cta.headline = "  Fresh today  ";
  const r = validateSiteText(ok);
  assert.ok(r.ok && r.value.cta.headline === "Fresh today");
});

test("pictures must come from this site or our storage; notice links must be safe", () => {
  const t = mergeSiteText({ hero: [{ image: "https://evil.example/x.jpg" }, { image: "/images/hero/hero-eggs.jpg" }] });
  assert.equal(t.hero[0].image, "");
  assert.equal(t.hero[1].image, "/images/hero/hero-eggs.jpg");
  const bad = structuredClone(DEFAULT_SITE_TEXT);
  bad.announcement = { enabled: true, text: "Hi", link: "javascript:alert(1)" };
  assert.equal(validateSiteText(bad).ok, false);
  const good = structuredClone(DEFAULT_SITE_TEXT);
  good.announcement = { enabled: true, text: "Closed Sunday", link: "/delivery" };
  assert.equal(validateSiteText(good).ok, true);
  const empty = structuredClone(DEFAULT_SITE_TEXT);
  empty.announcement = { enabled: true, text: "  ", link: "" };
  assert.equal(validateSiteText(empty).ok, false);
});

test("the setup SQL shown in the CMS matches supabase/cms.sql", async () => {
  const { readFileSync } = await import("node:fs");
  const { CMS_SETUP_SQL } = await import("../src/lib/cms-setup-sql");
  assert.equal(CMS_SETUP_SQL, readFileSync(new URL("../supabase/cms.sql", import.meta.url), "utf8"));
});
