import { CheckCircle2, MapPin, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  type CompanyContent,
  type PortfolioProject,
  type ServiceCategory,
} from '../data/catalogData';
import { auth } from '../lib/firebase';
import { createLeadInFirestore, logAnalyticsEvent, type CrmLead } from '../lib/firestoreStore';

interface BulkInquirySectionProps {
  company?: CompanyContent;
  industriesServed?: string[];
  preselectedProject: PortfolioProject | null;
  preselectedServiceItem?: { category: ServiceCategory; label: string } | null;
  preselectedIndustry?: string | null;
  onClearPreselected: () => void;
}

type ServiceSelection = CrmLead['serviceCategory'];

const ESTIMATED_DEAL_MAP: Record<string, number> = {
  '50–199 units': 45000,
  '200–499 units': 140000,
  '500–1,999 units': 380000,
  '2,000+ units': 950000,
};

export function BulkInquirySection({
  company = DEFAULT_SITE_CONTENT.company,
  industriesServed = DEFAULT_SITE_CONTENT.industriesServed,
  preselectedProject,
  preselectedServiceItem = null,
  preselectedIndustry = null,
  onClearPreselected,
}: BulkInquirySectionProps) {
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [industrySector, setIndustrySector] = useState('');
  const [serviceCategory, setServiceCategory] = useState<ServiceSelection>('Gifting');
  const [quantityTier, setQuantityTier] = useState('200–499 units');
  const [budgetRange, setBudgetRange] = useState('₹1,00,000 – ₹3,00,000');
  const [targetDate, setTargetDate] = useState('');
  const [specOptionA, setSpecOptionA] = useState('Pens, Diaries, Bottles, Bags & Gift Combos');
  const [specOptionB, setSpecOptionB] = useState('Laser Engraving / Full Sublimation');
  const [projectBrief, setProjectBrief] = useState('');
  const [referenceProject, setReferenceProject] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    leadId: string;
    salesRecipient: string;
    clientStatus: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedProject) {
      setServiceCategory(preselectedProject.category);
      setReferenceProject(preselectedProject.title);
      setProjectBrief(
        `Interested in a bulk production run inspired by "${preselectedProject.title}" (${preselectedProject.materials}).`
      );
    }
  }, [preselectedProject]);

  useEffect(() => {
    if (preselectedServiceItem) {
      setServiceCategory(preselectedServiceItem.category);
      setReferenceProject(preselectedServiceItem.label);
      setProjectBrief(
        `Requesting bulk pricing and sample specifications for ${preselectedServiceItem.label} (${preselectedServiceItem.category}).`
      );
    }
  }, [preselectedServiceItem]);

  useEffect(() => {
    if (preselectedIndustry) {
      setIndustrySector(preselectedIndustry);
      setProjectBrief((prev) =>
        prev.trim()
          ? prev
          : `Requesting commercial printing, branding, or corporate gifting quote tailored for the ${preselectedIndustry}.`
      );
    }
  }, [preselectedIndustry]);

  useEffect(() => {
    if (serviceCategory === 'Printing') {
      setSpecOptionA('Invoices, Dot Matrix, Doctor Files & Diaries');
      setSpecOptionB('Offset + Numbering / Smyth-Sewn');
    } else if (serviceCategory === 'Branding') {
      setSpecOptionA('3D Cut-Out LED, Flex, Vinyl & Shop Boards');
      setSpecOptionB('Standees, Gazebos, Canopies & Installation');
    } else if (serviceCategory === 'Gifting') {
      setSpecOptionA('Pens, Diaries, Bottles, Bags & Gift Combos');
      setSpecOptionB('Laser Engraving / Full Sublimation');
    } else {
      setSpecOptionA('Printing + Signage + Corporate Gifting');
      setSpecOptionB('Jaipur Press Pre-Production & Pan-India Dispatch');
    }
  }, [serviceCategory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!companyName.trim() || !contactName.trim()) {
      setErrorMsg('Please enter your company name and primary contact name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid work email address.');
      return;
    }
    if (projectBrief.trim().length < 8) {
      setErrorMsg('Please include at least a brief description of your project requirements.');
      return;
    }

    setSubmitting(true);
    try {
      const industryPrefix = industrySector ? `Industry: ${industrySector} | ` : '';
      const compiledBrief = `${industryPrefix}${projectBrief.trim()} | Specs: ${specOptionA}; ${specOptionB}`;
      const ownerId =
        auth.currentUser && auth.currentUser.emailVerified ? auth.currentUser.uid : 'guest';
      const estimatedValue = ESTIMATED_DEAL_MAP[quantityTier] ?? 5000;

      const leadId = await createLeadInFirestore({
        ownerId,
        companyName: companyName.trim(),
        contactName: contactName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        serviceCategory,
        quantityTier,
        budgetRange,
        targetDate: targetDate.trim(),
        projectBrief: compiledBrief,
        referenceProject: referenceProject.trim(),
        estimatedValue,
      });

      const notifyRes = await fetch('/api/leads/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId,
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          serviceCategory,
          quantityTier,
          budgetRange,
          targetDate: targetDate.trim(),
          projectBrief: compiledBrief,
          referenceProject: referenceProject.trim(),
        }),
      });
      const notifyData = await notifyRes.json();

      void logAnalyticsEvent('lead_submit', serviceCategory, estimatedValue);

      setSubmittedReceipt({
        leadId,
        salesRecipient: notifyData?.internalNotification?.recipient || 'kompassjpr@gmail.com',
        clientStatus: notifyData?.clientConfirmation?.deliveryStatus || 'Recorded',
      });
      setCompanyName('');
      setContactName('');
      setEmail('');
      setPhone('');
      setProjectBrief('');
      setReferenceProject('');
      onClearPreselected();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit bulk inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="bulk-inquiry" className="py-16 sm:py-24 bg-gradient-to-br from-[#2B3087]/[0.08] via-[#FFFDF8] to-[#43AD36]/[0.08] border-t border-[#E5E3DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Vibrant Indigo Showcase Column */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#171A4E] via-[#2B3087] to-[#1E3A8A] text-white rounded-2xl p-7 sm:p-8 space-y-6 shadow-md">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#FDBA74]">
                Bulk Orders & Enterprise Quotes
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Built for 50 to 50,000+ unit production runs
              </h1>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                Every inquiry routes directly into our CRM pipeline and alerts our press and gifting specialists with your exact finish specifications.
              </p>
            </div>

            <div className="border-t border-white/15 pt-6 space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-[#FDBA74]">01. Press-Calibrated Proofing</h2>
                <p className="text-sm text-white/80 mt-1">
                  Receive Pantone drawdowns, structural CAD dielines, and physical pre-production samples within 48 hours of quote approval.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#DCFCE7]">02. Tiered Volume Economics</h2>
                <p className="text-sm text-white/80 mt-1">
                  Automatic bulk pricing breaks at 50, 200, and 500+ units with Net-30 corporate invoicing available.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#BAE6FD]">03. Direct Portal & Shipping Sync</h2>
                <p className="text-sm text-white/80 mt-1">
                  Track every production stage and automated customer shipping alert inside your two-factor verified Client Portal.
                </p>
              </div>
              <div className="pt-4 border-t border-white/15 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#F58220] shrink-0 mt-0.5" />
                <div className="text-xs text-white/85 space-y-1">
                  <p className="font-semibold text-white">{company.name} Production Unit</p>
                  <p>{company.address}</p>
                  <p className="text-[#FDBA74] font-medium">
                    {company.email}
                    {company.phone ? ` · ${company.phone}` : ''}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Dynamic Bulk Inquiry Form */}
          <div className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-2xl p-6 sm:p-8 shadow-sm">
            {submittedReceipt ? (
              <div className="space-y-5 py-6">
                <div className="w-11 h-11 rounded-full bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#16A34A]">
                    CRM Lead Logged · Ref <span className="font-mono-tabular">{submittedReceipt.leadId}</span>
                  </p>
                  <h3 className="font-display text-2xl font-bold text-[#18181B]">
                    Your bulk quote request is with our production team
                  </h3>
                  <p className="text-sm text-[#52525B] leading-relaxed">
                    Our sales specialists ({submittedReceipt.salesRecipient}) have been notified and your confirmation email status is{' '}
                    <strong className="text-[#18181B]">{submittedReceipt.clientStatus}</strong>. Expect a detailed spec sheet within 4 business hours.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedReceipt(null)}
                  className="px-5 py-2.5 bg-[#18181B] text-white text-sm font-semibold rounded-lg hover:bg-[#27272A] transition-colors cursor-pointer"
                >
                  Submit Another Bulk Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {referenceProject && (
                  <div className="p-3.5 bg-white border border-[#E5E3DC] rounded-lg flex items-center justify-between gap-4 text-xs">
                    <span className="text-[#18181B]">
                      Reference project: <strong>{referenceProject}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReferenceProject('');
                        onClearPreselected();
                      }}
                      className="text-[#52525B] hover:text-[#18181B] underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3.5 bg-white border border-[#DC2626]/40 rounded-lg text-xs font-medium text-[#DC2626]">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="lead-company" className="block text-xs font-semibold text-[#18181B]">
                      Company / Organization *
                    </label>
                    <input
                      id="lead-company"
                      type="text"
                      required
                      maxLength={140}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Horizon Labs Inc."
                      className="w-full h-11 px-3.5 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] focus:outline-2 focus:outline-[#1E40AF]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="lead-contact" className="block text-xs font-semibold text-[#18181B]">
                      Contact Name *
                    </label>
                    <input
                      id="lead-contact"
                      type="text"
                      required
                      maxLength={120}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-11 px-3.5 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] focus:outline-2 focus:outline-[#1E40AF]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="lead-email" className="block text-xs font-semibold text-[#18181B]">
                      Work Email *
                    </label>
                    <input
                      id="lead-email"
                      type="email"
                      required
                      maxLength={200}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="procurement@company.com"
                      className="w-full h-11 px-3.5 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] focus:outline-2 focus:outline-[#1E40AF]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="lead-phone" className="block text-xs font-semibold text-[#18181B]">
                      Phone Number
                    </label>
                    <input
                      id="lead-phone"
                      type="tel"
                      maxLength={40}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98290 00000"
                      className="w-full h-11 px-3.5 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] focus:outline-2 focus:outline-[#1E40AF]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lead-industry" className="block text-xs font-semibold text-[#18181B]">
                    Industry Sector
                  </label>
                  <select
                    id="lead-industry"
                    value={industrySector}
                    onChange={(e) => setIndustrySector(e.target.value)}
                    className="w-full h-11 px-3 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B]"
                  >
                    <option value="">Select your industry vertical (optional)</option>
                    {industriesServed.map((ind) => (
                      <option key={ind} value={ind}>
                        {ind}
                      </option>
                    ))}
                    <option value="Other Industry">Other Industry</option>
                  </select>
                </div>

                {/* Dynamic Service Selector */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[#18181B]">
                    Primary Production Category *
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['Printing', 'Branding', 'Gifting', 'Full Suite'] as const).map((cat) => {
                      const activeCls =
                        cat === 'Printing'
                          ? 'bg-[#2B3087] text-white border-[#2B3087]'
                          : cat === 'Branding'
                            ? 'bg-[#F58220] text-white border-[#F58220]'
                            : cat === 'Gifting'
                              ? 'bg-[#43AD36] text-white border-[#43AD36]'
                              : 'bg-[#18181B] text-white border-[#18181B]';
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setServiceCategory(cat)}
                          className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            serviceCategory === cat
                              ? activeCls
                              : 'bg-white text-[#52525B] border-[#E5E3DC] hover:text-[#18181B]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dynamic Spec Fields based on Category */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="lead-spec-a" className="block text-xs font-semibold text-[#18181B]">
                      {serviceCategory === 'Printing'
                        ? 'Paper Stock & Weight'
                        : serviceCategory === 'Branding'
                          ? 'Packaging Structure'
                          : serviceCategory === 'Gifting'
                            ? 'Branding & Personalization'
                            : 'Program Scope'}
                    </label>
                    <input
                      id="lead-spec-a"
                      type="text"
                      value={specOptionA}
                      onChange={(e) => setSpecOptionA(e.target.value)}
                      className="w-full h-11 px-3.5 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] focus:outline-2 focus:outline-[#1E40AF]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="lead-spec-b" className="block text-xs font-semibold text-[#18181B]">
                      {serviceCategory === 'Printing'
                        ? 'Binding & Press Finish'
                        : serviceCategory === 'Branding'
                          ? 'Foil & Insert Spec'
                          : serviceCategory === 'Gifting'
                            ? 'Fulfillment & Kitting'
                            : 'Delivery Model'}
                    </label>
                    <input
                      id="lead-spec-b"
                      type="text"
                      value={specOptionB}
                      onChange={(e) => setSpecOptionB(e.target.value)}
                      className="w-full h-11 px-3.5 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] focus:outline-2 focus:outline-[#1E40AF]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="lead-qty" className="block text-xs font-semibold text-[#18181B]">
                      Estimated Quantity
                    </label>
                    <select
                      id="lead-qty"
                      value={quantityTier}
                      onChange={(e) => setQuantityTier(e.target.value)}
                      className="w-full h-11 px-3 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B]"
                    >
                      <option value="50–199 units">50–199 units</option>
                      <option value="200–499 units">200–499 units</option>
                      <option value="500–1,999 units">500–1,999 units</option>
                      <option value="2,000+ units">2,000+ units</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="lead-budget" className="block text-xs font-semibold text-[#18181B]">
                      Budget Range (INR)
                    </label>
                    <select
                      id="lead-budget"
                      value={budgetRange}
                      onChange={(e) => setBudgetRange(e.target.value)}
                      className="w-full h-11 px-3 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B]"
                    >
                      <option value="₹25,000 – ₹1,00,000">₹25,000 – ₹1,00,000</option>
                      <option value="₹1,00,000 – ₹3,00,000">₹1,00,000 – ₹3,00,000</option>
                      <option value="₹3,00,000 – ₹10,00,000">₹3,00,000 – ₹10,00,000</option>
                      <option value="₹10,00,000+">₹10,00,000+</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="lead-date" className="block text-xs font-semibold text-[#18181B]">
                      Target Delivery Date
                    </label>
                    <input
                      id="lead-date"
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full h-11 px-3 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lead-brief" className="block text-xs font-semibold text-[#18181B]">
                    Project Requirements & Artwork Notes *
                  </label>
                  <textarea
                    id="lead-brief"
                    rows={4}
                    required
                    maxLength={1800}
                    value={projectBrief}
                    onChange={(e) => setProjectBrief(e.target.value)}
                    placeholder="Share dimensions, Pantone colors, recipient regions, or custom packaging requirements..."
                    className="w-full p-3.5 bg-white border border-[#E5E3DC] rounded-lg text-sm text-[#18181B] focus:outline-2 focus:outline-[#1E40AF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 px-6 bg-[#F58220] text-white text-sm font-semibold rounded-lg hover:bg-[#DF7112] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Submitting to CRM...' : 'Request Bulk Quote & Spec Sheet'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
