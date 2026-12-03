import { Menu, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { KompassLogo } from './KompassLogo';

export type AppView = 'home' | 'about' | 'products' | 'portfolio' | 'quote' | 'portal' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onNavigateView: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  isAdmin: boolean;
}

const PRIMARY_NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About Us' },
  { id: 'products', label: 'Products' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'portal', label: 'Client Portal' },
];

export function Navbar({
  activeView,
  onNavigateView,
  cartCount,
  onOpenCart,
  isAdmin,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleGo = (view: AppView) => {
    setMobileOpen(false);
    onNavigateView(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5E3DC]">
      <div className="h-1 w-full bg-gradient-to-r from-[#2B3087] via-[#0EA5E9] via-50% to-[#43AD36]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6 xl:gap-8">
        {/* Zone 1: Clean single-element Kompass Print Logo */}
        <button
          type="button"
          onClick={() => handleGo('home')}
          className="cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B3087] rounded-md shrink-0"
        >
          <KompassLogo variant="compact" animated />
        </button>

        {/* Zone 2: Clean single-line multi-page navigation links with gliding layoutId underline */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-medium text-[#52525B]">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.id)}
                className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#2B3087] font-semibold' : 'hover:text-[#2B3087]'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="kompass-nav-underline"
                    transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#F58220] rounded-full"
                  />
                )}
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => handleGo('admin')}
              className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'admin' ? 'text-[#2B3087] font-semibold' : 'hover:text-[#2B3087]'
              }`}
            >
              <span>Admin</span>
              {activeView === 'admin' && (
                <motion.span
                  layoutId="kompass-nav-underline"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#F58220] rounded-full"
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenCart();
            }}
            className="inline-flex items-center gap-1.5 py-1.5 hover:text-[#2B3087] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-[#F58220]" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleGo('quote')}
            className={`hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-[#F58220] ${
              activeView === 'quote'
                ? 'bg-gradient-to-r from-[#F58220] to-[#E05D0A] text-white'
                : 'bg-gradient-to-r from-[#2B3087] to-[#3B42AC] text-white hover:from-[#22266E] hover:to-[#2B3087]'
            }`}
          >
            Request Quote
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#E5E3DC] bg-white text-[#18181B]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Animated Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden border-t border-[#E5E3DC] bg-white px-4 py-4 space-y-1.5 shadow-sm"
          >
            {PRIMARY_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.id)}
                className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                  activeView === item.id
                    ? 'bg-[#2B3087]/8 text-[#2B3087] font-semibold'
                    : 'text-[#18181B] hover:bg-[#F3F2EE]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleGo('quote')}
              className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                activeView === 'quote'
                  ? 'bg-[#F58220]/10 text-[#C25E07] font-semibold'
                  : 'text-[#18181B] hover:bg-[#F3F2EE]'
              }`}
            >
              Bulk Quote Inquiry
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleGo('admin')}
                className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                  activeView === 'admin'
                    ? 'bg-[#2B3087]/8 text-[#2B3087] font-semibold'
                    : 'text-[#2B3087] hover:bg-[#F3F2EE]'
                }`}
              >
                Admin Console
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenCart();
              }}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#18181B] rounded-lg hover:bg-[#F3F2EE] tabular-nums"
            >
              Shopping Bag ({cartCount})
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
