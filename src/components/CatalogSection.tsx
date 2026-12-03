import { ArrowRight, Package, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { formatInr, type ProductItem, type ServiceCategory } from '../data/catalogData';
import { logAnalyticsEvent } from '../lib/firestoreStore';
import { ProductConfiguratorModal } from './ProductConfiguratorModal';

const CATEGORY_TEXT_COLOR: Record<ServiceCategory, string> = {
  Printing: 'text-[#2B3087]',
  Branding: 'text-[#C25E07]',
  Gifting: 'text-[#2E7D24]',
};

interface NlpMatch {
  productId: string;
  matchReason: string;
  relevanceScore: number;
}

interface CatalogSectionProps {
  products: ProductItem[];
  userPreferences: string[];
  onTogglePreference: (category: string) => void;
  onAddToCart: (product: ProductItem, quantity: number, finish: string) => void;
  onOpenProductsPage?: (category?: 'All' | ServiceCategory) => void;
}

const FILTER_TABS: ('All' | ServiceCategory)[] = ['All', 'Printing', 'Branding', 'Gifting'];

const SAMPLE_PROMPTS = [
  'Executive gift combos with bottle, pen, and diary under ₹1,500',
  'Pre-printed GST invoices, bill books, and hospital doctor files',
  'Full sublimation sports T-shirts, jute bags, and 3D lighting boards',
];

export function CatalogSection({
  products,
  userPreferences,
  onTogglePreference,
  onAddToCart,
  onOpenProductsPage,
}: CatalogSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | ServiceCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpError, setNlpError] = useState<string | null>(null);
  const [nlpSummary, setNlpSummary] = useState<string | null>(null);
  const [nlpIntentTags, setNlpIntentTags] = useState<string[]>([]);
  const [nlpMatches, setNlpMatches] = useState<NlpMatch[] | null>(null);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const handleNlpSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchQuery).trim();
    if (overrideQuery !== undefined) {
      setSearchQuery(overrideQuery);
    }
    if (!q && userPreferences.length === 0) {
      setNlpMatches(null);
      setNlpSummary(null);
      setNlpIntentTags([]);
      setNlpError(null);
      return;
    }

    setNlpLoading(true);
    setNlpError(null);
    void logAnalyticsEvent('nlp_search', categoryFilter);

    try {
      const res = await fetch('/api/search/nlp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          preferences: userPreferences,
          recentlyViewed,
          catalog: activeProducts,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Natural language search is unavailable right now.');
      }
      setNlpSummary(data.summary || null);
      setNlpIntentTags(Array.isArray(data.intentTags) ? data.intentTags : []);
      setNlpMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch (err) {
      setNlpError(err instanceof Error ? err.message : 'Unable to run smart product discovery.');
    } finally {
      setNlpLoading(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setNlpMatches(null);
    setNlpSummary(null);
    setNlpIntentTags([]);
    setNlpError(null);
  };

  const openProductModal = (product: ProductItem) => {
    setSelectedProduct(product);
    setRecentlyViewed((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 5));
  };

  const displayedProducts = useMemo(() => {
    let list = activeProducts;
    if (categoryFilter !== 'All') {
      list = list.filter((p) => p.category === categoryFilter);
    }

    if (nlpMatches && nlpMatches.length > 0) {
      const rankMap = new Map<string, NlpMatch>();
      nlpMatches.forEach((m) => rankMap.set(m.productId, m));
      const matched = list
        .filter((p) => rankMap.has(p.id))
        .sort(
          (a, b) =>
            (rankMap.get(b.id)?.relevanceScore ?? 0) -
            (rankMap.get(a.id)?.relevanceScore ?? 0)
        );
      if (matched.length > 0) return matched;
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.finishes.some((f) => f.toLowerCase().includes(q))
      );
    }
    return list;
  }, [activeProducts, categoryFilter, nlpMatches, searchQuery]);

  const personalizedRecommendations = useMemo(() => {
    const preferred = activeProducts.filter(
      (p) =>
        userPreferences.includes(p.category) ||
        recentlyViewed.includes(p.id)
    );
    return (preferred.length > 0 ? preferred : activeProducts).slice(0, 3);
  }, [activeProducts, userPreferences, recentlyViewed]);

  const matchReasonById = useMemo(() => {
    const map = new Map<string, string>();
    nlpMatches?.forEach((m) => map.set(m.productId, m.matchReason));
    return map;
  }, [nlpMatches]);

  return (
    <section id="catalog" className="py-16 sm:py-24 bg-[#FAFAF8] border-t border-[#E5E3DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Header + Natural Language Search Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-6 space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#2B3087]">
              Production Catalog & Discovery
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B]"
              style={{ textWrap: 'balance' }}
            >
              Order ready-to-brand editions or search by natural language
            </h2>
            <p className="text-base text-[#52525B] leading-relaxed">
              Describe your budget, recipient count, materials, or event goal to surface matched print and gifting runs with volume pricing.
            </p>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleNlpSearch();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Executive welcome kits for 200 staff under ₹1,500"
                  aria-label="Natural language product search"
                  className="w-full h-11 pl-10 pr-9 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] placeholder:text-[#71717A] focus:outline-2 focus:outline-[#2B3087]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={clearSearch}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#52525B] hover:text-[#18181B] p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={nlpLoading}
                className="h-11 px-5 bg-[#2B3087] text-white text-sm font-semibold rounded-lg hover:bg-[#22266E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {nlpLoading ? 'Searching...' : 'Smart Search'}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#52525B]">
              <span>Try:</span>
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => void handleNlpSearch(sample)}
                  className="text-left underline decoration-[#D4D4D8] hover:text-[#1E40AF] hover:decoration-[#1E40AF] transition-colors cursor-pointer"
                >
                  “{sample.slice(0, 44)}...”
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* NLP Intent Summary or Error */}
        {nlpError && (
          <div className="p-4 bg-white border border-[#DC2626]/30 rounded-xl text-sm text-[#DC2626]">
            {nlpError}
          </div>
        )}

        {nlpSummary && (
          <div className="p-5 bg-white border border-[#E5E3DC] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#1E40AF]">
                Natural Language Match Results
                {nlpIntentTags.length > 0 ? ` · ${nlpIntentTags.join(' · ')}` : ''}
              </p>
              <p className="text-sm text-[#18181B]">{nlpSummary}</p>
            </div>
            <button
              type="button"
              onClick={clearSearch}
              className="text-xs font-semibold text-[#52525B] hover:text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        )}

        {/* Personalized Recommendations + Category Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-[#E5E3DC]">
          <div
            role="tablist"
            aria-label="Filter catalog categories"
            className="inline-flex items-center gap-1 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-lg self-start"
          >
            {FILTER_TABS.map((tab) => {
              const isActive = categoryFilter === tab;
              return (
                <button
                  key={tab}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setCategoryFilter(tab)}
                  className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-[#18181B]' : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="catalog-filter-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 bg-white rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab === 'All' ? 'All Products' : tab}</span>
                </button>
              );
            })}
          </div>

          {/* Interactive Customer Preference Tuner */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#52525B]" />
            <span>Personalize by interest:</span>
            {(['Printing', 'Branding', 'Gifting'] as const).map((pref) => {
              const active = userPreferences.includes(pref);
              const activeCls =
                pref === 'Printing'
                  ? 'bg-[#2B3087] text-white border-[#2B3087]'
                  : pref === 'Branding'
                    ? 'bg-[#F58220] text-white border-[#F58220]'
                    : 'bg-[#43AD36] text-white border-[#43AD36]';
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => onTogglePreference(pref)}
                  className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? activeCls
                      : 'bg-white text-[#52525B] border-[#E5E3DC] hover:text-[#18181B]'
                  }`}
                >
                  {pref}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {displayedProducts.length === 0 ? (
          <div className="p-12 bg-white border border-[#E5E3DC] rounded-xl text-center space-y-3">
            <p className="font-display text-lg font-semibold text-[#18181B]">
              No matching catalog editions found
            </p>
            <p className="text-sm text-[#52525B]">
              Clear your search filter or submit a custom bulk quote request below for bespoke fabrication.
            </p>
            <button
              type="button"
              onClick={clearSearch}
              className="px-4 py-2 text-xs font-semibold bg-[#2B3087] text-white rounded-lg cursor-pointer"
            >
              Show Full Catalog
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={categoryFilter}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7"
            >
              {displayedProducts.map((product, index) => {
                const reason = matchReasonById.get(product.id);
                const lowStock = product.stockQty <= product.reorderThreshold;
                return (
                  <motion.article
                    key={product.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: index * 0.035, ease: [0.16, 1, 0.3, 1] }}
                    whileHover={{ y: -4 }}
                    className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#2B3087]/35 transition-colors"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => openProductModal(product)}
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
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Package className="w-8 h-8 text-[#52525B]" />
                          </div>
                        )}
                      </button>

                      <div className="p-6 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#52525B]">
                          <span>
                            <span className={`font-semibold ${CATEGORY_TEXT_COLOR[product.category]}`}>
                              {product.category}
                            </span>
                            {' · '}
                            <span className="font-mono-tabular">{product.sku}</span>
                          </span>
                          <span className={lowStock ? 'text-[#C25E07] font-medium' : 'text-[#2E7D24] font-medium'}>
                            {lowStock ? 'Limited Stock' : 'In Stock'}
                          </span>
                        </div>

                        <h3 className="font-display text-lg font-semibold text-[#18181B]">
                          {product.name}
                        </h3>

                        <p className="text-sm text-[#52525B] leading-relaxed line-clamp-2">
                          {reason || product.description}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-3 border-t border-[#E5E3DC] flex items-center justify-between gap-4">
                      <div>
                        <p className="text-base font-bold text-[#18181B] tabular-nums">
                          {formatInr(product.unitPrice)}
                          <span className="text-xs font-normal text-[#52525B]"> / unit</span>
                        </p>
                        <p className="text-xs text-[#52525B] tabular-nums">
                          MOQ {product.minOrderQty} · {product.leadTimeDays}d lead
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openProductModal(product)}
                        className="px-4 py-2 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#F58220] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Configure & Order
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          </AnimatePresence>
        )}

        {onOpenProductsPage && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => onOpenProductsPage(categoryFilter)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-[#2B3087]/30 text-xs font-semibold text-[#2B3087] rounded-lg hover:bg-[#2B3087] hover:text-white transition-colors cursor-pointer"
            >
              <span>Open Individual Products Page by Category</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Personalized Recommendations Strip */}
        <div className="pt-8 border-t border-[#E5E3DC] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-lg font-semibold text-[#18181B]">
              Recommended for your brand program
            </h3>
            <span className="text-xs text-[#52525B]">
              {userPreferences.length > 0
                ? `Tailored to ${userPreferences.join(' · ')}`
                : 'Based on top enterprise reorders'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {personalizedRecommendations.map((item) => (
              <button
                key={`rec-${item.id}`}
                type="button"
                onClick={() => openProductModal(item)}
                className="text-left p-4 bg-white border border-[#E5E3DC] rounded-xl hover:border-[#1E40AF] transition-colors flex items-center gap-4 cursor-pointer"
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-lg object-cover shrink-0 bg-[#F3F2EE]"
                />
                <div className="min-w-0">
                  <p className={`text-xs font-medium ${CATEGORY_TEXT_COLOR[item.category]}`}>{item.category}</p>
                  <p className="text-sm font-semibold text-[#18181B] truncate">{item.name}</p>
                  <p className="text-xs text-[#52525B] tabular-nums">
                    From {formatInr(item.unitPrice)} · MOQ {item.minOrderQty}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <ProductConfiguratorModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={onAddToCart}
      />
    </section>
  );
}
