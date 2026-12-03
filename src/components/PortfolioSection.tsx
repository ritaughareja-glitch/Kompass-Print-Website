import { ArrowUpRight, Layers, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  type PortfolioProject,
  type ServiceCategory,
} from '../data/catalogData';
import { logAnalyticsEvent } from '../lib/firestoreStore';

interface PortfolioSectionProps {
  projects?: PortfolioProject[];
  onRequestSimilarQuote: (project: PortfolioProject) => void;
}

const CATEGORIES: ('All' | ServiceCategory)[] = ['All', 'Printing', 'Branding', 'Gifting'];

const CATEGORY_TEXT_COLOR: Record<ServiceCategory, string> = {
  Printing: 'text-[#2B3087]',
  Branding: 'text-[#C25E07]',
  Gifting: 'text-[#2E7D24]',
};

const CATEGORY_TAB_ACTIVE: Record<'All' | ServiceCategory, string> = {
  All: 'bg-[#18181B]',
  Printing: 'bg-[#2B3087]',
  Branding: 'bg-[#E0680B]',
  Gifting: 'bg-[#2A7D20]',
};

const CATEGORY_TOP_BAR: Record<ServiceCategory, string> = {
  Printing: 'bg-gradient-to-r from-[#2B3087] to-[#0EA5E9]',
  Branding: 'bg-gradient-to-r from-[#D95B08] to-[#F58220]',
  Gifting: 'bg-gradient-to-r from-[#22761A] to-[#43AD36]',
};

const CATEGORY_BORDER_TINT: Record<ServiceCategory, string> = {
  Printing: 'border-[#2B3087]/20 hover:border-[#2B3087]/60',
  Branding: 'border-[#F58220]/30 hover:border-[#E0680B]/70',
  Gifting: 'border-[#43AD36]/30 hover:border-[#2A7D20]/70',
};

const CATEGORY_FOOTER_TINT: Record<ServiceCategory, string> = {
  Printing: 'bg-[#2B3087]/[0.04]',
  Branding: 'bg-[#F58220]/[0.06]',
  Gifting: 'bg-[#43AD36]/[0.06]',
};

