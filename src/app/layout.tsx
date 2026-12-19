import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { business } from "@/data/business";
import { createPageMetadata } from "@/lib/seo";
import { fraunces, dmSans } from "@/lib/fonts";
import { getProducts } from "@/lib/products-db";
import { getBusiness, getSiteText } from "@/lib/content";
import { getShopStatus } from "@/lib/settings";
import Providers from "@/components/Providers";
import AutoView from "@/components/mobile/AutoView";
import CmsPreviewBridge from "@/components/CmsPreviewBridge";
import BackToTop from "@/components/BackToTop";
import LocalBusinessJsonLd from "@/components/LocalBusinessJsonLd";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSiteText();
  return {
    metadataBase: new URL(business.website),
    ...createPageMetadata({
      title: seo.title || "KG Foods — Fresh. Hygienic. Trusted.",
      description: seo.description || business.seo.description,
      path: "/",
      ogImage: "/images/hero/hero-main.jpg",
    }),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [products, shop, liveBusiness] = await Promise.all([getProducts(), getShopStatus(), getBusiness()]);

  return (
    <html lang="en" className={`${fraunces.variable} ${dmSans.variable}`}>
      <head>
        <link rel="icon" href="/images/logo/kg-logo.png" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="KG Foods" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#FAF8F5" />
        <LocalBusinessJsonLd />
      </head>
      <body className="font-body antialiased bg-background text-primary-text">
        <Providers products={products} shop={shop} business={liveBusiness}>{children}</Providers>
        <BackToTop />
        <AutoView />
        <CmsPreviewBridge />
        <Analytics />
      </body>
    </html>
  );
}