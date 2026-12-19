import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { getBusiness, getSiteText } from "@/lib/content";

export default async function CTA() {
  const [business, siteText] = await Promise.all([getBusiness(), getSiteText()]);
  const cta = siteText.cta;
  return (
    <section data-cms-section="cta" className="py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative bg-[#111111] rounded-3xl overflow-hidden px-8 py-16 md:px-16 md:py-20 text-center">
          {/* Background pattern */}
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage: `radial-gradient(circle at 20% 50%, #8B1E1E 0%, transparent 60%),
                                radial-gradient(circle at 80% 50%, #2F6B45 0%, transparent 60%)`,
            }}
          />
          {/* Dotted texture */}
          <div
            className="absolute inset-0 opacity-[0.025]"
            style={{
              backgroundImage: `radial-gradient(circle, white 1px, transparent 1px)`,
              backgroundSize: "32px 32px",
            }}
          />

          <div className="relative z-10">
            {/* Eyebrow */}
            <div className="flex items-center justify-center gap-3 mb-6">
              <div className="w-6 h-px bg-accent" />
              <span data-cms="cta.eyebrow" className="text-[11px] font-semibold tracking-[0.2em] uppercase text-white/50">
                {cta.eyebrow}
              </span>
              <div className="w-6 h-px bg-accent" />
            </div>

            {/* Headline */}
            <h2 className="font-display text-4xl md:text-5xl lg:text-6xl text-white mb-5 leading-tight">
              <span data-cms="cta.headline">{cta.headline}</span>
              {cta.highlight && (
                <>
                  <br />
                  <span data-cms="cta.highlight" className="text-transparent bg-clip-text bg-gradient-to-r from-red-300 to-red-100">
                    {cta.highlight}
                  </span>
                </>
              )}
            </h2>

            {/* Sub */}
            <p data-cms="cta.subtext" className="text-white/60 text-lg max-w-xl mx-auto mb-10 leading-relaxed">
              {cta.subtext}
            </p>

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/shop" className="btn-primary text-base py-4 px-10">
                Shop Products
                <ArrowRight size={16} />
              </Link>
              <Link href="/contact" className="btn-outline-white text-base py-4 px-10">
                <Phone size={16} />
                Contact Us
              </Link>
            </div>

            {/* Disclaimer */}
            <p className="text-white/30 text-xs mt-8">
              Minimum order ₹{business.delivery.minOrder} · Delivery ₹{business.delivery.fee}{business.delivery.freeAbove > 0 ? ` (free above ₹${business.delivery.freeAbove})` : ""}{business.delivery.radiusKm > 0 ? ` within ${business.delivery.radiusKm} km` : ""} · Pay on delivery
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
