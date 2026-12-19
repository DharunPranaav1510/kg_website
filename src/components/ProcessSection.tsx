
const steps = [
  {
    step: "01",
    title: "Farm",
    description:
      "We partner with small, responsible farms that raise their birds and animals on natural feed — no hormones, no shortcuts.",
  },
  {
    step: "02",
    title: "Selection",
    description:
      "Every bird is carefully inspected for health and quality before it enters our processing chain. Anything below standard is rejected.",
  },
  {
    step: "03",
    title: "Processing",
    description:
      "Expert butchers work in chilled, hygienic facilities. Each cut is made with precision to ensure consistency and minimal waste.",
  },
  {
    step: "04",
    title: "Packaging",
    description:
      "Products are vacuum-sealed and packed in food-grade, tamper-evident packaging immediately after processing to lock in freshness.",
  },
  {
    step: "05",
    title: "Delivery",
    description:
      "Cold-chain logistics ensure your order arrives at the right temperature, every single time — from our facility to your door.",
  },
];

export default function ProcessSection({ id }: { id?: string }) {
  return (
    <section id={id} className="py-16 sm:py-24 bg-cream">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <h2 className="section-title mb-4">From farm to your kitchen</h2>
          <p className="section-subtitle">
            Transparency isn&apos;t a buzzword for us. Here&apos;s exactly how your order
            goes from a living farm to your kitchen — nothing hidden.
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-8 gap-y-10">
          {steps.map((step) => (
            <li key={step.step} className="border-t-2 border-accent pt-4">
              <span className="text-xs font-semibold text-accent">{step.step}</span>
              <h3 className="font-display text-xl text-primary-text mt-1 mb-2">{step.title}</h3>
              <p className="text-sm text-secondary-text leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>

        <p className="mt-12 text-sm text-secondary-text">
          Every order is handled by people who care — not an automated line.
        </p>
      </div>
    </section>
  );
}
