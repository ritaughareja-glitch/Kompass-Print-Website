import { ArrowRight, Check } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  DEFAULT_SITE_CONTENT,
  type PortfolioProject,
  type ProductItem,
  type ServiceCategory,
  type SiteContent,
} from './data/catalogData';
import { ADMIN_EMAIL, auth, testConnection } from './lib/firebase';
import { logAnalyticsEvent, subscribeProducts, subscribeSiteContent } from './lib/firestoreStore';
import { AboutUsPage } from './components/AboutUsPage';
import { BulkInquirySection } from './components/BulkInquirySection';
import { CartCheckoutDrawer, type CartItem } from './components/CartCheckoutDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KompassLogo } from './components/KompassLogo';
import { Navbar, type AppView } from './components/Navbar';
import { PortfolioSection } from './components/PortfolioSection';
import { ProductConfiguratorModal } from './components/ProductConfiguratorModal';
import { ProductsPage } from './components/ProductsPage';
import { ScrollQuickActions } from './components/ScrollQuickActions';
import { ServicesAndIndustries } from './components/ServicesAndIndustries';
import { SwipingProductBanner } from './components/SwipingProductBanner';

const ClientPortal = lazy(() =>
  import('./components/ClientPortal').then((m) => ({ default: m.ClientPortal }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

const VIEW_TO_PATH: Record<AppView, string> = {
  home: '/',
  about: '/about',
  products: '/products',
  portfolio: '/portfolio',
  quote: '/quote',
  portal: '/portal',
  admin: '/admin',
};

function pathToView(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/about':
      return 'about';
    case '/products':
      return 'products';
    case '/portfolio':
      return 'portfolio';
    case '/quote':
      return 'quote';
    case '/portal':
      return 'portal';
    case '/admin':
      return 'admin';
    default:
      return 'home';
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? pathToView(window.location.pathname) : 'home'
  );
  const [productsCategory, setProductsCategory] = useState<'All' | ServiceCategory>('All');
  const [quickConfigProduct, setQuickConfigProduct] = useState<ProductItem | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [twoFactorVerified, setTwoFactorVerified] = useState(false);

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [preselectedProject, setPreselectedProject] = useState<PortfolioProject | null>(null);
  const [preselectedServiceItem, setPreselectedServiceItem] = useState<{
    category: ServiceCategory;
    label: string;
  } | null>(null);
  const [preselectedIndustry, setPreselectedIndustry] = useState<string | null>(null);
  const [userPreferences, setUserPreferences] = useState<string[]>(['Gifting', 'Printing']);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [routePulseKey, setRoutePulseKey] = useState(0);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const navigateTo = useCallback(
    (view: AppView, options?: { category?: 'All' | ServiceCategory; skipPush?: boolean }) => {
      if (view === 'products') {
        setProductsCategory(options?.category ?? 'All');
      }
      setActiveView(view);
      setRoutePulseKey((k) => k + 1);

      if (!options?.skipPush && typeof window !== 'undefined') {
        const targetPath = VIEW_TO_PATH[view];
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ view }, '', targetPath);
        }
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  useEffect(() => {
    void testConnection();
    void logAnalyticsEvent('page_view', 'Storefront');

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setTwoFactorVerified(false);
      }
    });
    const unsubProducts = subscribeProducts(setProducts);
    const unsubSiteContent = subscribeSiteContent(setSiteContent);

    const handlePopState = () => {
      const nextView = pathToView(window.location.pathname);
      setActiveView(nextView);
      setRoutePulseKey((k) => k + 1);
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      unsubAuth();
      unsubProducts();
      unsubSiteContent();
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3200);
  };

  const handleExploreCategory = (category: 'All' | ServiceCategory = 'All') => {
    navigateTo('products', { category });
  };

  const handleRequestSimilarQuote = (project: PortfolioProject) => {
    setPreselectedServiceItem(null);
    setPreselectedProject(project);
    navigateTo('quote');
  };

  const handleSelectServiceItem = (category: ServiceCategory, label: string) => {
    setPreselectedProject(null);
    setPreselectedServiceItem({ category, label });
    navigateTo('quote');
  };

  const handleSelectIndustry = (industry: string) => {
    setPreselectedIndustry(industry);
    navigateTo('quote');
  };

  const handleTogglePreference = (category: string) => {
    setUserPreferences((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]
    );
  };

  const handleAddToCart = (product: ProductItem, quantity: number, finish: string) => {
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.product.id === product.id && i.finish === finish
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + quantity };
        return updated;
      }
      return [...prev, { product, quantity, finish }];
    });
    void logAnalyticsEvent('add_to_cart', product.category, product.unitPrice * quantity);
    setCartOpen(true);
    showToast(`Added ${quantity}× ${product.name} to your bag`);
  };

  const handleUpdateCartQty = (productId: string, finish: string, nextQty: number) => {
    setCartItems((prev) =>
      prev.map((i) =>
        i.product.id === productId && i.finish === finish ? { ...i, quantity: nextQty } : i
      )
    );
  };

  const handleRemoveCartItem = (productId: string, finish: string) => {
    setCartItems((prev) =>
      prev.filter((i) => !(i.product.id === productId && i.finish === finish))
    );
  };

  const cartUnitCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-[#18181B]">
          <Navbar
            activeView={activeView}
            onNavigateView={(view) => navigateTo(view)}
            cartCount={cartUnitCount}
            onOpenCart={() => setCartOpen(true)}
            isAdmin={isAdmin}
          />

          {/* Subtle Route-Change Tricolor Accent Bar */}
          <motion.div
            key={routePulseKey}
            initial={{ scaleX: 0, opacity: 0.9 }}
            animate={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: 'left' }}
            className="fixed top-[68px] left-0 right-0 z-30 h-0.5 bg-gradient-to-r from-[#2B3087] via-[#F58220] to-[#43AD36] pointer-events-none"
          />

          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed bottom-20 right-5 z-50 bg-[#18181B] text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-[#43AD36]" />
              <span>{toastMessage}</span>
            </motion.div>
          )}

          <main className="flex-1 overflow-x-clip">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeView === 'home' && (
                  <>
                    <SwipingProductBanner
                      products={products}
                      banners={siteContent.banners}
                      featuredProductsKicker={siteContent.home.featuredProductsKicker}
                      featuredProductsTitle={siteContent.home.featuredProductsTitle}
                      proofStats={siteContent.home.proofStats}
                      onExploreCategory={(cat) => handleExploreCategory(cat)}
                      onRequestQuote={() => navigateTo('quote')}
                      onQuickConfigureProduct={(product) => setQuickConfigProduct(product)}
                    />

                    {/* Vibrant CMYK Marquee Divider */}
                    <div className="border-y border-[#2B3087]/20 bg-gradient-to-r from-[#1E236D] via-[#2B3087] to-[#0F766E] text-white py-3.5 overflow-hidden">
                      <div className="flex w-max animate-kompass-marquee whitespace-nowrap text-xs font-semibold tracking-wide">
                        {[0, 1].map((dup) => (
                          <div key={dup} className="flex items-center gap-8 pr-8">
                            {siteContent.home.marqueeItems.map((itemText, mIdx) => (
                              <span key={`${dup}-${mIdx}`} className="inline-flex items-center gap-8">
                                <span>{itemText}</span>
                                <span
                                  className={mIdx % 2 === 0 ? 'text-[#F58220]' : 'text-[#43AD36]'}
                                  aria-hidden="true"
                                >
                                  ·
                                </span>
                              </span>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>

                    <ServicesAndIndustries
                      servicePillars={siteContent.servicePillars}
                      industriesServed={siteContent.industriesServed}
                      homeCopy={siteContent.home}
                      onSelectServiceItem={handleSelectServiceItem}
                      onSelectIndustry={handleSelectIndustry}
                      onExploreCategory={(cat) => handleExploreCategory(cat)}
                    />

                    {/* Vibrant Featured Case Studies & Page Conversion Band */}
                    <section className="py-16 sm:py-20 bg-gradient-to-br from-[#FFF9F2] via-white to-[#F0F4FF] border-t border-[#E5E3DC]">
                      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                          <div className="max-w-2xl space-y-2">
                            <p className="text-xs font-semibold tracking-wide text-[#C25E07]">
                              {siteContent.home.caseStudiesKicker}
                            </p>
                            <h2
                              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B]"
                              style={{ textWrap: 'balance' }}
                            >
                              {siteContent.home.caseStudiesHeading}
                            </h2>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => navigateTo('portfolio')}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-[#2B3087] to-[#3B42AC] text-white text-xs font-semibold rounded-lg hover:from-[#22266E] hover:to-[#2B3087] transition-all cursor-pointer whitespace-nowrap shadow-xs"
                            >
                              <span>View Full Portfolio</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => navigateTo('about')}
                              className="px-4 py-2.5 bg-white border border-[#F58220]/40 hover:bg-[#F58220] hover:text-white text-xs font-semibold text-[#C25E07] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              About {siteContent.company.name}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
                          {siteContent.portfolioProjects.slice(0, 3).map((project) => {
                            const barCls =
                              project.category === 'Printing'
                                ? 'bg-[#2B3087]'
                                : project.category === 'Branding'
                                  ? 'bg-[#F58220]'
                                  : 'bg-[#43AD36]';
                            const labelCls =
                              project.category === 'Printing'
                                ? 'text-[#2B3087]'
                                : project.category === 'Branding'
                                  ? 'text-[#C25E07]'
                                  : 'text-[#2E7D24]';
                            return (
                              <motion.div
                                key={`home-feat-${project.id}`}
                                whileHover={{ y: -4 }}
                                transition={{ duration: 0.18 }}
                                className="bg-white border border-[#E5E3DC] hover:border-[#2B3087]/40 rounded-xl overflow-hidden flex flex-col justify-between shadow-xs"
                              >
                                <div>
                                  <div className={`h-1.5 w-full ${barCls}`} />
                                  <button
                                    type="button"
                                    onClick={() => navigateTo('portfolio')}
                                    className="aspect-[4/3] w-full bg-[#ECEAE4] overflow-hidden block cursor-pointer"
                                  >
                                    <img
                                      src={project.imageUrl}
                                      alt={project.title}
                                      loading="lazy"
                                      decoding="async"
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                                    />
                                  </button>
                                </div>
                                <div className="p-5 space-y-2">
                                  <p className="text-xs text-[#52525B]">
                                    <span className={`font-semibold ${labelCls}`}>{project.category}</span>
                                    {' · '}
                                    <span>{project.client}</span>
                                  </p>
                                  <h3 className="font-display text-base font-bold text-[#18181B]">
                                    {project.title}
                                  </h3>
                                  <p className="text-xs text-[#2E7D24] font-semibold">
                                    {project.impactMetric}
                                  </p>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  </>
                )}

                {activeView === 'about' && (
                  <AboutUsPage
                    about={siteContent.about}
                    company={siteContent.company}
                    industriesServed={siteContent.industriesServed}
                    proofStats={siteContent.home.proofStats}
                    onExploreProducts={(cat) => handleExploreCategory(cat ?? 'All')}
                    onSelectIndustry={handleSelectIndustry}
                    onRequestQuote={() => navigateTo('quote')}
                  />
                )}

                {activeView === 'products' && (
                  <ProductsPage
                    products={products}
                    servicePillars={siteContent.servicePillars}
                    initialCategory={productsCategory}
                    onSelectCategoryTab={setProductsCategory}
                    onAddToCart={handleAddToCart}
                    onRequestCustomItemQuote={handleSelectServiceItem}
                    onOpenCart={() => setCartOpen(true)}
                    cartCount={cartUnitCount}
                  />
                )}

                {activeView === 'portfolio' && (
                  <PortfolioSection
                    projects={siteContent.portfolioProjects}
                    onRequestSimilarQuote={handleRequestSimilarQuote}
                  />
                )}

                {activeView === 'quote' && (
                  <BulkInquirySection
                    company={siteContent.company}
                    industriesServed={siteContent.industriesServed}
                    preselectedProject={preselectedProject}
                    preselectedServiceItem={preselectedServiceItem}
                    preselectedIndustry={preselectedIndustry}
                    onClearPreselected={() => {
                      setPreselectedProject(null);
                      setPreselectedServiceItem(null);
                      setPreselectedIndustry(null);
                    }}
                  />
                )}

                {activeView === 'portal' && (
                  <Suspense
                    fallback={
                      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#52525B]">
                        Loading Client Portal...
                      </div>
                    }
                  >
                    <ClientPortal
                      user={user}
                      authReady={authReady}
                      isAdmin={isAdmin}
                      twoFactorVerified={twoFactorVerified}
                      onMarkTwoFactorVerified={() => setTwoFactorVerified(true)}
                      onOpenAdmin={() => navigateTo('admin')}
                      userPreferences={userPreferences}
                      onTogglePreference={handleTogglePreference}
                    />
                  </Suspense>
                )}

                {activeView === 'admin' && (
                  <Suspense
                    fallback={
                      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#52525B]">
                        Loading Admin Command Center...
                      </div>
                    }
                  >
                    <AdminDashboard
                      products={products}
                      siteContent={siteContent}
                      isAdmin={isAdmin}
                      onBackToPortal={() => navigateTo('portal')}
                    />
                  </Suspense>
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          <ScrollQuickActions
            activeView={activeView}
            onGoHome={() => navigateTo('home')}
          />

          <ProductConfiguratorModal
            product={quickConfigProduct}
            onClose={() => setQuickConfigProduct(null)}
            onAddToCart={handleAddToCart}
          />

          <CartCheckoutDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cartItems}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={() => setCartItems([])}
            user={user}
            onOpenPortal={() => navigateTo('portal')}
          />

          {/* Vibrant Deep Indigo Footer with Brand Tricolor Accent */}
          <footer className="bg-[#171A4E] text-white/85">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#2B3087] via-[#F58220] to-[#43AD36]" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <KompassLogo variant="full" animated className="scale-90 origin-left" />
                <div className="space-y-1">
                  <p className="font-semibold text-white text-sm">{siteContent.company.name}</p>
                  <p className="text-white/80">{siteContent.company.tagline}</p>
                  <p className="text-white/75">{siteContent.company.address}</p>
                  <p className="text-[#FDBA74] font-medium">
                    {siteContent.company.email}
                    {siteContent.company.phone ? ` · ${siteContent.company.phone}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-5 sm:gap-6 text-white/90">
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="hover:text-[#FDBA74] transition-colors cursor-pointer"
                >
                  Home
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('about')}
                  className="hover:text-[#FDBA74] transition-colors cursor-pointer"
                >
                  About Us
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('products')}
                  className="hover:text-[#FDBA74] transition-colors cursor-pointer"
                >
                  Products
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('portfolio')}
                  className="hover:text-[#FDBA74] transition-colors cursor-pointer"
                >
                  Portfolio
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('quote')}
                  className="hover:text-[#FDBA74] transition-colors cursor-pointer"
                >
                  Bulk Quotes
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('portal')}
                  className="hover:text-[#FDBA74] transition-colors cursor-pointer"
                >
                  Client Portal
                </button>
                <span className="text-white/60">© {new Date().getFullYear()} Kompass Print</span>
              </div>
            </div>
          </footer>
        </div>
      </MotionConfig>
    </ErrorBoundary>
  );
}
