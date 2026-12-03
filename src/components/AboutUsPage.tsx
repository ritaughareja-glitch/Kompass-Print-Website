import { ArrowRight, Award, Building2, CheckCircle2, Compass, Layers, MapPin, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  type AboutPageContent,
  type CompanyContent,
  type ServiceCategory,
} from '../data/catalogData';
import { KompassLogo } from './KompassLogo';

interface AboutUsPageProps {
  about?: AboutPageContent;
  company?: CompanyContent;
  industriesServed?: string[];
  proofStats?: { value: string; label: string; accentHex: string }[];
  onExploreProducts: (category?: 'All' | ServiceCategory) => void;
  onSelectIndustry: (industry: string) => void;
  onRequestQuote: () => void;
}

type StoryTabId = 'printing' | 'branding' | 'gifting';

interface StoryTabItem {
  id: StoryTabId;
  category: ServiceCategory;
  tabLabel: string;
  headline: string;
  summary: string;
  highlights: string[];
  specTitle: string;
  specDetail: string;
  imageUrl: string;
  accentHex: string;
}

const STORY_TABS: StoryTabItem[] = [
  {
    id: 'printing',
    category: 'Printing',
    tabLabel: '01. Offset & Digital Press',
    headline: 'High-speed commercial stationery, continuous forms & archival catalogs',
    summary:
      'From Sudarshanpura Industrial Area in Jaipur, our multi-color offset presses and pin-feed continuous printers run pre-printed GST invoices, dot matrix stationery, carbonless bill books, doctor files, school diaries, and smyth-sewn product catalogs.',
    highlights: [
      'CMYK + Pantone spot-color ink matching across long institutional runs',
      'Sequential numbering, micro-perforation, and carbonless NCR collation',
      'Heavy-duty laminated hospital doctor files, school notebooks & visiting cards',
    ],
    specTitle: 'Press Calibration Standard',
    specDetail: 'ISO 12647 density control · 60gsm to 450gsm stocks',
    imageUrl: '/src/assets/images/product_print_lookbook_1796221642505.jpg',
    accentHex: '#2B3087',
  },
  {
    id: 'branding',
    category: 'Branding',
    tabLabel: '02. Signage & Packaging',
    headline: '3D LED shop boards, retail branding lollipops & structural displays',
    summary:
      'Our fabrication wing builds architectural retail signage, ACP CNC cut-out LED main boards, illuminated branding lollipops, exhibition roll-up standees, outdoor gazebos, canopies, and hot-foil rigid boxes built for Indian weather.',
    highlights: [
      'Weatherproof acrylic 3D letters with high-lumen waterproof LED modules',
      'Eco-solvent vinyl, star-flex hoardings, and portable event canopies',
      '1200gsm greyboard luxury cartons with EVA foam cavities and metallic foil',
    ],
    specTitle: 'Fabrication & Finish Spec',
    specDetail: 'CNC Laser Routing · UV Flatbed & Hot Foil Stamping',
    imageUrl: '/src/assets/images/product_3d_lighting_signage_1796279782382.jpg',
    accentHex: '#F58220',
  },
  {
    id: 'gifting',
    category: 'Gifting',
    tabLabel: '03. Corporate Gifting & Apparel',
    headline: 'Curated executive welcome kits, bags & full-sublimation sportswear',
    summary:
      'Whether equipping 50 executives or 5,000 conference delegates, we personalize metal pens, vacuum bottles, diaries, wall clocks, leather folios, trolley bags, jute/canvas/felt bags, trophies, and full-sublimation sports T-shirts under one roof.',
    highlights: [
      'In-house fiber laser engraving, blind debossing & embroidery finishing',
      'Zero-fade full-sublimation dri-fit sports jerseys and corporate polo tees',
      'Multi-location pan-India kitting with live portal dispatch tracking',
    ],
    specTitle: 'Personalization & Dispatch',
    specDetail: 'Low MOQ from 25 kits · Multi-address B2B fulfillment',
    imageUrl: '/src/assets/images/portfolio_executive_gifting_1796221640404.jpg',
    accentHex: '#43AD36',
  },
];

