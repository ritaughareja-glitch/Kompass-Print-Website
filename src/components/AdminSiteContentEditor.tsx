import {
  Building2,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  STUDIO_IMAGE_PRESETS,
  type BannerSlide,
  type PortfolioProject,
  type ServiceCategory,
  type SiteContent,
} from '../data/catalogData';
import { auth } from '../lib/firebase';
import { saveSiteContentToFirestore } from '../lib/firestoreStore';

interface AdminSiteContentEditorProps {
  siteContent: SiteContent;
  onFeedback: (msg: string) => void;
}

type CmsSectionTab = 'banners' | 'home' | 'about' | 'services' | 'portfolio' | 'company';

export function AdminSiteContentEditor({
  siteContent,
  onFeedback,
}: AdminSiteContentEditorProps) {
  const [section, setSection] = useState<CmsSectionTab>('banners');
  const [draft, setDraft] = useState<SiteContent>(siteContent);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setDraft(siteContent);
    }
  }, [siteContent, dirty]);

  const patchDraft = (updater: (prev: SiteContent) => SiteContent) => {
    setDirty(true);
    setDraft(updater);
  };

  const uploadAdminImage = async (
    file: File,
    uploadKey: string,
    onSuccess: (imageUrl: string) => void
  ) => {
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type.toLowerCase())) {
      setErrorMsg('Please upload a PNG, JPG, or WEBP image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Image size must be 4 MB or smaller.');
      return;
    }

    setUploadingKey(uploadKey);
    setErrorMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Administrator session expired. Please sign in again.');
      }
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload-product-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          dataBase64,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Failed to upload image.');
      }
      onSuccess(data.imageUrl);
      onFeedback(`Uploaded image "${file.name}". Click "Save All Changes" to publish.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveSiteContentToFirestore(draft);
      setDirty(false);
      onFeedback('All Home, About Us, Services, Portfolio, and Contact changes are now live.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save site content.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveSiteContentToFirestore(DEFAULT_SITE_CONTENT);
      setDraft(DEFAULT_SITE_CONTENT);
      setDirty(false);
      setConfirmReset(false);
      onFeedback('Restored all website text, banners, and sections to default values.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to restore default content.');
    } finally {
      setSaving(false);
    }
  };

  const updateBanner = (idx: number, patch: Partial<BannerSlide>) => {
    patchDraft((prev) => ({
      ...prev,
      banners: prev.banners.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const addBanner = () => {
    if (draft.banners.length >= 6) return;
    patchDraft((prev) => ({
      ...prev,
      banners: [
        ...prev.banners,
        {
          id: `banner_custom_${Date.now().toString(36)}`,
          category: 'Printing',
          kicker: 'New Collection · Kompass Print Jaipur',
          headline: 'Custom bulk printing, signage & executive gifting',
          subheadline: 'Edit this banner headline, description, and image to feature new promotions.',
          ctaLabel: 'Browse Products',
          highlightStats: ['Custom Specs', 'INR Tiered Pricing', 'Pan-India Dispatch'],
          imageUrl: STUDIO_IMAGE_PRESETS[0].imageUrl,
          accentHex: '#2B3087',
        },
      ],
    }));
  };

  const removeBanner = (idx: number) => {
    if (draft.banners.length <= 1) return;
    patchDraft((prev) => ({
      ...prev,
      banners: prev.banners.filter((_, i) => i !== idx),
    }));
  };

  const updatePortfolioProject = (idx: number, patch: Partial<PortfolioProject>) => {
    patchDraft((prev) => ({
      ...prev,
      portfolioProjects: prev.portfolioProjects.map((p, i) =>
        i === idx ? { ...p, ...patch } : p
      ),
    }));
  };

  const addPortfolioProject = () => {
    if (draft.portfolioProjects.length >= 16) return;
    patchDraft((prev) => ({
      ...prev,
      portfolioProjects: [
        ...prev.portfolioProjects,
        {
          id: `proj_${Date.now().toString(36)}`,
          title: 'New Client Production Project',
          client: 'Enterprise Client',
          category: 'Printing',
          year: String(new Date().getFullYear()),
          runVolume: '1,000 units',
          turnaround: '7 business days',
          materials: 'Premium coated stock & custom finishing',
          finishes: ['Offset CMYK', 'Matte Lamination'],
          summary: 'Describe the client requirements, materials, and production finish.',
          impactMetric: '100% on-schedule delivery',
          imageUrl: STUDIO_IMAGE_PRESETS[0].imageUrl,
        },
      ],
    }));
  };

  const removePortfolioProject = (idx: number) => {
    if (draft.portfolioProjects.length <= 1) return;
    patchDraft((prev) => ({
      ...prev,
      portfolioProjects: prev.portfolioProjects.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Top Sticky Action Bar */}
      <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-bold text-[#18181B]">
              Website Content & Page Editor (Live CMS)
            </h2>
            {dirty && (
              <span className="text-[11px] font-semibold text-[#C25E07]">
                · Unsaved Edits
              </span>
            )}
          </div>
          <p className="text-xs text-[#52525B]">
            Edit Home banners, headlines, About Us page, Services, Industries, Portfolio case studies, and company contact details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <div className="inline-flex items-center gap-2 p-1 bg-[#FFF4EA] border border-[#F58220]/40 rounded-lg">
              <span className="text-xs font-medium text-[#18181B] px-2">Restore defaults?</span>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleResetDefaults()}
                className="px-3 py-1.5 bg-[#DC2626] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#FAF9F5] border border-[#E5E3DC] hover:border-[#2B3087] text-xs font-semibold text-[#18181B] rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#2B3087] to-[#3B42AC] hover:from-[#1E236D] hover:to-[#2B3087] disabled:opacity-60 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Publishing...' : 'Save All Changes to Live Site'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-white border border-[#DC2626]/40 rounded-xl text-xs font-medium text-[#DC2626]">
          {errorMsg}
        </div>
      )}

      {/* CMS Section Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1.5 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-xl">
        {[
          { id: 'banners', label: `Home Banners (${draft.banners.length})`, icon: Sparkles },
          { id: 'home', label: 'Home Headings & Stats', icon: LayoutGrid },
          { id: 'about', label: 'About Us Page', icon: FileText },
          { id: 'services', label: 'Services & Industries', icon: CheckCircle2 },
          { id: 'portfolio', label: `Portfolio (${draft.portfolioProjects.length})`, icon: ImageIcon },
          { id: 'company', label: 'Contact & Footer', icon: Building2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id as CmsSectionTab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F58220] text-white shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: HOME BANNERS */}
      {section === 'banners' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-[#52525B]">
              Customize the swiping hero banner slides at the top of the Home page (1 to 6 slides).
            </p>
            {draft.banners.length < 6 && (
              <button
                type="button"
                onClick={addBanner}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#1E236D] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Banner Slide</span>
              </button>
            )}
          </div>

          <div className="space-y-5">
            {draft.banners.map((slide, idx) => (
              <div
                key={slide.id}
                className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden shadow-xs"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: slide.accentHex || '#2B3087' }}
                />
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-display text-base font-bold text-[#18181B]">
                      Slide {String(idx + 1).padStart(2, '0')} · {slide.category}
                    </h3>
                    {draft.banners.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeBanner(idx)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-4 space-y-3">
                      <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-[#F3F2EE] border border-[#E5E3DC]">
                        <img
                          src={slide.imageUrl}
                          alt={slide.headline}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#1E236D] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {uploadingKey === `banner_${idx}` ? 'Uploading...' : 'Upload Image'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) {
                                void uploadAdminImage(file, `banner_${idx}`, (url) =>
                                  updateBanner(idx, { imageUrl: url })
                                );
                              }
                            }}
                          />
                        </label>
                        <select
                          aria-label={`Choose preset photo for slide ${idx + 1}`}
                          value=""
                          onChange={(e) => {
                            if (e.target.value) updateBanner(idx, { imageUrl: e.target.value });
                          }}
                          className="h-8 px-2 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs text-[#18181B]"
                        >
                          <option value="">Studio Presets...</option>
                          {STUDIO_IMAGE_PRESETS.map((preset) => (
                            <option key={preset.imageUrl} value={preset.imageUrl}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        value={slide.imageUrl}
                        onChange={(e) => updateBanner(idx, { imageUrl: e.target.value })}
                        placeholder="Image URL"
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs text-[#18181B]"
                      />
                    </div>

                    <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#52525B]">
                          Division Category
                        </label>
                        <select
                          value={slide.category}
                          onChange={(e) => {
                            const cat = e.target.value as ServiceCategory;
                            const hex =
                              cat === 'Branding'
                                ? '#F58220'
                                : cat === 'Gifting'
                                  ? '#43AD36'
                                  : '#2B3087';
                            updateBanner(idx, { category: cat, accentHex: hex });
                          }}
                          className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-medium text-[#18181B]"
                        >
                          <option value="Printing">Printing</option>
                          <option value="Branding">Branding</option>
                          <option value="Gifting">Gifting</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#52525B]">
                          Button Label
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={slide.ctaLabel}
                          onChange={(e) => updateBanner(idx, { ctaLabel: e.target.value })}
                          className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs text-[#18181B]"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[11px] font-semibold text-[#52525B]">
                          Kicker Tagline
                        </label>
                        <input
                          type="text"
                          maxLength={140}
                          value={slide.kicker}
                          onChange={(e) => updateBanner(idx, { kicker: e.target.value })}
                          className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs text-[#18181B]"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[11px] font-semibold text-[#52525B]">
                          Banner Headline
                        </label>
                        <input
                          type="text"
                          maxLength={240}
                          value={slide.headline}
                          onChange={(e) => updateBanner(idx, { headline: e.target.value })}
                          className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-semibold text-[#18181B]"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[11px] font-semibold text-[#52525B]">
                          Subheadline Description
                        </label>
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={slide.subheadline}
                          onChange={(e) => updateBanner(idx, { subheadline: e.target.value })}
                          className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs text-[#18181B]"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[11px] font-semibold text-[#52525B]">
                          3 Highlight Specs (comma separated)
                        </label>
                        <input
                          type="text"
                          value={slide.highlightStats.join(', ')}
                          onChange={(e) =>
                            updateBanner(idx, {
                              highlightStats: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .slice(0, 4),
                            })
                          }
                          className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs text-[#18181B]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 2: HOME HEADINGS, KPI STATS & MARQUEE */}
      {section === 'home' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#18181B]">
              Home Section Headings
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  Featured Products Kicker
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.home.featuredProductsKicker}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      home: { ...p.home, featuredProductsKicker: e.target.value },
                    }))
                  }
                  className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  Featured Products Title
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={draft.home.featuredProductsTitle}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      home: { ...p.home, featuredProductsTitle: e.target.value },
                    }))
                  }
                  className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  Services Section Heading
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={draft.home.servicesHeading}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      home: { ...p.home, servicesHeading: e.target.value },
                    }))
                  }
                  className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  Services Section Subheading
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={draft.home.servicesSubheading}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      home: { ...p.home, servicesSubheading: e.target.value },
                    }))
                  }
                  className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  Industries Section Heading
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={draft.home.industriesHeading}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      home: { ...p.home, industriesHeading: e.target.value },
                    }))
                  }
                  className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  Case Studies Heading
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={draft.home.caseStudiesHeading}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      home: { ...p.home, caseStudiesHeading: e.target.value },
                    }))
                  }
                  className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#18181B]">
                4 Proof Stat Cards (Home & About Us)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {draft.home.proofStats.map((stat, idx) => (
                  <div key={idx} className="p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg space-y-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={stat.value}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          home: {
                            ...p.home,
                            proofStats: p.home.proofStats.map((s, i) =>
                              i === idx ? { ...s, value: e.target.value } : s
                            ),
                          },
                        }))
                      }
                      className="w-full h-9 px-2.5 bg-white border border-[#E5E3DC] rounded-md text-xs font-bold"
                      placeholder="Stat Value"
                    />
                    <input
                      type="text"
                      maxLength={180}
                      value={stat.label}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          home: {
                            ...p.home,
                            proofStats: p.home.proofStats.map((s, i) =>
                              i === idx ? { ...s, label: e.target.value } : s
                            ),
                          },
                        }))
                      }
                      className="w-full h-9 px-2.5 bg-white border border-[#E5E3DC] rounded-md text-xs"
                      placeholder="Description"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#18181B]">
                Scrolling Marquee Highlights (One per line)
              </h3>
              <textarea
                rows={5}
                value={draft.home.marqueeItems.join('\n')}
                onChange={(e) =>
                  patchDraft((p) => ({
                    ...p,
                    home: {
                      ...p.home,
                      marqueeItems: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .slice(0, 16),
                    },
                  }))
                }
                className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: ABOUT US PAGE */}
      {section === 'about' && (
        <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <label className="block text-xs font-semibold text-[#18181B]">
                About Us Hero Photo
              </label>
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#F3F2EE] border border-[#E5E3DC]">
                <img
                  src={draft.about.heroImageUrl}
                  alt="About Us studio"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#1E236D] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingKey === 'about_hero' ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        void uploadAdminImage(file, 'about_hero', (url) =>
                          patchDraft((p) => ({
                            ...p,
                            about: { ...p.about, heroImageUrl: url },
                          }))
                        );
                      }
                    }}
                  />
                </label>
                <select
                  aria-label="Choose About Us studio image preset"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      patchDraft((p) => ({
                        ...p,
                        about: { ...p.about, heroImageUrl: e.target.value },
                      }));
                    }
                  }}
                  className="h-8 px-2 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                >
                  <option value="">Studio Presets...</option>
                  {STUDIO_IMAGE_PRESETS.map((preset) => (
                    <option key={preset.imageUrl} value={preset.imageUrl}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                    Hero Kicker
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.about.kicker}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        about: { ...p.about, kicker: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                    Location Tag
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={draft.about.cityTag}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        about: { ...p.about, cityTag: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  About Us Headline
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.about.headline}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      about: { ...p.about, headline: e.target.value },
                    }))
                  }
                  className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                  About Us Description
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={draft.about.description}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      about: { ...p.about, description: e.target.value },
                    }))
                  }
                  className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                    Facility Heading
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={draft.about.facilityHeading}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        about: { ...p.about, facilityHeading: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                    Plant Card Title
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={draft.about.plantTitle}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        about: { ...p.about, plantTitle: e.target.value },
                      }))
                    }
                    className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E3DC] space-y-3">
            <h3 className="font-display text-sm font-bold text-[#18181B]">
              3 Core Manufacturer Value Pillars
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {draft.about.valuePillars.map((vp, idx) => (
                <div key={idx} className="p-4 bg-[#FAF9F5] border border-[#E5E3DC] rounded-xl space-y-2">
                  <input
                    type="text"
                    maxLength={120}
                    value={vp.title}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        about: {
                          ...p.about,
                          valuePillars: p.about.valuePillars.map((item, i) =>
                            i === idx ? { ...item, title: e.target.value } : item
                          ),
                        },
                      }))
                    }
                    className="w-full h-9 px-3 bg-white border border-[#E5E3DC] rounded-lg text-xs font-semibold"
                  />
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={vp.description}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        about: {
                          ...p.about,
                          valuePillars: p.about.valuePillars.map((item, i) =>
                            i === idx ? { ...item, description: e.target.value } : item
                          ),
                        },
                      }))
                    }
                    className="w-full p-2.5 bg-white border border-[#E5E3DC] rounded-lg text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: SERVICES & INDUSTRIES */}
      {section === 'services' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {draft.servicePillars.map((pillar, idx) => (
              <div key={pillar.category} className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-3">
                <h3 className="font-display text-base font-bold text-[#2B3087]">
                  {pillar.category} Division
                </h3>
                <div>
                  <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                    Division Headline
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={pillar.headline}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        servicePillars: p.servicePillars.map((sp, i) =>
                          i === idx ? { ...sp, headline: e.target.value } : sp
                        ),
                      }))
                    }
                    className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                    Division Summary
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={pillar.summary}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        servicePillars: p.servicePillars.map((sp, i) =>
                          i === idx ? { ...sp, summary: e.target.value } : sp
                        ),
                      }))
                    }
                    className="w-full p-2.5 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                    Service Items (One item per line)
                  </label>
                  <textarea
                    rows={9}
                    value={pillar.items.join('\n')}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        servicePillars: p.servicePillars.map((sp, i) =>
                          i === idx
                            ? {
                                ...sp,
                                items: e.target.value
                                  .split('\n')
                                  .map((x) => x.trim())
                                  .filter(Boolean)
                                  .slice(0, 30),
                              }
                            : sp
                        ),
                      }))
                    }
                    className="w-full p-2.5 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-medium"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-[#18181B]">
              Industries We Serve (One sector per line)
            </h3>
            <textarea
              rows={6}
              value={draft.industriesServed.join('\n')}
              onChange={(e) =>
                patchDraft((p) => ({
                  ...p,
                  industriesServed: e.target.value
                    .split('\n')
                    .map((x) => x.trim())
                    .filter(Boolean)
                    .slice(0, 30),
                }))
              }
              className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-medium"
            />
          </div>
        </div>
      )}

      {/* SECTION 5: PORTFOLIO CASE STUDIES */}
      {section === 'portfolio' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-[#52525B]">
              The first 3 projects also appear as Featured Case Studies on the Home page.
            </p>
            {draft.portfolioProjects.length < 16 && (
              <button
                type="button"
                onClick={addPortfolioProject}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#1E236D] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Case Study</span>
              </button>
            )}
          </div>

          <div className="space-y-4">
            {draft.portfolioProjects.map((proj, idx) => (
              <div
                key={proj.id}
                className="bg-white border border-[#E5E3DC] rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5"
              >
                <div className="lg:col-span-4 space-y-3">
                  <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#F3F2EE] border border-[#E5E3DC]">
                    <img
                      src={proj.imageUrl}
                      alt={proj.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#1E236D] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingKey === `proj_${idx}` ? 'Uploading...' : 'Upload Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) {
                            void uploadAdminImage(file, `proj_${idx}`, (url) =>
                              updatePortfolioProject(idx, { imageUrl: url })
                            );
                          }
                        }}
                      />
                    </label>
                    {draft.portfolioProjects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removePortfolioProject(idx)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                      Project Title
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={proj.title}
                      onChange={(e) => updatePortfolioProject(idx, { title: e.target.value })}
                      className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                      Client / Sector
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={proj.client}
                      onChange={(e) => updatePortfolioProject(idx, { client: e.target.value })}
                      className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                      Category
                    </label>
                    <select
                      value={proj.category}
                      onChange={(e) =>
                        updatePortfolioProject(idx, { category: e.target.value as ServiceCategory })
                      }
                      className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                    >
                      <option value="Printing">Printing</option>
                      <option value="Branding">Branding</option>
                      <option value="Gifting">Gifting</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                      Run Volume
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={proj.runVolume}
                      onChange={(e) => updatePortfolioProject(idx, { runVolume: e.target.value })}
                      className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                      Impact Metric
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={proj.impactMetric}
                      onChange={(e) => updatePortfolioProject(idx, { impactMetric: e.target.value })}
                      className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                      Summary
                    </label>
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={proj.summary}
                      onChange={(e) => updatePortfolioProject(idx, { summary: e.target.value })}
                      className="w-full p-2.5 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 6: COMPANY & FOOTER CONTACT */}
      {section === 'company' && (
        <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4 max-w-3xl">
          <h3 className="font-display text-base font-bold text-[#18181B]">
            Company Address, Contact & Footer Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                Brand / Company Name
              </label>
              <input
                type="text"
                maxLength={120}
                value={draft.company.name}
                onChange={(e) =>
                  patchDraft((p) => ({ ...p, company: { ...p.company, name: e.target.value } }))
                }
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                Short City Label
              </label>
              <input
                type="text"
                maxLength={100}
                value={draft.company.shortCity}
                onChange={(e) =>
                  patchDraft((p) => ({
                    ...p,
                    company: { ...p.company, shortCity: e.target.value },
                  }))
                }
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                Desk Email
              </label>
              <input
                type="email"
                maxLength={200}
                value={draft.company.email}
                onChange={(e) =>
                  patchDraft((p) => ({ ...p, company: { ...p.company, email: e.target.value } }))
                }
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                Phone / WhatsApp (Optional)
              </label>
              <input
                type="text"
                maxLength={40}
                value={draft.company.phone || ''}
                onChange={(e) =>
                  patchDraft((p) => ({ ...p, company: { ...p.company, phone: e.target.value } }))
                }
                placeholder="+91 98290 XXXXX"
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                Footer Services Tagline
              </label>
              <input
                type="text"
                maxLength={240}
                value={draft.company.tagline}
                onChange={(e) =>
                  patchDraft((p) => ({ ...p, company: { ...p.company, tagline: e.target.value } }))
                }
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#52525B] mb-1">
                Plant & Office Address
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={draft.company.address}
                onChange={(e) =>
                  patchDraft((p) => ({ ...p, company: { ...p.company, address: e.target.value } }))
                }
                className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
