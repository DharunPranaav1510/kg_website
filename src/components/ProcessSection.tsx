import Lines from "@/components/Lines";
import { getSiteText } from "@/lib/content";

export default async function ProcessSection({ id }: { id?: string }) {
  const { process } = await getSiteText();
  return (
    <section id={id} data-cms-section="process" className="py-16 sm:py-24 bg-cream">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <span data-cms="process.label" className="text-xs font-semibold tracking-[0.2em] uppercase text-accent mb-3 block">
            {process.label}
          </span>
          <h2 data-cms="process.title" className="section-title mb-4">
            <Lines text={process.title} />
          </h2>
          <p data-cms="process.subtitle" className="section-subtitle">{process.subtitle}</p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-8 gap-y-10">
          {process.steps.map((step, idx) => (
            <li key={idx} className="border-t-2 border-accent pt-4">
              <span className="text-xs font-semibold text-accent">{String(idx + 1).padStart(2, "0")}</span>
              <h3 data-cms={`process.steps.${idx}.title`} className="font-display text-xl text-primary-text mt-1 mb-2">{step.title}</h3>
              <p data-cms={`process.steps.${idx}.description`} className="text-sm text-secondary-text leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>

        <p data-cms="process.footer" className="mt-12 text-sm text-secondary-text">
          {process.footer}
        </p>
      </div>
    </section>
  );
}