export function AboutUsPage({
  about = DEFAULT_SITE_CONTENT.about,
  company = DEFAULT_SITE_CONTENT.company,
  industriesServed = DEFAULT_SITE_CONTENT.industriesServed,
  proofStats = DEFAULT_SITE_CONTENT.home.proofStats,
  onExploreProducts,
  onSelectIndustry,
  onRequestQuote,
}: AboutUsPageProps) {
  const [activeStoryTab, setActiveStoryTab] = useState<StoryTabId>('printing');
  const [imgErrorMap, setImgErrorMap] = useState<Record<string, boolean>>({});

  const currentStory = STORY_TABS.find((t) => t.id === activeStoryTab) || STORY_TABS[0];

  return (
    <div className="bg-[#FAF9F5]">
      {/* Section 1: About Hero Split */}
      <section className="py-12 sm:py-20 bg-gradient-to-br from-[#2B3087]/12 via-[#FFFDF8] to-[#F58220]/14 border-b border-[#E5E3DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#2B3087]">
                <span>{about.kicker}</span>
                <span aria-hidden="true" className="text-[#A1A1AA]">·</span>
                <span className="text-[#C25E07]">{about.cityTag}</span>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-[#18181B] leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.1rem, 3.8vw, 3.35rem)',
                  textWrap: 'balance',
                }}
              >
                {about.headline}
              </h1>

              <p className="text-base text-[#52525B] leading-relaxed max-w-xl">
                {about.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onRequestQuote}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-[#F58220] to-[#E05D0A] text-white text-sm font-semibold rounded-lg hover:from-[#DF7112] hover:to-[#C84E06] transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span>Request Custom Quote</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onExploreProducts('All')}
                  className="px-5 py-3 bg-[#2B3087] text-sm font-semibold text-white rounded-lg hover:bg-[#22266E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Browse All Products
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] sm:min-h-[380px] rounded-2xl overflow-hidden border-2 border-[#2B3087]/20 bg-[#ECEAE4] shadow-md">
                {!imgErrorMap['about-hero'] ? (
                  <img
                    src={about.heroImageUrl}
                    alt={`${company.name} Jaipur press studio`}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrorMap((prev) => ({ ...prev, 'about-hero': true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-[#52525B]">
                    <Compass className="w-10 h-10 mb-2 text-[#2B3087]" />
                    <span className="font-display font-semibold text-[#18181B]">
                      {company.name} Jaipur Studio
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Quantified Studio Proof Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {proofStats.map((stat, idx) => {
              const borderCls =
                idx === 0
                  ? 'border-[#2B3087]/20'
                  : idx === 1
                    ? 'border-[#F58220]/30'
                    : idx === 2
                      ? 'border-[#43AD36]/30'
                      : 'border-[#0284C7]/25';
              const valueColor =
                stat.accentHex === '#F58220'
                  ? '#C25E07'
                  : stat.accentHex === '#43AD36'
                    ? '#2E7D24'
                    : stat.accentHex === '#0284C7'
                      ? '#0369A1'
                      : stat.accentHex || '#2B3087';
              return (
                <div key={`${stat.value}-${idx}`} className={`p-4 rounded-xl bg-white border ${borderCls}`}>
                  <p className="font-display text-2xl font-bold tabular-nums" style={{ color: valueColor }}>
                    {stat.value}
                  </p>
                  <p className="text-xs text-[#52525B] mt-1">{stat.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Interactive Animated Production Pillars (Smooth layoutId Tab Switching) */}
      <section className="py-16 sm:py-24 bg-white border-b border-[#E5E3DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wide text-[#C25E07]">
                {about.facilityKicker}
              </p>
              <h2
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B]"
                style={{ textWrap: 'balance' }}
              >
                {about.facilityHeading}
              </h2>
            </div>

            {/* Interactive Tab Switcher with Smooth layoutId Highlight */}
            <div
              role="tablist"
              aria-label="Kompass Print core production divisions"
              className="inline-flex flex-wrap items-center gap-1.5 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-xl self-start"
            >
              {STORY_TABS.map((item) => {
                const isActive = item.id === activeStoryTab;
                return (
                  <button
                    key={item.id}
                    role="tab"
                    aria-selected={isActive}
                    type="button"
                    onClick={() => setActiveStoryTab(item.id)}
                    className={`relative px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive ? 'text-white' : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="about-division-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg"
                        style={{ backgroundColor: item.accentHex }}
                      />
                    )}
                    <span className="relative z-10">{item.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Animated Tab Content Panel */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStory.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#FAF9F5] border border-[#E5E3DC] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs"
            >
              <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <p
                    className="text-xs font-semibold tracking-wide"
                    style={{
                      color:
                        currentStory.accentHex === '#F58220'
                          ? '#C25E07'
                          : currentStory.accentHex === '#43AD36'
                            ? '#2E7D24'
                            : '#2B3087',
                    }}
                  >
                    {currentStory.category} Division
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] leading-snug">
                    {currentStory.headline}
                  </h3>
                  <p className="text-sm sm:text-base text-[#52525B] leading-relaxed">
                    {currentStory.summary}
                  </p>

                  <ul className="space-y-2.5 pt-2">
                    {currentStory.highlights.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5 text-sm text-[#18181B]">
                        <CheckCircle2
                          className="w-4 h-4 shrink-0 mt-0.5"
                          style={{ color: currentStory.accentHex }}
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 border-t border-[#E5E3DC] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] text-[#52525B]">{currentStory.specTitle}</p>
                    <p className="text-xs font-semibold text-[#18181B] mt-0.5">
                      {currentStory.specDetail}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onExploreProducts(currentStory.category)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-95"
                    style={{ backgroundColor: currentStory.accentHex }}
                  >
                    <span>Explore {currentStory.category} Products</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 bg-[#ECEAE4] min-h-[260px] lg:min-h-[400px] overflow-hidden">
                {!imgErrorMap[currentStory.id] ? (
                  <img
                    src={currentStory.imageUrl}
                    alt={currentStory.headline}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrorMap((prev) => ({ ...prev, [currentStory.id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-[#52525B]">
                    <Layers className="w-8 h-8" />
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Section 3: Vibrant Value Pillars + Deep Indigo Industries Showcase */}
      <section className="py-16 sm:py-20 bg-gradient-to-b from-[#FAF9F5] to-[#F3F6FF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gradient-to-br from-[#1E236D] to-[#2B3087] text-white rounded-xl p-6 space-y-2.5 shadow-sm">
              <Award className="w-5 h-5 text-[#FDBA74]" />
              <h3 className="font-display text-lg font-bold text-white">
                {about.valuePillars[0]?.title}
              </h3>
              <p className="text-sm text-white/85 leading-relaxed">
                {about.valuePillars[0]?.description}
              </p>
            </div>
            <div className="bg-gradient-to-br from-[#C25108] to-[#F58220] text-white rounded-xl p-6 space-y-2.5 shadow-sm">
              <ShieldCheck className="w-5 h-5 text-[#FEF3C7]" />
              <h3 className="font-display text-lg font-bold text-white">
                {about.valuePillars[1]?.title}
              </h3>
              <p className="text-sm text-white/90 leading-relaxed">
                {about.valuePillars[1]?.description}
              </p>
            </div>
            <div className="bg-gradient-to-br from-[#1F6A18] to-[#43AD36] text-white rounded-xl p-6 space-y-2.5 shadow-sm">
              <Building2 className="w-5 h-5 text-[#DCFCE7]" />
              <h3 className="font-display text-lg font-bold text-white">
                {about.valuePillars[2]?.title}
              </h3>
              <p className="text-sm text-white/90 leading-relaxed">
                {about.valuePillars[2]?.description}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20 bg-gradient-to-br from-[#171A4E] via-[#2B3087] to-[#1E3A8A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#FDBA74]">
                Industries We Serve
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                Tailored compliance across {industriesServed.length}+ sectors
              </h2>
            </div>
            <span className="text-xs text-white/80">
              Click any sector to pre-fill a bulk quote inquiry
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {industriesServed.map((industry, idx) => (
              <motion.button
                key={industry}
                type="button"
                whileHover={{ y: -2 }}
                transition={{ duration: 0.16 }}
                onClick={() => onSelectIndustry(industry)}
                className="text-left p-4 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-[#F58220] rounded-xl transition-colors cursor-pointer group backdrop-blur-xs"
              >
                <span className="block font-mono-tabular text-[11px] font-bold text-[#FDBA74] mb-1">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-sm font-semibold text-white group-hover:text-[#FDBA74] transition-colors block">
                  {industry}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Jaipur Studio Visit & Direct Contact Band */}
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-[#FAF9F5] border border-[#E5E3DC] rounded-2xl p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <KompassLogo variant="full" animated={false} className="shrink-0" />
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B3087]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{about.plantTitle}</span>
                </p>
                <p className="text-sm font-semibold text-[#18181B]">{company.address}</p>
                <p className="text-xs text-[#52525B]">
                  Direct Desk: <span className="font-medium text-[#18181B]">{company.email}</span>
                  {company.phone ? ` · ${company.phone}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onRequestQuote}
                className="px-5 py-3 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#22266E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Schedule Print Sample / Quote
              </button>
              <button
                type="button"
                onClick={() => onExploreProducts('All')}
                className="px-5 py-3 bg-white border border-[#E5E3DC] text-xs font-semibold text-[#18181B] rounded-lg hover:border-[#2B3087] transition-colors cursor-pointer whitespace-nowrap"
              >
                View Product Catalog
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
