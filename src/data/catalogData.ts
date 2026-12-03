export type ServiceCategory = 'Printing' | 'Branding' | 'Gifting';

export function formatInr(amount: number, showDecimals = false): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 2,
  })}`;
}

export interface ServicePillar {
  category: ServiceCategory;
  headline: string;
  summary: string;
  items: string[];
}

export interface PortfolioProject {
  id: string;
  title: string;
  client: string;
  category: ServiceCategory;
  year: string;
  runVolume: string;
  turnaround: string;
  materials: string;
  finishes: string[];
  summary: string;
  impactMetric: string;
  imageUrl: string;
}

export interface ProductItem {
  id: string;
  sku: string;
  name: string;
  category: ServiceCategory;
  description: string;
  unitPrice: number;
  minOrderQty: number;
  stockQty: number;
  reorderThreshold: number;
  leadTimeDays: number;
  finishes: string[];
  imageUrl: string;
  active: boolean;
}

export const COMPANY_INFO = {
  name: 'Kompass Print',
  email: 'kompassjpr@gmail.com',
  address: 'C-10, Sudarshanpura Industrial Area, 22 Godam, Jaipur - 302006, Rajasthan',
  shortCity: 'Jaipur, Rajasthan',
};

export const SERVICE_PILLARS: ServicePillar[] = [
  {
    category: 'Printing',
    headline: 'Commercial, Institutional & Continuous Printing',
    summary:
      'High-volume offset, digital, and continuous form printing built for accounting, healthcare, education, and corporate operations.',
    items: [
      'Pre-Printed Invoices',
      'Dot Matrix Continuous Stationery',
      'Visiting Cards',
      'Bill Books',
      'Voucher Books',
      'Catalogues',
      'School Diaries',
      'School Notebooks',
      'Brochures',
      'Letterheads',
      'Registers',
      'Doctor Files',
      'Office Stationery',
    ],
  },
  {
    category: 'Branding',
    headline: 'Indoor, Outdoor Signage & Structural Displays',
    summary:
      'End-to-end retail, exhibition, and industrial visibility spanning illuminated 3D signage, large-format prints, and event structures.',
    items: [
      'Indoor Branding',
      'Outdoor Branding',
      'Flex Printing',
      'Vinyl Printing',
      'Hoardings',
      'Cut-Out 3D Lighting Boards',
      'Shop Main Boards',
      'Branding Lollipops',
      'Standees',
      'Gazebos',
      'Canopies',
      'Bespoke Packaging Boxes',
    ],
  },
  {
    category: 'Gifting',
    headline: 'Corporate Gifting, Apparel & Recognition',
    summary:
      'Curated executive merchandise, eco-friendly carry bags, custom sublimation sportswear, and engraved awards with pan-India dispatch.',
    items: [
      'Pens & Diaries',
      'Keychains & Card Holders',
      'Wall Clocks, Bottles & Mugs',
      'Calendars & Gift Combos',
      'Jute, Canvas, Paper & Felt Bags',
      'Electronic Gadgets',
      'Branded Trolley & Laptop Bags',
      'Backpacks & Leather Items',
      'Trophies, Medals & Mementos',
      'Customised Sports T-Shirts (Full Sublimation)',
      'Corporate & Promotional T-Shirts',
    ],
  },
];

export const INDUSTRIES_SERVED: string[] = [
  'Transport Industry',
  'Medical Industry',
  'Hospital Industry',
  'Education Industry',
  'Government Institutes',
  'Banking Industry',
  'Hotel Industry',
  'Automobile Industry',
  'Cement Industry',
  'Electronics Industry',
  'Marble Industry',
  'Fire & Safety Industry',
  'Corporate Houses',
];

export const SHIPPING_MILESTONES = [
  'Order Confirmed',
  'Pre-Press & Proofing',
  'In Production',
  'Quality Check',
  'Shipped',
  'Delivered',
] as const;

export type ShippingStatus = (typeof SHIPPING_MILESTONES)[number];

export const HERO_IMAGE = '/src/assets/images/hero_kompass_atelier_1796221640045.jpg';

export interface BannerSlide {
  id: string;
  category: ServiceCategory;
  kicker: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  highlightStats: string[];
  imageUrl: string;
  accentHex: string;
}

export interface StudioImagePreset {
  label: string;
  category: ServiceCategory;
  imageUrl: string;
}

export const STUDIO_IMAGE_PRESETS: StudioImagePreset[] = [
  {
    label: 'GST Invoices, Bill Books & Dot Matrix Forms',
    category: 'Printing',
    imageUrl: '/src/assets/images/product_invoices_stationery_1796279781179.jpg',
  },
  {
    label: 'Doctor Files, School Diaries & Letterheads',
    category: 'Printing',
    imageUrl: '/src/assets/images/product_doctor_files_diaries_1796279782107.jpg',
  },
  {
    label: 'Catalogues, Brochures & Smyth-Sewn Books',
    category: 'Printing',
    imageUrl: '/src/assets/images/product_print_lookbook_1796221642505.jpg',
  },
  {
    label: 'Visiting Cards, Folders & Corporate Stationery',
    category: 'Printing',
    imageUrl: '/src/assets/images/portfolio_brand_stationery_1796221641295.jpg',
  },
  {
    label: '3D Cut-Out LED Lighting Board & Lollipop Sign',
    category: 'Branding',
    imageUrl: '/src/assets/images/product_3d_lighting_signage_1796279782382.jpg',
  },
  {
    label: 'Roll-Up Standees, Gazebo, Canopy & Flex/Vinyl',
    category: 'Branding',
    imageUrl: '/src/assets/images/product_standee_gazebo_canopy_1796279785118.jpg',
  },
  {
    label: 'Rigid Foil Presentation Packaging Boxes',
    category: 'Branding',
    imageUrl: '/src/assets/images/portfolio_luxury_packaging_1796221640634.jpg',
  },
  {
    label: 'Full Print & Showroom Branding Suite',
    category: 'Branding',
    imageUrl: '/src/assets/images/hero_kompass_atelier_1796221640045.jpg',
  },
  {
    label: 'Executive Gift Combo (Bottle, Pen, Diary & Folio)',
    category: 'Gifting',
    imageUrl: '/src/assets/images/portfolio_executive_gifting_1796221640404.jpg',
  },
  {
    label: 'Sublimation Sports T-Shirts, Polos & Eco Bags',
    category: 'Gifting',
    imageUrl: '/src/assets/images/product_sublimation_sportswear_1796279783443.jpg',
  },
  {
    label: 'Trophies, Wall Clocks, Backpacks & Trolley Bags',
    category: 'Gifting',
    imageUrl: '/src/assets/images/product_trophies_clocks_bags_1796279784614.jpg',
  },
  {
    label: 'Conference Tote Bags, Caps & Event Merch',
    category: 'Gifting',
    imageUrl: '/src/assets/images/product_event_merch_1796221642170.jpg',
  },
];

export const SWIPING_BANNERS: BannerSlide[] = [
  {
    id: 'banner_printing',
    category: 'Printing',
    kicker: 'Commercial Offset & Continuous Stationery · Jaipur',
    headline: 'Pre-printed invoices, doctor files, school diaries & catalogues',
    subheadline:
      'CMYK & Pantone-matched Heidelberg press runs for dot matrix forms, carbonless bill books, registers, visiting cards, and bulk institutional stationery.',
    ctaLabel: 'Browse Printing Products',
    highlightStats: ['Heidelberg Offset & Digital', 'Pantone & CMYK Calibrated', '5–8 Day Turnaround'],
    imageUrl: '/src/assets/images/product_invoices_stationery_1796279781179.jpg',
    accentHex: '#2B3087',
  },
  {
    id: 'banner_branding',
    category: 'Branding',
    kicker: 'Indoor, Outdoor Signage & Structural Packaging',
    headline: '3D LED cut-out boards, shop main boards, standees & canopies',
    subheadline:
      'High-impact retail and exhibition visibility spanning backlit fascia signage, branding lollipops, hoardings, flex/vinyl prints, and rigid foil packaging boxes.',
    ctaLabel: 'Browse Branding Products',
    highlightStats: ['Weatherproof Acrylic & ACP', 'UV & Eco-Solvent Vinyl', 'Pan-India Fabrication'],
    imageUrl: '/src/assets/images/product_3d_lighting_signage_1796279782382.jpg',
    accentHex: '#F58220',
  },
  {
    id: 'banner_gifting',
    category: 'Gifting',
    kicker: 'Corporate Gifting, Apparel & Recognition',
    headline: 'Executive gift combos, sublimation T-shirts, jute bags & trophies',
    subheadline:
      'Curated corporate merchandise featuring engraved bottles, diaries, pens, backpacks, trolley bags, wall clocks, medals, and custom sportswear.',
    ctaLabel: 'Browse Corporate Gifting',
    highlightStats: ['Laser Engraving & Sublimation', 'Up to 18% Bulk Tier Savings', 'Custom Gift Kitting'],
    imageUrl: '/src/assets/images/product_sublimation_sportswear_1796279783443.jpg',
    accentHex: '#43AD36',
  },
  {
    id: 'banner_awards_travel',
    category: 'Gifting',
    kicker: 'Annual Conferences, Dealer Meets & Employee Awards',
    headline: 'Crystal trophies, branded trolley bags, leather folios & wall clocks',
    subheadline:
      'End-to-end event recognition and travel gear engineered for corporate houses, banks, hospitals, hotels, and industrial dealer conventions.',
    ctaLabel: 'Explore Recognition & Travel',
    highlightStats: ['Custom Crest Etching', 'Multi-Branch Dispatch', 'Net-30 PO Supported'],
    imageUrl: '/src/assets/images/product_trophies_clocks_bags_1796279784614.jpg',
    accentHex: '#2B3087',
  },
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'proj_aurora_kit',
    title: 'Executive Welcome Kit, Bottles, Diaries & Leather Folios',
    client: 'Aurora Digital & Corporate Houses',
    category: 'Gifting',
    year: '2026',
    runVolume: '1,200 gift combos',
    turnaround: '10 business days',
    materials: 'Engraved insulated bottles, stitched leather folios, custom pens & rigid boxes',
    finishes: ['Laser Engraving', 'Blind Deboss', 'Gift Combo Assembly'],
    summary:
      'Engineered multi-item executive gift combos featuring engraved bottles, branded diaries, metal pens, and card holders packed in custom EVA boxes.',
    impactMetric: '98.4% client satisfaction across 14 branch offices',
    imageUrl: '/src/assets/images/portfolio_executive_gifting_1796221640404.jpg',
  },
  {
    id: 'proj_elemental_boxes',
    title: 'Cut-Out 3D LED Shop Main Board & Branding Lollipop Fascia',
    client: 'Elemental Showrooms & Retail Partners',
    category: 'Branding',
    year: '2026',
    runVolume: '650 custom units',
    turnaround: '12 business days',
    materials: 'ACP CNC fascia, illuminated 3D acrylic lettering, lollipop signs & rigid foil boxes',
    finishes: ['3D LED Routing', 'Hot Copper Foil', 'UV Lamination'],
    summary:
      'Complete indoor and outdoor showroom branding combining backlit 3D shop main boards, circular lollipop signs, and rigid presentation boxes.',
    impactMetric: '42% higher showroom brand recall',
    imageUrl: '/src/assets/images/product_3d_lighting_signage_1796279782382.jpg',
  },
  {
    id: 'proj_aether_identity',
    title: 'Hospital Doctor Files, Pre-Printed GST Invoices & Bill Books',
    client: 'Aether Medical & Hospital Network',
    category: 'Printing',
    year: '2026',
    runVolume: '5,000 stationery sets',
    turnaround: '8 business days',
    materials: '350gsm laminated doctor files, NCR carbonless bill books & dot matrix continuous stationery',
    finishes: ['Precision Offset', 'Perforated Numbering', 'Die-Cut Pocket Folder'],
    summary:
      'Full institutional print suite covering patient doctor files, pre-printed GST invoices, carbonless bill books, registers, and visiting cards.',
    impactMetric: 'Zero color variance across 5 press runs',
    imageUrl: '/src/assets/images/product_doctor_files_diaries_1796279782107.jpg',
  },
  {
    id: 'proj_novus_reports',
    title: 'School Diaries, Notebooks, Catalogues & Brochures',
    client: 'Novus Education & Industrial Institutes',
    category: 'Printing',
    year: '2026',
    runVolume: '10,000 volumes',
    turnaround: '9 business days',
    materials: '70–130gsm maplitho & art paper, section-sewn hardbound school diaries & catalogues',
    finishes: ['Smyth-Sewn Binding', 'Matte Lamination', 'Spot UV'],
    summary:
      'High-volume academic diaries, ruled school notebooks, product catalogues, and trifold corporate brochures produced at our 22 Godam Jaipur facility.',
    impactMetric: 'Delivered 48h ahead of academic session',
    imageUrl: '/src/assets/images/product_print_lookbook_1796221642505.jpg',
  },
  {
    id: 'proj_global_summit',
    title: 'Jute & Canvas Bags, Sublimation Sports & Promotional T-Shirts',
    client: 'Global Tech Forum & Hotel Chains',
    category: 'Gifting',
    year: '2026',
    runVolume: '3,500 attendee kits',
    turnaround: '7 business days',
    materials: 'Organic canvas, jute & felt bags, dry-fit full sublimation jerseys, corporate polo tees',
    finishes: ['Full Sublimation Print', '3D Embroidery', 'Screen Printing'],
    summary:
      'Customised sports T-shirts with full sublimation, promotional corporate tees, and branded jute, canvas, and felt bags kitted for corporate events.',
    impactMetric: '100% on-time pan-India dispatch',
    imageUrl: '/src/assets/images/product_sublimation_sportswear_1796279783443.jpg',
  },
  {
    id: 'proj_meridian_atelier',
    title: 'Exhibition Gazebo Canopy, Standees, Trophies & Branded Luggage',
    client: 'Meridian Marble, Cement & Automobile Dealers',
    category: 'Branding',
    year: '2026',
    runVolume: '400 dealer kits',
    turnaround: '14 business days',
    materials: 'Promotional canopy tents, roll-up standees, flex backdrops, crystal trophies & trolley bags',
    finishes: ['UV Vinyl Print', 'Powder-Coated Gazebo', 'Laser Wood Etching'],
    summary:
      'Dealer conference branding and awards suite spanning outdoor gazebos, roll-up standees, flex hoardings, trophies, medals, and mementos.',
    impactMetric: '3.2× repeat industrial dealer reorders',
    imageUrl: '/src/assets/images/product_standee_gazebo_canopy_1796279785118.jpg',
  },
];

export const DEFAULT_PRODUCTS: ProductItem[] = [
  // PRINTING (4 SKUs)
  {
    id: 'prod_printed_invoices',
    sku: 'KP-PRT-301',
    name: 'Pre-Printed GST Invoices, Bill Books & Dot Matrix Stationery',
    category: 'Printing',
    description:
      'Custom GST pre-printed invoices, multi-part carbonless bill & voucher books, and continuous dot matrix computer stationery.',
    unitPrice: 240,
    minOrderQty: 50,
    stockQty: 1800,
    reorderThreshold: 250,
    leadTimeDays: 5,
    finishes: ['Sequential Numbering', 'NCR Carbonless', 'Perforated Tear'],
    imageUrl: '/src/assets/images/product_invoices_stationery_1796279781179.jpg',
    active: true,
  },
  {
    id: 'prod_doctor_files',
    sku: 'KP-PRT-308',
    name: 'Hospital Doctor Files, Medical Registers & Letterheads',
    category: 'Printing',
    description:
      'Heavy-duty laminated doctor files, patient registers, 100gsm bond letterheads, and matching visiting cards for hospitals and clinics.',
    unitPrice: 45,
    minOrderQty: 100,
    stockQty: 1400,
    reorderThreshold: 200,
    leadTimeDays: 6,
    finishes: ['Matte Lamination', 'Die-Cut Clip Pocket', 'Pantone Offset'],
    imageUrl: '/src/assets/images/product_doctor_files_diaries_1796279782107.jpg',
    active: true,
  },
  {
    id: 'prod_school_diaries',
    sku: 'KP-PRT-318',
    name: 'School Diaries, Notebooks, Catalogues & Brochures',
    category: 'Printing',
    description:
      'Custom-printed school diaries, hardbound notebooks, product catalogues, and glossy/matte company brochures in bulk institutional runs.',
    unitPrice: 95,
    minOrderQty: 100,
    stockQty: 2200,
    reorderThreshold: 300,
    leadTimeDays: 8,
    finishes: ['Smyth-Sewn Binding', 'Spot UV', 'Hardbound Cover'],
    imageUrl: '/src/assets/images/product_print_lookbook_1796221642505.jpg',
    active: true,
  },
  {
    id: 'prod_visiting_stationery',
    sku: 'KP-PRT-326',
    name: 'Visiting Cards, Voucher Books & Corporate Office Stationery',
    category: 'Printing',
    description:
      'Textured 400gsm visiting cards, executive presentation folders, voucher books, envelopes, and branded office stationery kits.',
    unitPrice: 350,
    minOrderQty: 50,
    stockQty: 1650,
    reorderThreshold: 200,
    leadTimeDays: 5,
    finishes: ['Spot UV & Foil', 'Velvet Matte Lamination', 'Precision Offset'],
    imageUrl: '/src/assets/images/portfolio_brand_stationery_1796221641295.jpg',
    active: true,
  },

  // BRANDING (4 SKUs)
  {
    id: 'prod_3d_lighting_board',
    sku: 'KP-BRD-204',
    name: 'Cut-Out 3D LED Lighting Board, Shop Main Board & Lollipop Sign',
    category: 'Branding',
    description:
      'Weatherproof acrylic & ACP cut-out 3D illuminated shop main boards, backlit branding lollipops, and outdoor hoarding fascia.',
    unitPrice: 6800,
    minOrderQty: 2,
    stockQty: 180,
    reorderThreshold: 25,
    leadTimeDays: 10,
    finishes: ['3D Acrylic LED', 'ACP CNC Cut-Out', 'UV Vinyl Laminate'],
    imageUrl: '/src/assets/images/product_3d_lighting_signage_1796279782382.jpg',
    active: true,
  },
  {
    id: 'prod_standee_gazebo',
    sku: 'KP-BRD-219',
    name: 'Exhibition Branding Kit: Standee, Gazebo, Canopy & Flex/Vinyl',
    category: 'Branding',
    description:
      'Portable roll-up standees, branded 10×10 outdoor gazebos, promotional canopies, and high-resolution flex & vinyl outdoor branding.',
    unitPrice: 3400,
    minOrderQty: 5,
    stockQty: 320,
    reorderThreshold: 40,
    leadTimeDays: 6,
    finishes: ['Waterproof Star Flex', 'Powder-Coated Frame', 'HD Eco-Solvent Vinyl'],
    imageUrl: '/src/assets/images/product_standee_gazebo_canopy_1796279785118.jpg',
    active: true,
  },
  {
    id: 'prod_rigid_foil_boxes',
    sku: 'KP-BRD-231',
    name: 'Bespoke Rigid Foil Packaging Boxes & Retail Cartons',
    category: 'Branding',
    description:
      '1200gsm greyboard rigid presentation boxes, custom EVA inserts, gold/copper foil stamping, and retail display cartons.',
    unitPrice: 280,
    minOrderQty: 50,
    stockQty: 740,
    reorderThreshold: 120,
    leadTimeDays: 9,
    finishes: ['Hot Foil Stamp', 'Soft-Touch Lamination', 'Custom Die-Cut'],
    imageUrl: '/src/assets/images/portfolio_luxury_packaging_1796221640634.jpg',
    active: true,
  },
  {
    id: 'prod_indoor_outdoor_branding',
    sku: 'KP-BRD-244',
    name: 'Indoor & Outdoor Hoarding, Wall Graphics & Showroom Kit',
    category: 'Branding',
    description:
      'Complete showroom branding package combining indoor frosted vinyl wall graphics, hoarding banners, and counter displays.',
    unitPrice: 2200,
    minOrderQty: 10,
    stockQty: 260,
    reorderThreshold: 40,
    leadTimeDays: 7,
    finishes: ['3M Eco-Solvent Vinyl', 'Matte Anti-Glare Lam', 'Site Installation Spec'],
    imageUrl: '/src/assets/images/hero_kompass_atelier_1796221640045.jpg',
    active: true,
  },

  // CORPORATE GIFTING (4 SKUs)
  {
    id: 'prod_executive_welcome',
    sku: 'KP-GFT-101',
    name: 'Executive Gift Combo (Bottle, Metal Pen, Diary, Mug & Keychain)',
    category: 'Gifting',
    description:
      'Curated corporate gift combo with laser-engraved vacuum bottle, metal pen, monogrammed diary, ceramic mug, keychain, and rigid box.',
    unitPrice: 1250,
    minOrderQty: 25,
    stockQty: 520,
    reorderThreshold: 100,
    leadTimeDays: 7,
    finishes: ['Laser Engraving', 'Blind Deboss', 'Gold Foil'],
    imageUrl: '/src/assets/images/portfolio_executive_gifting_1796221640404.jpg',
    active: true,
  },
  {
    id: 'prod_sublimation_apparel',
    sku: 'KP-GFT-145',
    name: 'Sublimation Sports T-Shirts, Corporate Tees & Jute/Canvas Bags',
    category: 'Gifting',
    description:
      'Customised full-sublimation sports jerseys, corporate polo T-shirts, promotional tees, and branded jute, canvas, paper, or felt bags.',
    unitPrice: 420,
    minOrderQty: 50,
    stockQty: 950,
    reorderThreshold: 150,
    leadTimeDays: 7,
    finishes: ['Full Sublimation', 'Embroidery', 'Screen Printing'],
    imageUrl: '/src/assets/images/product_sublimation_sportswear_1796279783443.jpg',
    active: true,
  },
  {
    id: 'prod_trophies_bags',
    sku: 'KP-GFT-162',
    name: 'Trophies, Mementos, Wall Clocks, Backpacks & Trolley Bags',
    category: 'Gifting',
    description:
      'Crystal & wood trophies, medals, engraved wall clocks, card holders, leather folios, laptop backpacks, and corporate trolley bags.',
    unitPrice: 1650,
    minOrderQty: 25,
    stockQty: 340,
    reorderThreshold: 60,
    leadTimeDays: 8,
    finishes: ['Laser Etching', 'Metal Crest Badge', 'Custom Carry Sleeve'],
    imageUrl: '/src/assets/images/product_trophies_clocks_bags_1796279784614.jpg',
    active: true,
  },
  {
    id: 'prod_event_merch_kits',
    sku: 'KP-GFT-178',
    name: 'Promotional Canvas Tote, Calendars, Electronic Gadgets & Caps',
    category: 'Gifting',
    description:
      'Conference and onboarding giveaway kit combining heavy canvas & paper bags, desk calendars, power-bank gadgets, and embroidered caps.',
    unitPrice: 690,
    minOrderQty: 50,
    stockQty: 610,
    reorderThreshold: 100,
    leadTimeDays: 6,
    finishes: ['UV Flatbed Print', '3D Puff Embroidery', 'Woven Tag'],
    imageUrl: '/src/assets/images/product_event_merch_1796221642170.jpg',
    active: true,
  },
];

export interface CompanyContent {
  name: string;
  tagline: string;
  email: string;
  phone?: string;
  address: string;
  shortCity: string;
}

export interface ProofStatItem {
  value: string;
  label: string;
  accentHex: string;
}

export interface HomePageContent {
  featuredProductsKicker: string;
  featuredProductsTitle: string;
  proofStats: ProofStatItem[];
  marqueeItems: string[];
  servicesKicker: string;
  servicesHeading: string;
  servicesSubheading: string;
  industriesKicker: string;
  industriesHeading: string;
  industriesSubheading: string;
  industriesBadge: string;
  caseStudiesKicker: string;
  caseStudiesHeading: string;
}

export interface AboutValuePillar {
  title: string;
  description: string;
}

export interface AboutPageContent {
  kicker: string;
  cityTag: string;
  headline: string;
  description: string;
  heroImageUrl: string;
  facilityKicker: string;
  facilityHeading: string;
  valuePillars: AboutValuePillar[];
  plantTitle: string;
}

export interface SiteContent {
  id: string;
  company: CompanyContent;
  banners: BannerSlide[];
  home: HomePageContent;
  about: AboutPageContent;
  servicePillars: ServicePillar[];
  industriesServed: string[];
  portfolioProjects: PortfolioProject[];
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  id: 'main',
  company: {
    name: COMPANY_INFO.name,
    tagline: 'Commercial Printing · Outdoor & Indoor Branding · Corporate Gifting',
    email: COMPANY_INFO.email,
    phone: '',
    address: COMPANY_INFO.address,
    shortCity: COMPANY_INFO.shortCity,
  },
  banners: SWIPING_BANNERS,
  home: {
    featuredProductsKicker: 'Swipe Featured Products',
    featuredProductsTitle: 'Printing, Branding & Corporate Gifting Highlights (INR Pricing)',
    proofStats: [
      {
        value: '14,200+',
        label: 'Commercial print & gifting runs delivered from Jaipur',
        accentHex: '#2B3087',
      },
      {
        value: '4 Hours',
        label: 'Average CRM turnaround for bulk INR quotations',
        accentHex: '#F58220',
      },
      {
        value: 'Up to 18%',
        label: 'Automated tier savings on 500+ unit production orders',
        accentHex: '#43AD36',
      },
      {
        value: 'CMYK + PMS',
        label: 'Heidelberg offset & digital Pantone color calibration',
        accentHex: '#0284C7',
      },
    ],
    marqueeItems: [
      'Pre-Printed Invoices & Continuous Stationery',
      '3D LED Cut-Out Boards & Branding Lollipops',
      'Full-Sublimation Sports & Corporate T-Shirts',
      'CMYK + Pantone Offset Press Calibration',
      'Jaipur Industrial Area Manufacturing & Pan-India Dispatch',
    ],
    servicesKicker: 'Complete Production Capabilities',
    servicesHeading: 'Three specialized divisions under one Jaipur manufacturing roof',
    servicesSubheading:
      'Explore product catalogs or click any specialty item below to request a custom bulk quote.',
    industriesKicker: 'Sector Expertise',
    industriesHeading: 'Industries we serve across India',
    industriesSubheading:
      'Trusted by institutions, manufacturers, and corporate groups with tailored compliance and branding standards.',
    industriesBadge: '13+ Core Industry Verticals',
    caseStudiesKicker: 'Featured Case Studies',
    caseStudiesHeading: 'Recent print, signage & executive gifting executions',
  },
  about: {
    kicker: 'About Kompass Print',
    cityTag: '22 Godam, Jaipur',
    headline: 'One Jaipur production house for precision print, bold signage & corporate gifting',
    description:
      `Headquartered at ${COMPANY_INFO.address}, Kompass Print serves hospitals, schools, banks, industrial groups, and corporate houses across India with reliable quality, transparent INR pricing, and on-schedule pan-India delivery.`,
    heroImageUrl: HERO_IMAGE,
    facilityKicker: 'Inside Our Jaipur Facility',
    facilityHeading: 'Explore how every order moves from artwork to dispatch',
    valuePillars: [
      {
        title: 'Direct Manufacturer Pricing',
        description:
          'Zero broker markups. Every invoice book, LED shop board, and sublimation T-shirt is produced or branded in-house with transparent INR bulk tiers.',
      },
      {
        title: 'Color & Material Consistency',
        description:
          'Your hospital files, corporate stationery, and annual gifting kits stay color-faithful across repeat reorders via archived Pantone profiles.',
      },
      {
        title: 'Real-Time Portal Transparency',
        description:
          'Clients receive two-factor verified portal access, automated email updates from pre-press to shipping, and GST-compliant documentation.',
      },
    ],
    plantTitle: 'Jaipur Printing & Gifting Plant',
  },
  servicePillars: SERVICE_PILLARS,
  industriesServed: INDUSTRIES_SERVED,
  portfolioProjects: PORTFOLIO_PROJECTS,
};

