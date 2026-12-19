import Lines from "@/components/Lines";
import { getSiteText } from "@/lib/content";
import { Sprout, ScanSearch, Scissors, Package, Bike } from "lucide-react";

const stepIcons = [Sprout, ScanSearch, Scissors, Package, Bike];

export default async function ProcessSection({ id }: { id?: string }) {
  const { process } = await getSiteText();
  return (
    <section id={id} data-cms-section="process" className="py-16 sm:py-24 bg-[#111111] text-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span data-cms="process.label" className="text-xs font-semibold tracking-[0.2em] uppercase text-accent mb-4 block">
            {process.label}
          </span>
          <h2 data-cms="process.title" className="font-display text-3xl md:text-4xl lg:text-5xl text-white mb-5">
            <Lines text={process.title} />
          </h2>
          <p data-cms="process.subtitle" className="text-white/60 leading-relaxed">{process.subtitle}</p>
        </div>

        {/* Steps */}
        <div className="relative">
          {/* Connector line (desktop) */}
          <div className="hidden lg:block absolute top-10 left-[10%] right-[10%] h-px bg-white/10" />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
            {process.steps.map((step, idx) => {
              const Icon = stepIcons[idx % stepIcons.length];
              return (
              <div
                key={idx}
                className="flex flex-col items-center text-center lg:items-start lg:text-left group"
              >
                {/* Icon + Step number */}
                <div className="relative mb-6">
                  <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center transition-all duration-300 group-hover:bg-accent/20 group-hover:border-accent/40">
                    <Icon
                      size={28}
                      className="text-white/60 transition-colors duration-300 group-hover:text-accent"
                      strokeWidth={1.5}
                    />
                  </div>
                  <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-accent flex items-center justify-center">
                    <span className="text-white text-[10px] font-bold">{String(idx + 1).padStart(2, "0")}</span>
                  </div>
                </div>

                <h3 data-cms={`process.steps.${idx}.title`} className="font-display text-xl text-white mb-2">{step.title}</h3>
                <p data-cms={`process.steps.${idx}.description`} className="text-sm text-white/50 leading-relaxed">{step.description}</p>
              </div>
              );
            })}
          </div>
        </div>

        {/* Bottom strip */}
        <div className="mt-16 pt-10 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p data-cms="process.footer" className="text-white/40 text-sm text-center sm:text-left">
            {process.footer}
          </p>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
            <span className="text-white/60 text-sm">Processing orders now</span>
          </div>
        </div>
      </div>
    </section>
  );
}
