import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { getBusiness } from "@/lib/content";

export default async function CTA() {
  const business = await getBusiness();
  return (
    <section className="py-16 sm:py-24 bg-background">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#111111] rounded-3xl px-6 py-14 md:px-16 md:py-16 text-center">
          <h2 className="font-display text-3xl md:text-4xl text-white mb-4">Ready to taste the difference?</h2>
          <p className="text-white/60 text-base md:text-lg max-w-xl mx-auto mb-8 leading-relaxed">
            Order before noon for same-day delivery in Hosur. Our team calls you
            to confirm every order, and you pay on delivery.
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
