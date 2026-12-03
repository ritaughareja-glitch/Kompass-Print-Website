import { ArrowRight, ArrowUpRight, Package, Search, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  formatInr,
  type ProductItem,
  type ServiceCategory,
  type ServicePillar,
} from '../data/catalogData';
import { logAnalyticsEvent } from '../lib/firestoreStore';
import { ProductConfiguratorModal } from './ProductConfiguratorModal';

interface ProductsPageProps {
  products: ProductItem[];
  servicePillars?: ServicePillar[];
  initialCategory: 'All' | ServiceCategory;
  onSelectCategoryTab: (cat: 'All' | ServiceCategory) => void;
  onAddToCart: (product: ProductItem, quantity: number, finish: string) => void;
  onRequestCustomItemQuote: (category: ServiceCategory, label: string) => void;
  onOpenCart: () => void;
  cartCount: number;
}

const CATEGORY_META: Record<
  ServiceCategory,
  {
    index: string;
    title: string;
    subtitle: string;
    accentHex: string;
    accentText: string;
    topBar: string;
    activeBtn: string;
    bannerGradient: string;
    cardHover: string;
    footerTint: string;
    btnClass: string;
  }
> = {
  Printing: {
    index: '01',
    title: 'Printing Products',
    subtitle:
      'Heidelberg Offset & Digital presses calibrated in CMYK and Pantone for invoices, dot matrix forms, doctor files, school diaries, and catalogues.',
    accentHex: '#2B3087',
    accentText: 'text-[#2B3087]',
    topBar: 'bg-gradient-to-r from-[#2B3087] to-[#0EA5E9]',
    activeBtn: 'bg-[#2B3087]',
    bannerGradient: 'bg-gradient-to-r from-[#171A4E] via-[#2B3087] to-[#1E40AF]',
    cardHover: 'border-[#2B3087]/20 hover:border-[#2B3087]/60',
    footerTint: 'bg-[#2B3087]/[0.04]',
    btnClass: 'bg-[#2B3087] hover:bg-[#1E236D]',
  },
  Branding: {
    index: '02',
    title: 'Branding Products',
    subtitle:
      'Indoor & outdoor commercial branding: 3D LED cut-out shop main boards, branding lollipops, standees, gazebos, canopies, and rigid foil packaging.',
    accentHex: '#F58220',
    accentText: 'text-[#B84E06]',
    topBar: 'bg-gradient-to-r from-[#D95B08] to-[#F58220]',
    activeBtn: 'bg-[#E0680B]',
    bannerGradient: 'bg-gradient-to-r from-[#9A3A04] via-[#C95206] to-[#E66F12]',
    cardHover: 'border-[#F58220]/30 hover:border-[#E0680B]/70',
    footerTint: 'bg-[#F58220]/[0.06]',
    btnClass: 'bg-[#C95206] hover:bg-[#A64003]',
  },
  Gifting: {
    index: '03',
    title: 'Corporate Gifting Products',
    subtitle:
      'Pens, diaries, bottles, mugs, jute/canvas/felt bags, trophies, wall clocks, trolley bags, backpacks, and full-sublimation sports & corporate T-shirts.',
    accentHex: '#43AD36',
    accentText: 'text-[#1F6A18]',
    topBar: 'bg-gradient-to-r from-[#22761A] to-[#43AD36]',
    activeBtn: 'bg-[#2A7D20]',
    bannerGradient: 'bg-gradient-to-r from-[#164E12] via-[#22761A] to-[#2F9325]',
    cardHover: 'border-[#43AD36]/30 hover:border-[#2A7D20]/70',
    footerTint: 'bg-[#43AD36]/[0.06]',
    btnClass: 'bg-[#22761A] hover:bg-[#195B13]',
  },
};

