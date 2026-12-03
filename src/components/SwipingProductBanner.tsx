import { ArrowRight, ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  formatInr,
  type BannerSlide,
  type ProductItem,
  type ProofStatItem,
  type ServiceCategory,
} from '../data/catalogData';

interface SwipingProductBannerProps {
  products: ProductItem[];
  banners?: BannerSlide[];
  featuredProductsKicker?: string;
  featuredProductsTitle?: string;
  proofStats?: ProofStatItem[];
  onExploreCategory: (category: ServiceCategory) => void;
  onRequestQuote: () => void;
  onQuickConfigureProduct: (product: ProductItem) => void;
}

const SLIDE_THEME: Record<
  string,
  { panelGradient: string; kickerColor: string; primaryBtn: string; secondaryBtn: string }
> = {
  banner_printing: {
    panelGradient: 'bg-gradient-to-br from-[#1C216B] via-[#2B3087] to-[#1D4ED8]',
    kickerColor: 'text-[#FDBA74]',
    primaryBtn: 'bg-[#F58220] hover:bg-[#DF7112] text-white',
    secondaryBtn: 'bg-white/12 hover:bg-white/20 text-white border border-white/25',
  },
  banner_branding: {
    panelGradient: 'bg-gradient-to-br from-[#B44606] via-[#E05D0A] to-[#F59E0B]',
    kickerColor: 'text-[#FEF3C7]',
    primaryBtn: 'bg-[#18181B] hover:bg-[#27272A] text-white',
    secondaryBtn: 'bg-white/15 hover:bg-white/25 text-white border border-white/30',
  },
  banner_gifting: {
    panelGradient: 'bg-gradient-to-br from-[#1B5C15] via-[#2E7D24] to-[#43AD36]',
    kickerColor: 'text-[#DCFCE7]',
    primaryBtn: 'bg-[#F58220] hover:bg-[#DF7112] text-white',
    secondaryBtn: 'bg-white/15 hover:bg-white/25 text-white border border-white/30',
  },
  banner_bulk_suite: {
    panelGradient: 'bg-gradient-to-br from-[#1E236D] via-[#0F4C81] to-[#0D9488]',
    kickerColor: 'text-[#BAE6FD]',
    primaryBtn: 'bg-[#F58220] hover:bg-[#DF7112] text-white',
    secondaryBtn: 'bg-white/15 hover:bg-white/25 text-white border border-white/30',
  },
};

const STRIP_ACCENT: Record<
  ServiceCategory,
  { bar: string; categoryText: string; footerBg: string; btnText: string }
> = {
  Printing: {
    bar: 'bg-[#2B3087]',
    categoryText: 'text-[#2B3087]',
    footerBg: 'bg-[#2B3087]/[0.04]',
    btnText: 'text-[#2B3087]',
  },
  Branding: {
    bar: 'bg-[#F58220]',
    categoryText: 'text-[#C25E07]',
    footerBg: 'bg-[#F58220]/[0.05]',
    btnText: 'text-[#C25E07]',
  },
  Gifting: {
    bar: 'bg-[#43AD36]',
    categoryText: 'text-[#2E7D24]',
    footerBg: 'bg-[#43AD36]/[0.05]',
    btnText: 'text-[#2E7D24]',
  },
};

