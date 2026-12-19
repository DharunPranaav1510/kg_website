import Image from "next/image";
import { Leaf, FlaskConical, Award, CheckCircle } from "lucide-react";
import { getBusiness, getSiteText } from "@/lib/content";
import Lines from "@/components/Lines";

const pillarIcons = [Leaf, FlaskConical, Award, CheckCircle];

export default async function WhyKGFoods() {
  const [business, siteText] = await Promise.all([getBusiness(), getSiteText()]);
	const why = siteText.why;
	return (
		<section data-cms-section="why" className="py-24 bg-background overflow-hidden">
			<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
				<div className="grid lg:grid-cols-2 gap-16 xl:gap-24 items-center">
					{/* Image side */}
					<div className="relative order-2 lg:order-1">
						<div className="relative rounded-2xl overflow-hidden aspect-[4/5] shadow-card">
							<Image
								src={why.image || "/images/about/about-company.jpg"}
								data-cms-img="why.image"
								alt="KG Foods processing facility and team"
								fill
								className="object-cover"
								sizes="(max-width: 1024px) 100vw, 50vw"
							/>
							{/* Overlay info card */}
							<div className="absolute bottom-6 left-6 right-6 bg-white/95 backdrop-blur-sm rounded-xl p-5 shadow-soft">
								<div className="flex items-center gap-4">
									<div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center flex-shrink-0">
										<CheckCircle
											size={22}
											className="text-success"
											strokeWidth={1.75}
										/>
									</div>
									<div>
										<div className="font-semibold text-sm text-primary-text">
											FSSAI Certified Facility
										</div>
										<div className="text-xs text-secondary-text mt-0.5">
											{business.address.city}, {business.address.state}
										</div>
									</div>
								</div>
							</div>
						</div>

						{/* Decorative element */}
						<div className="absolute -bottom-8 -left-8 w-48 h-48 rounded-full bg-accent/5 -z-10" />
						<div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-success/5 -z-10" />
					</div>

					{/* Content side */}
					<div className="order-1 lg:order-2">
						<span data-cms="why.label" className="section-label block mb-4">{why.label}</span>
						<h2 data-cms="why.title" className="section-title mb-6">
							<Lines text={why.title} />
						</h2>
						<p data-cms="why.subtitle" className="section-subtitle mb-12 max-w-lg">{why.subtitle}</p>

						<div className="flex flex-col gap-8">
							{why.pillars.map((pillar, idx) => {
								const Icon = pillarIcons[idx % pillarIcons.length];
								return (
								<div key={idx} className="flex gap-5 group">
									<div className="w-12 h-12 rounded-xl bg-accent/8 flex items-center justify-center flex-shrink-0 transition-colors duration-200 group-hover:bg-accent/15">
										<Icon
											size={20}
											className="text-accent"
											strokeWidth={1.75}
										/>
									</div>
									<div>
										<h3 data-cms={`why.pillars.${idx}.title`} className="font-semibold text-base text-primary-text mb-1">
											{pillar.title}
										</h3>
										<p data-cms={`why.pillars.${idx}.description`} className="text-sm text-secondary-text leading-relaxed">
											{pillar.description}
										</p>
									</div>
								</div>
								);
							})}
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
