import { expect, test } from "@playwright/test";

test.describe("customer site smoke", () => {
  test("home loads with brand and shop CTA", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /KG Foods home/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Skip to content/i })).toBeAttached();
    await expect(page.locator("text=KG Foods").first()).toBeVisible();
  });

  test("shop page is reachable", async ({ page }) => {
    await page.goto("/shop");
    await expect(page).toHaveURL(/\/shop/);
    await expect(page.getByRole("heading", { name: /Fresh Products/i })).toBeVisible();
    await expect(page.getByPlaceholder(/Search products/i)).toBeVisible();
  });

  test("contact page shows the form", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByRole("heading", { name: /Get In Touch/i })).toBeVisible();
    // Cart drawer also mounts a checkout <form>; target the contact fields.
    await expect(page.getByLabel(/^Name$/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Send Message/i })).toBeVisible();
  });

  test("unknown routes return a branded 404", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist-kg");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /Page Not Found/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Browse Products/i })).toBeVisible();
  });

  test("robots and sitemap are published", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    const robotsBody = await robots.text();
    expect(robotsBody).toContain("Sitemap:");
    expect(robotsBody).toMatch(/Disallow:\s*\/admin/i);

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    const xml = await sitemap.text();
    expect(xml).toContain("/shop");
    expect(xml).toContain("/policies");
    expect(xml).toContain("/track");
    expect(xml).not.toContain("/blog");
  });

  test("security headers are present", async ({ request }) => {
    const res = await request.get("/");
    expect(res.ok()).toBeTruthy();
    const csp = res.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    expect(res.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });

  test("checkout API never reports success for an invalid cart", async ({ request, baseURL }) => {
    const res = await request.post("/api/order", {
      data: {
        website: "",
        startedAt: Date.now() - 10_000,
        name: "Test Customer",
        phone: "9876543210",
        consent: true,
        slot: "Deliver now",
        address: {
          house: "12",
          street: "Test Street",
          area: "Hosur",
          pincode: "635109",
        },
        items: [{ id: "missing-product-id", weightKg: 1 }],
      },
      headers: baseURL ? { Origin: baseURL } : undefined,
    });
    // Must not claim a placed order for garbage input / missing DB.
    expect(res.status()).not.toBe(200);
    const body = await res.json().catch(() => ({}));
    expect(body.success).not.toBe(true);
  });
});
