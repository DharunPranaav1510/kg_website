import Image from "next/image";
import { Leaf, FlaskConical, Award, CheckCircle } from "lucide-react";
import { getBusiness } from "@/lib/content";

const pillars = [
  {
    icon: Leaf,
    title: "Farm Fresh Products",
    description:
      "We work directly with trusted farms, cutting out middlemen to bring you the freshest produce possible — sourced and delivered within 24 hours.",
  },
  {
    icon: FlaskConical,
    title: "Strict Hygiene",
    description:
      "Our processing facility follows strict hygiene protocols at every step. Clean hands, clean blades, clean packaging — always.",
  },
  {
    icon: Award,
    title: "Expert Processing",
    description:
      "Our trained butchers bring years of expertise to every cut. Precise, consistent, and crafted for the way you cook.",
  },
  {
    icon: CheckCircle,
    title: "Trusted Quality",
    description:
      "Every batch is quality-checked before dispatch. If it doesn't meet our standards, it doesn't reach your table. Simple as that.",
  },
];

export default async function WhyKGFoods() {
  const business = await getBusiness();
  return (
    <section className="py-16 sm:py-24 bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-start">
          <div className="order-2 lg:order-1">
            <div className="relative rounded-2xl overflow-hidden aspect-[4/5]">
              <Image
                src="/images/about/about-company.jpg"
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
            <h2 className="section-title mb-5">Why choose KG Foods</h2>
            <p className="section-subtitle mb-10 max-w-lg">
              We started KG Foods because we believed every family deserved access
              to clean, fresh, honestly-processed meat — not the mystery packages
              from the cold shelf.
            </p>
            <ul className="divide-y divide-warm-gray border-y border-warm-gray">
              {pillars.map((pillar) => (
                <li key={pillar.title} className="flex gap-4 py-5">
                  <pillar.icon size={20} className="text-accent mt-0.5 flex-shrink-0" strokeWidth={1.75} />
                  <div>
                    <h3 className="font-semibold text-base text-primary-text mb-1">{pillar.title}</h3>
                    <p className="text-sm text-secondary-text leading-relaxed">{pillar.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
