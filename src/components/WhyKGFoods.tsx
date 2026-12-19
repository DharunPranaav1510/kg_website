import Image from "next/image";
import { Leaf, FlaskConical, Award, CheckCircle } from "lucide-react";
import { getBusiness, getSiteText } from "@/lib/content";
import Lines from "@/components/Lines";

const pillarIcons = [Leaf, FlaskConical, Award, CheckCircle];

export default async function WhyKGFoods() {
  const [business, siteText] = await Promise.all([getBusiness(), getSiteText()]);
  const why = siteText.why;
  return (
    <section data-cms-section="why" className="py-16 sm:py-24 bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-start">
          <div className="order-2 lg:order-1">
            <div className="relative rounded-2xl overflow-hidden aspect-[4/5]">
              <Image
                src={why.image || "/images/about/about-company.jpg"}
                data-cms-img="why.image"
                alt="KG Foods processing facility and team"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
            <p className="mt-3 text-sm text-secondary-text">
              <span className="font-semibold text-primary-text">FSSAI certified facility</span>
              {" · "}
              {business.address.city}, {business.address.state}
            </p>
          </div>

          <div className="order-1 lg:order-2">
            <span data-cms="why.label" className="section-label block mb-3">{why.label}</span>
            <h2 data-cms="why.title" className="section-title mb-5">
              <Lines text={why.title} />
            </h2>
            <p data-cms="why.subtitle" className="section-subtitle mb-10 max-w-lg">{why.subtitle}</p>
            <ul className="divide-y divide-warm-gray border-y border-warm-gray">
              {why.pillars.map((pillar, idx) => {
                const Icon = pillarIcons[idx % pillarIcons.length];
                return (
                  <li key={idx} className="flex gap-4 py-5">
                    <Icon size={20} className="text-accent mt-0.5 flex-shrink-0" strokeWidth={1.75} />
                    <div>
                      <h3 data-cms={`why.pillars.${idx}.title`} className="font-semibold text-base text-primary-text mb-1">{pillar.title}</h3>
                      <p data-cms={`why.pillars.${idx}.description`} className="text-sm text-secondary-text leading-relaxed">{pillar.description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