export function PortfolioSection({
  projects = DEFAULT_SITE_CONTENT.portfolioProjects,
  onRequestSimilarQuote,
}: PortfolioSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ServiceCategory>('All');
  const [activeProject, setActiveProject] = useState<PortfolioProject | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const visibleProjects =
    selectedCategory === 'All'
      ? projects
      : projects.filter((p) => p.category === selectedCategory);

  const handleOpenProject = (project: PortfolioProject) => {
    setActiveProject(project);
    void logAnalyticsEvent('portfolio_view', project.category);
  };

  return (
    <section
      id="portfolio"
      className="py-14 sm:py-20 border-t border-[#E5E3DC] bg-gradient-to-br from-[#FFF9F2] via-white to-[#EEF2FF]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#C95206]">
              Selected Production Work
            </p>
            <h1
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B]"
              style={{ textWrap: 'balance' }}
            >
              Crafted across commercial print, structural branding, and executive gifting
            </h1>
            <p className="text-base text-[#52525B] leading-relaxed">
              Explore finished client runs with material specifications, press finishes, and direct quote requests for custom production.
            </p>
          </div>

          {/* Interactive Color-Coded Service Filter Controls with Gliding Indicator */}
          <div
            role="tablist"
            aria-label="Filter portfolio by service category"
            className="inline-flex items-center gap-1 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-lg self-start"
          >
            {CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`relative px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-white' : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="portfolio-tab-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className={`absolute inset-0 rounded-md shadow-xs ${CATEGORY_TAB_ACTIVE[category]}`}
                    />
                  )}
                  <span className="relative z-10">{category === 'All' ? 'All Work' : category}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Responsive Animated Portfolio Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedCategory}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7"
          >
            {visibleProjects.map((project, index) => (
              <motion.article
                key={project.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: index * 0.04, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -4 }}
                className={`group bg-white border ${CATEGORY_BORDER_TINT[project.category]} rounded-xl overflow-hidden flex flex-col transition-all shadow-xs hover:shadow-md`}
              >
                <div className={`h-1.5 w-full ${CATEGORY_TOP_BAR[project.category]}`} />
                <button
                  type="button"
                  onClick={() => handleOpenProject(project)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEAE4] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B3087]"
                >
                  {!failedImages[project.id] ? (
                    <img
                      src={project.imageUrl}
                      alt={`${project.title} — ${project.category} project for ${project.client}`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [project.id]: true }))
                      }
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F3F2EE] to-[#E5E3DC]">
                      <Layers className="w-8 h-8 text-[#52525B] mb-2" />
                      <span className="font-display text-sm font-semibold text-[#18181B]">
                        {project.title}
                      </span>
                    </div>
                  )}
                </button>

                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#52525B]">
                      <span className={`font-semibold ${CATEGORY_TEXT_COLOR[project.category]}`}>
                        {project.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{project.client}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{project.runVolume}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#18181B] leading-snug">
                      {project.title}
                    </h3>
                    <p className="text-sm text-[#52525B] leading-relaxed line-clamp-2">
                      {project.summary}
                    </p>
                  </div>
                </div>

                <div className={`px-6 py-3.5 border-t border-[#E5E3DC] ${CATEGORY_FOOTER_TINT[project.category]} flex items-center justify-between gap-4`}>
                  <button
                    type="button"
                    onClick={() => handleOpenProject(project)}
                    className="text-xs font-semibold text-[#2B3087] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Inspect Specs
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestSimilarQuote(project)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C25E07] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Quote Similar</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.article>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Animated Project Detail Lightbox Modal with Dedicated Lead Generation CTA */}
      <AnimatePresence>
        {activeProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
            onClick={() => setActiveProject(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-[#E5E3DC] rounded-2xl max-w-4xl w-full overflow-hidden shadow-xl my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 bg-[#F3F2EE] aspect-[4/3] lg:aspect-auto">
                  {!failedImages[activeProject.id] ? (
                    <img
                      src={activeProject.imageUrl}
                      alt={activeProject.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full min-h-64 flex items-center justify-center p-8">
                      <span className="font-display text-lg font-semibold text-[#18181B]">
                        {activeProject.title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-2 text-xs text-[#52525B]">
                        <span className={`font-semibold ${CATEGORY_TEXT_COLOR[activeProject.category]}`}>
                          {activeProject.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{activeProject.year}</span>
                      </div>
                      <button
                        type="button"
                        aria-label="Close project details"
                        onClick={() => setActiveProject(null)}
                        className="w-9 h-9 rounded-lg border border-[#E5E3DC] flex items-center justify-center text-[#52525B] hover:text-[#18181B] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <h3
                      id="project-modal-title"
                      className="font-display text-2xl font-bold tracking-tight text-[#18181B]"
                    >
                      {activeProject.title}
                    </h3>
                    <p className="text-sm text-[#52525B] leading-relaxed">
                      {activeProject.summary}
                    </p>

                    <dl className="pt-4 border-t border-[#E5E3DC] space-y-2.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#52525B]">Client</dt>
                        <dd className="font-medium text-[#18181B] text-right">{activeProject.client}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#52525B]">Run Volume</dt>
                        <dd className="font-medium text-[#18181B] text-right tabular-nums">
                          {activeProject.runVolume}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#52525B]">Turnaround</dt>
                        <dd className="font-medium text-[#18181B] text-right tabular-nums">
                          {activeProject.turnaround}
                        </dd>
                      </div>
                      <div className="pt-2 border-t border-[#E5E3DC]">
                        <dt className="text-xs text-[#52525B] mb-1">Materials & Finishes</dt>
                        <dd className="text-xs text-[#18181B] leading-relaxed">
                          {activeProject.materials} · {activeProject.finishes.join(', ')}
                        </dd>
                      </div>
                      <div className="pt-2 border-t border-[#E5E3DC]">
                        <dt className="text-xs text-[#52525B] mb-0.5">Verified Client Outcome</dt>
                        <dd className="text-xs font-semibold text-[#2E7D24]">
                          {activeProject.impactMetric}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const chosen = activeProject;
                      setActiveProject(null);
                      onRequestSimilarQuote(chosen);
                    }}
                    className="w-full py-3 px-5 bg-[#F58220] text-white text-sm font-semibold rounded-lg hover:bg-[#DF7112] transition-colors cursor-pointer"
                  >
                    Request Custom Quote for Similar Project
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
