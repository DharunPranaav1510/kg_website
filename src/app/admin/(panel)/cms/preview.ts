import { DEFAULT_SITE_TEXT, type SiteText } from "@/lib/site-text";

/** Every editable piece of wording as { "why.title": "...", "hero.0.headline.0": "..." } for the live preview. */
export function flattenSiteText(t: SiteText): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (v: unknown, path: string) => {
    if (typeof v === "string") out[path] = v;
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}.${i}`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(t, "");
  t.hero.forEach((h, i) => {
    const [first, ...rest] = h.headline.split("\n");
    out[`hero.${i}.headline.0`] = first;
    out[`hero.${i}.headline.1`] = rest.join(" ");
  });
  return out;
}

export const sameText = (a: SiteText, b: SiteText) => JSON.stringify(a) === JSON.stringify(b);
export { DEFAULT_SITE_TEXT };
