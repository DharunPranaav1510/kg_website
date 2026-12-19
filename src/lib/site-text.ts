// Editable wording for the home page sections (set from Admin -> CMS).
// Pure helpers only (no database): the saved copy lives in settings.key = "site_text".

export interface SiteText {
  hero: { headline: string; subtext: string }[];
  why: { label: string; title: string; subtitle: string; pillars: { title: string; description: string }[] };
  process: { label: string; title: string; subtitle: string; steps: { title: string; description: string }[]; footer: string };
  cta: { eyebrow: string; headline: string; highlight: string; subtext: string };
}

/** The wording the site shipped with. Anything not edited in the CMS falls back to this. */
export const DEFAULT_SITE_TEXT: SiteText = {
  hero: [
    { headline: "Farm-Fresh\nChicken", subtext: "Antibiotic-free, farm-raised chicken — cleaned, cut, and delivered to your door within 24 hours." },
    { headline: "Premium\nMutton Cuts", subtext: "Tender, grain-fed mutton — hand-selected by our butchers for flavour, texture, and freshness." },
    { headline: "Free-Range\nFarm Eggs", subtext: "Rich, golden-yolk eggs from free-range hens — naturally raised and delivered fresh every morning." },
    { headline: "Ready-to-Cook\nMeals", subtext: "Marinated, seasoned, and oven-ready — restaurant-quality meals on your table in under 30 minutes." },
  ],
  why: {
    label: "Why Choose Us",
    title: "The KG Foods\nDifference",
    subtitle:
      "We started KG Foods because we believed every family deserved access to clean, fresh, honestly-processed meat — not the mystery packages from the cold shelf.",
    pillars: [
      { title: "Farm Fresh Products", description: "We work directly with trusted farms, cutting out middlemen to bring you the freshest produce possible — sourced and delivered within 24 hours." },
      { title: "Strict Hygiene", description: "Our processing facility follows strict hygiene protocols at every step. Clean hands, clean blades, clean packaging — always." },
      { title: "Expert Processing", description: "Our trained butchers bring years of expertise to every cut. Precise, consistent, and crafted for the way you cook." },
      { title: "Trusted Quality", description: "Every batch is quality-checked before dispatch. If it doesn't meet our standards, it doesn't reach your table. Simple as that." },
    ],
  },
  process: {
    label: "From Source to Plate",
    title: "Our Promise,\nStep by Step",
    subtitle: "Transparency isn't a buzzword for us. Here's exactly how your order goes from a living farm to your kitchen — nothing hidden.",
    steps: [
      { title: "Farm", description: "We partner with small, responsible farms that raise their birds and animals on natural feed — no hormones, no shortcuts." },
      { title: "Selection", description: "Every bird is carefully inspected for health and quality before it enters our processing chain. Anything below standard is rejected." },
      { title: "Processing", description: "Expert butchers work in chilled, hygienic facilities. Each cut is made with precision to ensure consistency and minimal waste." },
      { title: "Packaging", description: "Products are vacuum-sealed and packed in food-grade, tamper-evident packaging immediately after processing to lock in freshness." },
      { title: "Delivery", description: "Cold-chain logistics ensure your order arrives at the right temperature, every single time — from our facility to your door." },
    ],
    footer: "Every order is handled by people who care — not an automated line.",
  },
  cta: {
    eyebrow: "Join 5,000+ happy customers",
    headline: "Ready To Experience",
    highlight: "Freshness?",
    subtext: "Order before noon for same-day delivery in Hosur. Our team calls you to confirm every order, and you pay on delivery.",
  },
};

const s = (v: unknown, fallback: string, max: number) => (typeof v === "string" ? v.slice(0, max) : fallback);

/** Lay saved wording over the defaults. Missing or wrong-typed values fall back, so a bad save can never blank a section. */
export function mergeSiteText(saved: unknown): SiteText {
  const d = DEFAULT_SITE_TEXT;
  const o = (saved && typeof saved === "object" ? saved : {}) as Partial<Record<keyof SiteText, unknown>>;
  const arr = <T>(v: unknown, base: T[], pick: (item: Record<string, unknown>, def: T) => T): T[] => {
    const list = Array.isArray(v) ? v : [];
    return base.map((def, i) => pick((list[i] && typeof list[i] === "object" ? list[i] : {}) as Record<string, unknown>, def));
  };
  const hero = (o.hero ?? undefined) as unknown;
  const why = (o.why && typeof o.why === "object" ? o.why : {}) as Record<string, unknown>;
  const process = (o.process && typeof o.process === "object" ? o.process : {}) as Record<string, unknown>;
  const cta = (o.cta && typeof o.cta === "object" ? o.cta : {}) as Record<string, unknown>;
  return {
    hero: arr(hero, d.hero, (x, def) => ({ headline: s(x.headline, def.headline, 80), subtext: s(x.subtext, def.subtext, 240) })),
    why: {
      label: s(why.label, d.why.label, 60),
      title: s(why.title, d.why.title, 80),
      subtitle: s(why.subtitle, d.why.subtitle, 400),
      pillars: arr(why.pillars, d.why.pillars, (x, def) => ({ title: s(x.title, def.title, 60), description: s(x.description, def.description, 300) })),
    },
    process: {
      label: s(process.label, d.process.label, 60),
      title: s(process.title, d.process.title, 80),
      subtitle: s(process.subtitle, d.process.subtitle, 400),
      steps: arr(process.steps, d.process.steps, (x, def) => ({ title: s(x.title, def.title, 40), description: s(x.description, def.description, 300) })),
      footer: s(process.footer, d.process.footer, 200),
    },
    cta: {
      eyebrow: s(cta.eyebrow, d.cta.eyebrow, 80),
      headline: s(cta.headline, d.cta.headline, 80),
      highlight: s(cta.highlight, d.cta.highlight, 40),
      subtext: s(cta.subtext, d.cta.subtext, 300),
    },
  };
}

/** Clean what an admin typed. Empty boxes are refused (they would show a blank on the shop). */
export function validateSiteText(input: unknown): { ok: true; value: SiteText } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Nothing to save." };
  const merged = mergeSiteText(input);
  const blank = (label: string, v: string) => (v.trim() === "" ? label : null);
  const checks: (string | null)[] = [
    ...merged.hero.flatMap((h, i) => [blank(`Banner ${i + 1} heading`, h.headline), blank(`Banner ${i + 1} text`, h.subtext)]),
    blank("Why us heading", merged.why.title),
    ...merged.why.pillars.flatMap((p, i) => [blank(`Why us point ${i + 1} title`, p.title), blank(`Why us point ${i + 1} text`, p.description)]),
    blank("Our process heading", merged.process.title),
    ...merged.process.steps.flatMap((p, i) => [blank(`Step ${i + 1} title`, p.title), blank(`Step ${i + 1} text`, p.description)]),
    blank("Call-to-action heading", merged.cta.headline),
    blank("Call-to-action text", merged.cta.subtext),
  ];
  const first = checks.find(Boolean);
  if (first) return { ok: false, error: `${first} cannot be empty.` };
  const trim = JSON.parse(JSON.stringify(merged), (_k, v) => (typeof v === "string" ? v.trim() : v));
  return { ok: true, value: trim as SiteText };
}
