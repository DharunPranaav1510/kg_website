import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { getBusiness, getSiteText } from "@/lib/content";

export default async function CTA() {
  const [business, siteText] = await Promise.all([getBusiness(), getSiteText()]);
  const cta = siteText.cta;
  return (
    <section data-cms-section="cta" className="py-16 sm:py-24 bg-background">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#111111] rounded-3xl px-6 py-14 md:px-16 md:py-16 text-center">
          {cta.eyebrow && (
            <span data-cms="cta.eyebrow" className="block text-[11px] font-semibold tracking-[0.2em] uppercase text-white/50 mb-4">
              {cta.eyebrow}
            </span>
          )}
          <h2 className="font-display text-3xl md:text-4xl text-white mb-4">
            <span data-cms="cta.headline">{cta.headline}</span>
            {cta.highlight && (
              <>
                <br />
                <span data-cms="cta.highlight" className="text-white/70">{cta.highlight}</span>
              </>
            )}
          </h2>
          <p data-cms="cta.subtext" className="text-white/60 text-base md:text-lg max-w-xl mx-auto mb-8 leading-relaxed">
            {cta.subtext}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/shop" className="btn-primary">
              Shop Products
              <ArrowRight size={16} />
            </Link>
            <Link href="/contact" className="btn-outline-white">
              <Phone size={16} />
              Contact Us
            </Link>
          </div>
          <p className="text-white/40 text-xs mt-8">
            Minimum order ₹{business.delivery.minOrder} · Delivery ₹{business.delivery.fee}{business.delivery.freeAbove > 0 ? ` (free above ₹${business.delivery.freeAbove})` : ""}{business.delivery.radiusKm > 0 ? ` within ${business.delivery.radiusKm} km` : ""} · Pay on delivery
          </p>
        </div>
      </div>
    </section>
  );
}