export function ProductsPage({
  products,
  servicePillars = DEFAULT_SITE_CONTENT.servicePillars,
  initialCategory,
  onSelectCategoryTab,
  onAddToCart,
  onRequestCustomItemQuote,
  onOpenCart,
  cartCount,
}: ProductsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpSummary, setNlpSummary] = useState<string | null>(null);
  const [nlpMatchedIds, setNlpMatchedIds] = useState<string[] | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setNlpMatchedIds(null);
      setNlpSummary(null);
      return;
    }
    setNlpLoading(true);
    void logAnalyticsEvent('nlp_search', initialCategory);
    try {
      const res = await fetch('/api/search/nlp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, catalog: activeProducts }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.matches)) {
        setNlpMatchedIds(data.matches.map((m: { productId: string }) => m.productId));
        setNlpSummary(data.summary || null);
      } else {
        setNlpMatchedIds(null);
      }
    } catch {
      setNlpMatchedIds(null);
    } finally {
      setNlpLoading(false);
    }
  };

  const visibleCategories: ServiceCategory[] =
    initialCategory === 'All' ? ['Printing', 'Branding', 'Gifting'] : [initialCategory];

  const filterProductsForCategory = (cat: ServiceCategory) => {
    let list = activeProducts.filter((p) => p.category === cat);
    if (nlpMatchedIds && nlpMatchedIds.length > 0) {
      const matched = list.filter((p) => nlpMatchedIds.includes(p.id));
      if (matched.length > 0) return matched;
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.finishes.some((f) => f.toLowerCase().includes(q))
      );
    }
    return list;
  };

  return (
    <section className="py-10 sm:py-16 bg-gradient-to-b from-[#2B3087]/[0.08] via-[#FFFDF8] to-[#43AD36]/[0.07] min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        {/* Page Header + Category Switcher + Smart Search */}
        <div className="bg-white border border-[#2B3087]/20 rounded-2xl overflow-hidden shadow-md">
          <div className="grid grid-cols-4 h-1.5">
            <div className="bg-[#2B3087]" />
            <div className="bg-[#0EA5E9]" />
            <div className="bg-[#F58220]" />
            <div className="bg-[#43AD36]" />
          </div>

          <div className="bg-gradient-to-r from-[#171A4E] via-[#2B3087] to-[#1E3A8A] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#FDBA74]">
                Kompass Print Product Directory · INR Pricing
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Printing, Branding & Corporate Gifting Catalog
              </h1>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                Explore individual category showcases with studio product photography, transparent INR unit pricing, and bulk tier discounts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#18181B] rounded-lg text-xs font-semibold hover:bg-[#FFF4EA] shadow-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-4 h-4 text-[#F58220]" />
                <span className="tabular-nums">View Bag ({cartCount})</span>
              </button>
            </div>
          </div>

          <div className="p-6 sm:px-8 sm:py-5 space-y-4 bg-gradient-to-r from-[#FFFDF9] to-[#F8FAFF]">

            {/* Category Tabs + Search Row */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Product divisions"
                className="inline-flex flex-wrap items-center gap-1.5 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-lg self-start"
              >
                {(['All', 'Printing', 'Branding', 'Gifting'] as const).map((cat) => {
                  const isActive = initialCategory === cat;
                  const bgCls = cat === 'All' ? 'bg-[#18181B]' : CATEGORY_META[cat].activeBtn;
                  return (
                    <button
                      key={cat}
                      role="tab"
                      aria-selected={isActive}
                      type="button"
                      onClick={() => onSelectCategoryTab(cat)}
                      className={`relative px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive ? 'text-white' : 'text-[#52525B] hover:text-[#18181B]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="products-category-tab-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                          className={`absolute inset-0 rounded-md shadow-xs ${bgCls}`}
                        />
                      )}
                      <span className="relative z-10">
                        {cat === 'All' ? 'All Categories' : cat === 'Gifting' ? 'Corporate Gifting' : cat}
                      </span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSearch} className="flex items-center gap-2 w-full lg:w-auto lg:min-w-[360px]">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search invoices, 3D boards, sublimation tees..."
                    className="w-full h-10 pl-9 pr-8 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs text-[#18181B] focus:outline-2 focus:outline-[#2B3087]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear product search"
                      onClick={() => {
                        setSearchQuery('');
                        setNlpMatchedIds(null);
                        setNlpSummary(null);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#52525B] hover:text-[#18181B] p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={nlpLoading}
                  className="h-10 px-4 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#22266E] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {nlpLoading ? 'Searching...' : 'Find'}
                </button>
              </form>
            </div>

            {nlpSummary && (
              <div className="p-3.5 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg flex items-center justify-between gap-4 text-xs">
                <span className="text-[#18181B]">{nlpSummary}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setNlpMatchedIds(null);
                    setNlpSummary(null);
                  }}
                  className="text-[#2B3087] font-semibold underline cursor-pointer shrink-0"
                >
                  Reset
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Category Sections (Printing, Branding, Corporate Gifting) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={initialCategory}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-16"
          >
            {visibleCategories.map((cat) => {
            const meta = CATEGORY_META[cat];
            const catProducts = filterProductsForCategory(cat);
            const pillar = servicePillars.find((p) => p.category === cat);

            return (
              <section key={cat} aria-labelledby={`cat-heading-${cat}`} className="space-y-7">
                {/* Category Header Banner */}
                <div className={`${meta.bannerGradient} text-white rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-md`}>
                  <div className="max-w-2xl space-y-1.5">
                    <p className="text-xs font-semibold tracking-wide text-white/85">
                      {meta.index}. {cat === 'Gifting' ? 'Corporate Gifting Division' : `${cat} Division`}
                    </p>
                    <h2
                      id={`cat-heading-${cat}`}
                      className="font-display text-2xl sm:text-3xl font-bold text-white"
                    >
                      {meta.title}
                    </h2>
                    <p className="text-sm text-white/85 leading-relaxed">{meta.subtitle}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRequestCustomItemQuote(cat, meta.title)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white text-[#18181B] hover:bg-[#FFF4EA] rounded-lg text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap shrink-0 self-start md:self-center"
                  >
                    <span>Custom {cat} Bulk Quote</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#F58220]" />
                  </button>
                </div>

                {/* Product Cards Grid with Mandatory High-Res Product Image */}
                {catProducts.length === 0 ? (
                  <div className="p-8 bg-white border border-[#E5E3DC] rounded-xl text-center text-sm text-[#52525B]">
                    No products matched your current filter in {cat}. Try clearing the search filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {catProducts.map((product, idx) => {
                      const lowStock = product.stockQty <= product.reorderThreshold;
                      return (
                        <motion.article
                          key={product.id}
                          initial={{ opacity: 0, y: 12 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.1 }}
                          transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                          whileHover={{ y: -4 }}
                          className={`bg-white border ${meta.cardHover} rounded-xl overflow-hidden flex flex-col justify-between transition-all shadow-xs hover:shadow-md`}
                        >
                          <div>
                            <div className={`h-1.5 w-full ${meta.topBar}`} />
                            <button
                              type="button"
                              onClick={() => setSelectedProduct(product)}
                              className="aspect-[4/3] w-full bg-[#F3F2EE] overflow-hidden block cursor-pointer"
                            >
                              {!failedImages[product.id] ? (
                                <img
                                  src={product.imageUrl}
                                  alt={product.name}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                                  }
                                  className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-[#52525B]">
                                  <Package className="w-7 h-7 mb-1" />
                                  <span className="text-xs font-medium text-center">{product.name}</span>
                                </div>
                              )}
                            </button>

                            <div className="p-5 space-y-2">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono-tabular text-[#52525B]">{product.sku}</span>
                                <span className={lowStock ? 'text-[#C25E07] font-semibold' : 'text-[#2E7D24] font-semibold'}>
                                  {lowStock ? 'Limited Stock' : 'In Stock'}
                                </span>
                              </div>
                              <h3 className="font-display text-base font-bold text-[#18181B] leading-snug">
                                {product.name}
                              </h3>
                              <p className="text-xs text-[#52525B] leading-relaxed line-clamp-2">
                                {product.description}
                              </p>
                            </div>
                          </div>

                          <div className={`px-5 pb-5 pt-3 border-t border-[#E5E3DC] ${meta.footerTint} space-y-3`}>
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="text-base font-bold text-[#18181B] tabular-nums">
                                {formatInr(product.unitPrice)}
                                <span className="text-xs font-normal text-[#52525B]"> / unit</span>
                              </p>
                              <p className="text-[11px] text-[#52525B] tabular-nums">
                                MOQ {product.minOrderQty} · {product.leadTimeDays}d
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(product)}
                                className={`flex-1 py-2 px-3 ${meta.btnClass} text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap`}
                              >
                                Order / Configure
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestCustomItemQuote(cat, product.name)}
                                className="py-2 px-3 bg-white border border-[#D4D4D8] text-xs font-semibold text-[#18181B] rounded-lg hover:border-[#2B3087] cursor-pointer whitespace-nowrap"
                              >
                                Quote
                              </button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                )}

                {/* Complete Specialty Lineup Directory for Custom Production */}
                {pillar && (
                  <div className={`bg-white border ${meta.cardHover} rounded-xl overflow-hidden shadow-xs`}>
                    <div className={`h-1 w-full ${meta.topBar}`} />
                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className={`text-xs font-semibold tracking-wide ${meta.accentText}`}>
                          Additional Custom-Made {cat} Items (Click any item for bespoke quote)
                        </h3>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-2">
                        {pillar.items.map((itemLabel) => (
                          <button
                            key={itemLabel}
                            type="button"
                            onClick={() => onRequestCustomItemQuote(cat, itemLabel)}
                            className="text-left text-xs font-medium text-[#18181B] hover:text-[#2B3087] hover:underline underline-offset-4 py-1 flex items-center justify-between gap-1 cursor-pointer group"
                          >
                            <span className="truncate">{itemLabel}</span>
                            <ArrowUpRight className="w-3 h-3 text-[#A1A1AA] group-hover:text-[#F58220] shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
          </motion.div>
        </AnimatePresence>
      </div>

      <ProductConfiguratorModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={onAddToCart}
      />
    </section>
  );
}
