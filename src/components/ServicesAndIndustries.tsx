import { ArrowUpRight, Building2 } from 'lucide-react';
import { motion } from 'motion/react';
import {
  DEFAULT_SITE_CONTENT,
  type HomePageContent,
  type ServiceCategory,
  type ServicePillar,
} from '../data/catalogData';

interface ServicesAndIndustriesProps {
  servicePillars?: ServicePillar[];
  industriesServed?: string[];
  homeCopy?: Pick<
    HomePageContent,
    | 'servicesKicker'
    | 'servicesHeading'
    | 'servicesSubheading'
    | 'industriesKicker'
    | 'industriesHeading'
    | 'industriesSubheading'
    | 'industriesBadge'
  >;
  onSelectServiceItem: (category: ServiceCategory, itemLabel: string) => void;
  onSelectIndustry: (industry: string) => void;
  onExploreCategory?: (category: ServiceCategory) => void;
}

const PILLAR_STYLES: Record<
  ServiceCategory,
  {
    index: string;
    headerGradient: string;
    cardTint: string;
    primaryBtn: string;
    hoverBorder: string;
    dotColor: string;
  }
> = {
  Printing: {
    index: '01',
    headerGradient: 'bg-gradient-to-r from-[#1E236D] via-[#2B3087] to-[#3B42AC]',
    cardTint: 'bg-[#2B3087]/[0.025]',
    primaryBtn: 'bg-[#2B3087] hover:bg-[#22266E]',
    hoverBorder: 'hover:border-[#2B3087]',
    dotColor: '#2B3087',
  },
  Branding: {
    index: '02',
    headerGradient: 'bg-gradient-to-r from-[#C25108] via-[#E05D0A] to-[#F58220]',
    cardTint: 'bg-[#F58220]/[0.03]',
    primaryBtn: 'bg-[#F58220] hover:bg-[#DF7112]',
    hoverBorder: 'hover:border-[#F58220]',
    dotColor: '#F58220',
  },
  Gifting: {
    index: '03',
    headerGradient: 'bg-gradient-to-r from-[#1E5E18] via-[#2E7D24] to-[#43AD36]',
    cardTint: 'bg-[#43AD36]/[0.03]',
    primaryBtn: 'bg-[#2E7D24] hover:bg-[#24631C]',
    hoverBorder: 'hover:border-[#43AD36]',
    dotColor: '#43AD36',
  },
};

const INDUSTRY_ACCENTS = ['#F58220', '#43AD36', '#38BDF8', '#FACC15'];

export function ServicesAndIndustries({
  servicePillars = DEFAULT_SITE_CONTENT.servicePillars,
  industriesServed = DEFAULT_SITE_CONTENT.industriesServed,
  homeCopy = DEFAULT_SITE_CONTENT.home,
  onSelectServiceItem,
  onSelectIndustry,
  onExploreCategory,
}: ServicesAndIndustriesProps) {
  return (
    <section id="services" className="border-t border-[#E5E3DC]">
      {/* Core Services Directory on Warm Sunlit Tint */}
      <div className="py-16 sm:py-24 bg-gradient-to-b from-[#FFFDF9] to-[#FAF9F5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#C25E07]">
              {homeCopy.servicesKicker}
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B]"
              style={{ textWrap: 'balance' }}
            >
              {homeCopy.servicesHeading}
            </h2>
            <p className="text-base text-[#52525B] leading-relaxed">
              {homeCopy.servicesSubheading}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
            {servicePillars.map((pillar, idx) => {
              const style = PILLAR_STYLES[pillar.category];
              return (
                <motion.div
                  key={pillar.category}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.28, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className={`border border-[#E5E3DC] rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs ${style.cardTint} bg-white`}
                >
                  <div>
                    {/* Vibrant Colored Division Banner Header */}
                    <div className={`p-6 sm:p-7 text-white space-y-2 ${style.headerGradient}`}>
                      <p className="text-xs font-semibold tracking-wide text-white/85">
                        {style.index}. {pillar.category} Division
                      </p>
                      <h3 className="font-display text-xl font-bold text-white leading-snug">
                        {pillar.headline}
                      </h3>
                      <p className="text-xs sm:text-sm text-white/90 leading-relaxed pt-1">
                        {pillar.summary}
                      </p>
                    </div>

                    <div className="p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 bg-white">
                      {pillar.items.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => onSelectServiceItem(pillar.category, item)}
                          className="text-left text-xs font-medium text-[#18181B] hover:text-[#2B3087] hover:underline underline-offset-4 py-1 flex items-center justify-between gap-1.5 cursor-pointer group"
                        >
                          <span className="truncate">{item}</span>
                          <ArrowUpRight className="w-3 h-3 text-[#A1A1AA] group-hover:text-[#F58220] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-3 bg-[#FAF9F5] border-t border-[#E5E3DC] flex items-center gap-2">
                    {onExploreCategory && (
                      <button
                        type="button"
                        onClick={() => onExploreCategory(pillar.category)}
                        className={`flex-1 py-2.5 px-3 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer ${style.primaryBtn}`}
                      >
                        View Products
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectServiceItem(pillar.category, pillar.headline)}
                      className={`flex-1 py-2.5 px-3 bg-white border border-[#E5E3DC] ${style.hoverBorder} rounded-lg text-xs font-semibold text-[#18181B] transition-colors cursor-pointer`}
                    >
                      Bulk Quote
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Vibrant Deep Indigo Industries Showcase */}
      <div className="py-16 sm:py-20 bg-gradient-to-br from-[#171A4E] via-[#2B3087] to-[#1E3A8A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wide text-[#FDBA74]">
                {homeCopy.industriesKicker}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {homeCopy.industriesHeading}
              </h2>
              <p className="text-sm text-white/85">
                {homeCopy.industriesSubheading}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DCFCE7]">
              <Building2 className="w-4 h-4 text-[#43AD36]" />
              <span>{homeCopy.industriesBadge}</span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {industriesServed.map((industry, idx) => {
              const numColor = INDUSTRY_ACCENTS[idx % INDUSTRY_ACCENTS.length];
              return (
                <motion.button
                  key={industry}
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.2, delay: idx * 0.025 }}
                  whileHover={{ y: -2 }}
                  onClick={() => onSelectIndustry(industry)}
                  className="text-left p-4 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-[#F58220] rounded-xl transition-colors cursor-pointer group backdrop-blur-xs"
                >
                  <span
                    className="block font-mono-tabular text-[11px] font-bold mb-1"
                    style={{ color: numColor }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-semibold text-white group-hover:text-[#FDBA74] transition-colors block">
                    {industry}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
