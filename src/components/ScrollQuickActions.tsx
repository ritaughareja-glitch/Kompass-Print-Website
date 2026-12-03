import { ArrowUp, Home } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { AppView } from './Navbar';

interface ScrollQuickActionsProps {
  activeView: AppView;
  onGoHome: () => void;
}

export function ScrollQuickActions({ activeView, onGoHome }: ScrollQuickActionsProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 240);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.94 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 p-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-[#2B3087]/20 shadow-lg"
          aria-label="Quick scroll and navigation controls"
        >
          {activeView !== 'home' && (
            <button
              type="button"
              onClick={onGoHome}
              aria-label="Go to Home page"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#2B3087] text-white text-xs font-semibold hover:bg-[#22266E] active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F58220]"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
          )}
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll back to top"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-gradient-to-r from-[#F58220] to-[#E05D0A] text-white text-xs font-semibold hover:from-[#DF7112] hover:to-[#C84E06] active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2B3087]"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>Up</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