export function SwipingProductBanner({
  products,
  banners = DEFAULT_SITE_CONTENT.banners,
  featuredProductsKicker = DEFAULT_SITE_CONTENT.home.featuredProductsKicker,
  featuredProductsTitle = DEFAULT_SITE_CONTENT.home.featuredProductsTitle,
  proofStats = DEFAULT_SITE_CONTENT.home.proofStats,
  onExploreCategory,
  onRequestQuote,
  onQuickConfigureProduct,
}: SwipingProductBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const pointerStartX = useRef<number | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const activeBanners = banners.length > 0 ? banners : DEFAULT_SITE_CONTENT.banners;
  const slideCount = activeBanners.length;
  const safeIndex = activeIndex >= slideCount ? 0 : activeIndex;
  const currentSlide = activeBanners[safeIndex] || activeBanners[0];
  const slideTheme =
    SLIDE_THEME[currentSlide.id] ||
    (currentSlide.category === 'Branding'
      ? SLIDE_THEME.banner_branding
      : currentSlide.category === 'Gifting'
        ? SLIDE_THEME.banner_gifting
        : SLIDE_THEME.banner_printing);

  const goToSlide = (nextIdx: number, dir?: 1 | -1) => {
    const normalized = ((nextIdx % slideCount) + slideCount) % slideCount;
    setDirection(dir ?? (normalized >= activeIndex ? 1 : -1));
    setActiveIndex(normalized);
  };

  useEffect(() => {
    if (paused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, slideCount]);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) {
        goToSlide(activeIndex + 1, 1);
      } else {
        goToSlide(activeIndex - 1, -1);
      }
    }
  };

  const scrollProductStrip = (dir: 'left' | 'right') => {
    if (!stripRef.current) return;
    const step = Math.min(420, stripRef.current.clientWidth * 0.8);
    stripRef.current.scrollBy({
      left: dir === 'right' ? step : -step,
      behavior: 'smooth',
    });
  };

  const activeProducts = products.filter((p) => p.active);

  return (
    <section
      aria-label="Kompass Print Featured Product Banners"
      className="relative bg-gradient-to-br from-[#2B3087]/[0.11] via-[#FFF9F2] to-[#43AD36]/[0.11] pt-6 sm:pt-10 pb-12 sm:pb-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Swiping Vibrant Hero Product Banner Carousel */}
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className="relative bg-white border border-[#E5E3DC] rounded-2xl overflow-hidden shadow-md select-none"
        >
          <div className="relative min-h-[430px] lg:min-h-[450px]">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={currentSlide.id}
                custom={direction}
                initial={{ opacity: 0, x: direction * 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -28 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[430px] lg:min-h-[450px]"
              >
                {/* Left Vibrant Color Showcase Content */}
                <div
                  className={`lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-6 text-white ${slideTheme.panelGradient}`}
                >
                  <div className="space-y-4">
                    <p className={`text-xs font-semibold tracking-wide ${slideTheme.kickerColor}`}>
                      {currentSlide.kicker}
                    </p>
                    <h1
                      className="font-display font-bold tracking-tight text-white leading-[1.08]"
                      style={{
                        fontSize: 'clamp(1.85rem, 3.4vw, 3.1rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {currentSlide.headline}
                    </h1>
                    <p className="text-sm sm:text-base text-white/90 leading-relaxed max-w-xl">
                      {currentSlide.subheadline}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/95 pt-1">
                      {currentSlide.highlightStats.map((stat, idx) => (
                        <span key={stat} className="inline-flex items-center gap-3">
                          <span>{stat}</span>
                          {idx < currentSlide.highlightStats.length - 1 && (
                            <span aria-hidden="true" className="text-white/55">
                              ·
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => onExploreCategory(currentSlide.category)}
                      className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm ${slideTheme.primaryBtn}`}
                    >
                      <span>{currentSlide.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onRequestQuote}
                      className={`px-5 py-3 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${slideTheme.secondaryBtn}`}
                    >
                      Request Bulk Quote
                    </button>
                  </div>
                </div>

                {/* Right High-Resolution Studio Visual */}
                <div className="lg:col-span-6 relative bg-[#ECEAE4] min-h-[260px] lg:min-h-full overflow-hidden">
                  {!failedImages[currentSlide.id] ? (
                    <img
                      src={currentSlide.imageUrl}
                      alt={currentSlide.headline}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [currentSlide.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-8 text-[#52525B]">
                      <Package className="w-10 h-10" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/35 to-transparent flex items-end justify-between px-5 py-3.5 text-white text-xs">
                    <span className="font-semibold">{currentSlide.category} Division</span>
                    <span className="font-mono-tabular">
                      0{activeIndex + 1} / 0{slideCount}
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Banner Swipe Controls Footer */}
          <div className="px-5 sm:px-8 py-3.5 bg-white border-t border-[#E5E3DC] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {activeBanners.map((slide, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-white'
                        : 'bg-[#FAF9F5] text-[#52525B] border border-[#E5E3DC] hover:text-[#18181B]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="hero-banner-tab-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                        className="absolute inset-0 rounded-lg"
                        style={{ backgroundColor: slide.accentHex }}
                      />
                    )}
                    <span className="relative z-10">
                      {String(idx + 1).padStart(2, '0')}. {slide.category}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous banner slide"
                onClick={() => goToSlide(activeIndex - 1, -1)}
                className="w-9 h-9 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] text-[#18181B] hover:border-[#2B3087] hover:bg-[#2B3087] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next banner slide"
                onClick={() => goToSlide(activeIndex + 1, 1)}
                className="w-9 h-9 rounded-lg border border-[#E5E3DC] bg-[#FAF9F5] text-[#18181B] hover:border-[#2B3087] hover:bg-[#2B3087] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Swiping Horizontal Product Banner Strip */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#C25E07]">
                {featuredProductsKicker}
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#18181B]">
                {featuredProductsTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Swipe products left"
                onClick={() => scrollProductStrip('left')}
                className="w-9 h-9 rounded-lg border border-[#2B3087]/25 bg-white text-[#2B3087] hover:bg-[#2B3087] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Swipe products right"
                onClick={() => scrollProductStrip('right')}
                className="w-9 h-9 rounded-lg border border-[#2B3087]/25 bg-white text-[#2B3087] hover:bg-[#2B3087] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={stripRef}
            className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {activeProducts.map((product) => {
              const accent = STRIP_ACCENT[product.category];
              return (
                <div
                  key={`swipe-${product.id}`}
                  className="snap-start shrink-0 w-[270px] sm:w-[300px] bg-white border border-[#E5E3DC] hover:border-[#2B3087] rounded-xl overflow-hidden flex flex-col justify-between transition-colors shadow-xs"
                >
                  <div>
                    <div className={`h-1.5 w-full ${accent.bar}`} />
                    <button
                      type="button"
                      onClick={() => onQuickConfigureProduct(product)}
                      className="aspect-[4/3] w-full bg-[#F3F2EE] overflow-hidden block cursor-pointer"
                    >
                      {!failedImages[`strip_${product.id}`] ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [`strip_${product.id}`]: true }))
                          }
                          className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#52525B]">
                          <Package className="w-7 h-7" />
                        </div>
                      )}
                    </button>
                  </div>

                  <div className={`p-4 space-y-2 flex-1 flex flex-col justify-between ${accent.footerBg}`}>
                    <div className="space-y-1">
                      <p className={`text-[11px] font-semibold ${accent.categoryText}`}>
                        {product.category} ·{' '}
                        <span className="font-mono-tabular text-[#52525B]">{product.sku}</span>
                      </p>
                      <h3 className="font-display text-sm font-bold text-[#18181B] line-clamp-2">
                        {product.name}
                      </h3>
                    </div>

                    <div className="pt-2 border-t border-[#E5E3DC] flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#18181B] tabular-nums">
                        {formatInr(product.unitPrice)}
                        <span className="text-[11px] font-normal text-[#52525B]"> / unit</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickConfigureProduct(product)}
                        className={`text-xs font-semibold ${accent.btnText} hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0`}
                      >
                        Configure
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Vibrant Color-Coded 4-Column Proof Strip */}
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
                <p
                  className="font-display text-2xl font-bold tabular-nums"
                  style={{ color: valueColor }}
                >
                  {stat.value}
                </p>
                <p className="text-xs text-[#52525B] mt-1">{stat.label}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
