import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_PRODUCTS,
  DEFAULT_SITE_CONTENT,
  type ProductItem,
  type ServiceCategory,
  type ShippingStatus,
  type SiteContent,
} from '../data/catalogData';
import { db, handleFirestoreError, OperationType } from './firebase';

export type LeadStatus = 'New' | 'Qualified' | 'Quoted' | 'Won' | 'Archived';
export type PaymentGateway = 'Stripe' | 'Bank Transfer' | 'Corporate Net-30' | 'Razorpay' | 'PayPal';

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  companyName?: string;
  role: 'client' | 'admin';
  twoFactorEnabled: boolean;
  preferences?: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserPrivateProfile {
  uid: string;
  email?: string;
  phone?: string;
  shippingAddress?: string;
  totpSecret?: string;
  twoFactorVerifiedAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CrmLead {
  id: string;
  ownerId: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string;
  serviceCategory: 'Printing' | 'Branding' | 'Gifting' | 'Full Suite';
  quantityTier: string;
  budgetRange?: string;
  targetDate?: string;
  projectBrief: string;
  referenceProject?: string;
  status: LeadStatus;
  crmNotes?: string;
  estimatedValue?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ClientOrder {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  companyName?: string;
  shippingAddress: string;
  paymentGateway: PaymentGateway;
  paymentReference: string;
  paymentStatus: 'Paid' | 'Authorized' | 'Invoice Issued';
  shippingStatus: ShippingStatus;
  carrier?: string;
  trackingNumber?: string;
  subtotal: number;
  discount?: number;
  totalAmount: number;
  itemSummary: string;
  itemCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  orderId?: string;
  recipientEmail: string;
  subject: string;
  bodyPreview: string;
  channel: 'Email' | 'Portal';
  deliveryStatus: 'Sent' | 'Queued' | 'Recorded';
  createdAt?: Timestamp | null;
}

export interface AnalyticsRecord {
  id: string;
  eventType: 'page_view' | 'portfolio_view' | 'nlp_search' | 'lead_submit' | 'add_to_cart' | 'checkout_complete';
  category: string;
  sessionId: string;
  value?: number;
  createdAt?: Timestamp | null;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function makeSafeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  const raw = `${prefix}_${Date.now()}_${random}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function clampStr(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

export function getOrCreateSessionId(): string {
  const key = 'kp_analytics_session';
  const existing = window.sessionStorage.getItem(key);
  if (existing && VALID_ID_REGEX.test(existing)) return existing;
  const created = makeSafeId('sess');
  window.sessionStorage.setItem(key, created);
  return created;
}

export async function logAnalyticsEvent(
  eventType: AnalyticsRecord['eventType'],
  category: string,
  value?: number
): Promise<void> {
  const id = makeSafeId('evt');
  const path = `analyticsEvents/${id}`;
  try {
    await setDoc(doc(db, 'analyticsEvents', id), {
      id,
      eventType,
      category: clampStr(category || 'General', 80),
      sessionId: getOrCreateSessionId().slice(0, 80),
      ...(typeof value === 'number' && Number.isFinite(value) && value >= 0 ? { value } : {}),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Analytics logging should never interrupt storefront browsing
  }
}

export function subscribeProducts(
  onData: (products: ProductItem[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'products'),
    (snap) => {
      if (snap.empty) {
        onData(DEFAULT_PRODUCTS);
        return;
      }
      const list: ProductItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          sku: String(data.sku || ''),
          name: String(data.name || ''),
          category: (data.category as ServiceCategory) || 'Printing',
          description: String(data.description || ''),
          unitPrice: Number(data.unitPrice || 0),
          minOrderQty: Number(data.minOrderQty || 1),
          stockQty: Number(data.stockQty || 0),
          reorderThreshold: Number(data.reorderThreshold || 50),
          leadTimeDays: Number(data.leadTimeDays || 7),
          finishes: Array.isArray(data.finishes) ? data.finishes.map(String) : [],
          imageUrl: String(data.imageUrl || ''),
          active: Boolean(data.active ?? true),
        };
      });
      onData(list);
    },
    (error) => {
      console.warn('Products listener fallback to defaults:', error.message);
      onData(DEFAULT_PRODUCTS);
    }
  );
}

export async function seedDefaultProductsToFirestore(): Promise<void> {
  for (const item of DEFAULT_PRODUCTS) {
    const path = `products/${item.id}`;
    try {
      await setDoc(doc(db, 'products', item.id), {
        id: item.id,
        sku: clampStr(item.sku, 40),
        name: clampStr(item.name, 140),
        category: item.category,
        description: clampStr(item.description, 1000),
        unitPrice: item.unitPrice,
        minOrderQty: Math.round(item.minOrderQty),
        stockQty: Math.round(item.stockQty),
        reorderThreshold: Math.round(item.reorderThreshold),
        leadTimeDays: Math.round(item.leadTimeDays),
        finishes: item.finishes.slice(0, 10),
        imageUrl: clampStr(item.imageUrl, 500),
        active: item.active,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function saveProductToFirestore(product: ProductItem): Promise<void> {
  const safeId = VALID_ID_REGEX.test(product.id) ? product.id : makeSafeId('prod');
  const path = `products/${safeId}`;
  try {
    await setDoc(doc(db, 'products', safeId), {
      id: safeId,
      sku: clampStr(product.sku, 40),
      name: clampStr(product.name, 140),
      category: product.category,
      description: clampStr(product.description, 1000),
      unitPrice: Math.max(0, Number(product.unitPrice)),
      minOrderQty: Math.max(1, Math.round(Number(product.minOrderQty))),
      stockQty: Math.max(0, Math.round(Number(product.stockQty))),
      reorderThreshold: Math.max(0, Math.round(Number(product.reorderThreshold))),
      leadTimeDays: Math.max(1, Math.round(Number(product.leadTimeDays))),
      finishes: (product.finishes || []).slice(0, 10),
      imageUrl: clampStr(product.imageUrl, 500),
      active: Boolean(product.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createLeadInFirestore(input: {
  ownerId: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string;
  serviceCategory: CrmLead['serviceCategory'];
  quantityTier: string;
  budgetRange?: string;
  targetDate?: string;
  projectBrief: string;
  referenceProject?: string;
  estimatedValue?: number;
}): Promise<string> {
  const id = makeSafeId('lead');
  const path = `leads/${id}`;
  try {
    await setDoc(doc(db, 'leads', id), {
      id,
      ownerId: clampStr(input.ownerId, 128),
      companyName: clampStr(input.companyName, 140),
      contactName: clampStr(input.contactName, 120),
      email: clampStr(input.email, 200),
      ...(input.phone?.trim() ? { phone: clampStr(input.phone, 40) } : {}),
      serviceCategory: input.serviceCategory,
      quantityTier: clampStr(input.quantityTier, 60),
      ...(input.budgetRange?.trim() ? { budgetRange: clampStr(input.budgetRange, 60) } : {}),
      ...(input.targetDate?.trim() ? { targetDate: clampStr(input.targetDate, 40) } : {}),
      projectBrief: clampStr(input.projectBrief, 2000),
      ...(input.referenceProject?.trim()
        ? { referenceProject: clampStr(input.referenceProject, 140) }
        : {}),
      status: 'New',
      ...(typeof input.estimatedValue === 'number' && input.estimatedValue >= 0
        ? { estimatedValue: input.estimatedValue }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLeadInFirestore(
  lead: CrmLead,
  updates: Partial<Pick<CrmLead, 'status' | 'crmNotes' | 'estimatedValue'>>
): Promise<void> {
  const path = `leads/${lead.id}`;
  try {
    const nextStatus = updates.status ?? lead.status;
    const nextNotes = updates.crmNotes !== undefined ? updates.crmNotes : lead.crmNotes;
    const nextEst = updates.estimatedValue !== undefined ? updates.estimatedValue : lead.estimatedValue;
    await updateDoc(doc(db, 'leads', lead.id), {
      status: nextStatus,
      ...(nextNotes !== undefined ? { crmNotes: clampStr(nextNotes, 1000) } : {}),
      ...(nextEst !== undefined && Number.isFinite(nextEst)
        ? { estimatedValue: Math.max(0, Number(nextEst)) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAllLeads(onData: (leads: CrmLead[]) => void): Unsubscribe {
  const q = query(collection(db, 'leads'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as CrmLead));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'leads');
    }
  );
}

export function subscribeUserLeads(uid: string, onData: (leads: CrmLead[]) => void): Unsubscribe {
  const q = query(collection(db, 'leads'), where('ownerId', '==', uid), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as CrmLead));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'leads');
    }
  );
}

export async function createOrderInFirestore(input: {
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  companyName?: string;
  shippingAddress: string;
  paymentGateway: PaymentGateway;
  paymentReference: string;
  paymentStatus: ClientOrder['paymentStatus'];
  subtotal: number;
  discount?: number;
  totalAmount: number;
  itemSummary: string;
  itemCount: number;
}): Promise<string> {
  const id = makeSafeId('ord');
  const path = `orders/${id}`;
  try {
    await setDoc(doc(db, 'orders', id), {
      id,
      orderNumber: clampStr(input.orderNumber, 40),
      userId: clampStr(input.userId, 128),
      customerName: clampStr(input.customerName, 120),
      customerEmail: clampStr(input.customerEmail, 200),
      ...(input.companyName?.trim() ? { companyName: clampStr(input.companyName, 140) } : {}),
      shippingAddress: clampStr(input.shippingAddress, 400),
      paymentGateway: input.paymentGateway,
      paymentReference: clampStr(input.paymentReference, 120),
      paymentStatus: input.paymentStatus,
      shippingStatus: 'Order Confirmed',
      subtotal: Number(input.subtotal),
      ...(typeof input.discount === 'number' ? { discount: Number(input.discount) } : {}),
      totalAmount: Number(input.totalAmount),
      itemSummary: clampStr(input.itemSummary, 600),
      itemCount: Math.max(1, Math.round(input.itemCount)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderShippingInFirestore(
  orderId: string,
  updates: {
    shippingStatus: ShippingStatus;
    carrier?: string;
    trackingNumber?: string;
  }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      shippingStatus: updates.shippingStatus,
      ...(updates.carrier !== undefined ? { carrier: clampStr(updates.carrier, 80) } : {}),
      ...(updates.trackingNumber !== undefined
        ? { trackingNumber: clampStr(updates.trackingNumber, 100) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAllOrders(onData: (orders: ClientOrder[]) => void): Unsubscribe {
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ClientOrder));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export function subscribeUserOrders(uid: string, onData: (orders: ClientOrder[]) => void): Unsubscribe {
  const q = query(collection(db, 'orders'), where('userId', '==', uid), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ClientOrder));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export async function createNotificationInFirestore(input: {
  userId: string;
  orderId?: string;
  recipientEmail: string;
  subject: string;
  bodyPreview: string;
  channel: 'Email' | 'Portal';
  deliveryStatus: 'Sent' | 'Queued' | 'Recorded';
}): Promise<string> {
  const id = makeSafeId('ntf');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: clampStr(input.userId, 128),
      ...(input.orderId ? { orderId: clampStr(input.orderId, 128) } : {}),
      recipientEmail: clampStr(input.recipientEmail, 200),
      subject: clampStr(input.subject, 200),
      bodyPreview: clampStr(input.bodyPreview, 1000),
      channel: input.channel,
      deliveryStatus: input.deliveryStatus,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserNotifications(
  uid: string,
  onData: (items: NotificationRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'notifications'), where('userId', '==', uid), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as NotificationRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    }
  );
}

export function subscribeAllNotifications(onData: (items: NotificationRecord[]) => void): Unsubscribe {
  const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as NotificationRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    }
  );
}

export async function fetchAnalyticsEvents(): Promise<AnalyticsRecord[]> {
  const path = 'analyticsEvents';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => d.data() as AnalyticsRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function normalizeSiteContent(raw: Partial<SiteContent> | undefined): SiteContent {
  if (!raw) return DEFAULT_SITE_CONTENT;
  const def = DEFAULT_SITE_CONTENT;
  return {
    id: 'main',
    company: {
      name: raw.company?.name || def.company.name,
      tagline: raw.company?.tagline || def.company.tagline,
      email: raw.company?.email || def.company.email,
      phone: raw.company?.phone ?? def.company.phone,
      address: raw.company?.address || def.company.address,
      shortCity: raw.company?.shortCity || def.company.shortCity,
    },
    banners:
      Array.isArray(raw.banners) && raw.banners.length > 0 ? raw.banners : def.banners,
    home: {
      featuredProductsKicker:
        raw.home?.featuredProductsKicker || def.home.featuredProductsKicker,
      featuredProductsTitle:
        raw.home?.featuredProductsTitle || def.home.featuredProductsTitle,
      proofStats:
        Array.isArray(raw.home?.proofStats) && raw.home.proofStats.length === 4
          ? raw.home.proofStats
          : def.home.proofStats,
      marqueeItems:
        Array.isArray(raw.home?.marqueeItems) && raw.home.marqueeItems.length > 0
          ? raw.home.marqueeItems
          : def.home.marqueeItems,
      servicesKicker: raw.home?.servicesKicker || def.home.servicesKicker,
      servicesHeading: raw.home?.servicesHeading || def.home.servicesHeading,
      servicesSubheading: raw.home?.servicesSubheading || def.home.servicesSubheading,
      industriesKicker: raw.home?.industriesKicker || def.home.industriesKicker,
      industriesHeading: raw.home?.industriesHeading || def.home.industriesHeading,
      industriesSubheading: raw.home?.industriesSubheading || def.home.industriesSubheading,
      industriesBadge: raw.home?.industriesBadge || def.home.industriesBadge,
      caseStudiesKicker: raw.home?.caseStudiesKicker || def.home.caseStudiesKicker,
      caseStudiesHeading: raw.home?.caseStudiesHeading || def.home.caseStudiesHeading,
    },
    about: {
      kicker: raw.about?.kicker || def.about.kicker,
      cityTag: raw.about?.cityTag || def.about.cityTag,
      headline: raw.about?.headline || def.about.headline,
      description: raw.about?.description || def.about.description,
      heroImageUrl: raw.about?.heroImageUrl || def.about.heroImageUrl,
      facilityKicker: raw.about?.facilityKicker || def.about.facilityKicker,
      facilityHeading: raw.about?.facilityHeading || def.about.facilityHeading,
      valuePillars:
        Array.isArray(raw.about?.valuePillars) && raw.about.valuePillars.length === 3
          ? raw.about.valuePillars
          : def.about.valuePillars,
      plantTitle: raw.about?.plantTitle || def.about.plantTitle,
    },
    servicePillars:
      Array.isArray(raw.servicePillars) && raw.servicePillars.length === 3
        ? raw.servicePillars
        : def.servicePillars,
    industriesServed:
      Array.isArray(raw.industriesServed) && raw.industriesServed.length > 0
        ? raw.industriesServed
        : def.industriesServed,
    portfolioProjects:
      Array.isArray(raw.portfolioProjects) && raw.portfolioProjects.length > 0
        ? raw.portfolioProjects
        : def.portfolioProjects,
  };
}

export function subscribeSiteContent(onData: (content: SiteContent) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'siteContent', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_SITE_CONTENT);
        return;
      }
      onData(normalizeSiteContent(snap.data() as Partial<SiteContent>));
    },
    (error) => {
      console.warn('Site content listener fallback to defaults:', error.message);
      onData(DEFAULT_SITE_CONTENT);
    }
  );
}

export async function saveSiteContentToFirestore(content: SiteContent): Promise<void> {
  const path = 'siteContent/main';
  const def = DEFAULT_SITE_CONTENT;
  const cleanCompany = {
    name: clampStr(content.company.name, 120) || def.company.name,
    tagline: clampStr(content.company.tagline, 240) || def.company.tagline,
    email: clampStr(content.company.email, 200) || def.company.email,
    phone: clampStr(content.company.phone, 40),
    address: clampStr(content.company.address, 300) || def.company.address,
    shortCity: clampStr(content.company.shortCity, 100) || def.company.shortCity,
  };

  const cleanBanners = (content.banners.length > 0 ? content.banners : def.banners)
    .slice(0, 6)
    .map((b, idx) => ({
      id: clampStr(b.id, 80) || `banner_${idx + 1}`,
      category: b.category,
      kicker: clampStr(b.kicker, 140),
      headline: clampStr(b.headline, 240),
      subheadline: clampStr(b.subheadline, 500),
      ctaLabel: clampStr(b.ctaLabel, 80),
      highlightStats: (b.highlightStats || []).map((s) => clampStr(s, 80)).filter(Boolean).slice(0, 4),
      imageUrl: clampStr(b.imageUrl, 500) || def.banners[0].imageUrl,
      accentHex: clampStr(b.accentHex, 20) || '#2B3087',
    }));

  const cleanProofStats = [0, 1, 2, 3].map((i) => {
    const item = content.home.proofStats[i] || def.home.proofStats[i];
    return {
      value: clampStr(item.value, 60),
      label: clampStr(item.label, 180),
      accentHex: clampStr(item.accentHex, 20) || '#2B3087',
    };
  });

  const cleanMarquee = content.home.marqueeItems
    .map((m) => clampStr(m, 140))
    .filter(Boolean)
    .slice(0, 16);

  const cleanPillars = [0, 1, 2].map((i) => {
    const item = content.about.valuePillars[i] || def.about.valuePillars[i];
    return {
      title: clampStr(item.title, 120),
      description: clampStr(item.description, 400),
    };
  });

  const cleanServicePillars = [0, 1, 2].map((i) => {
    const p = content.servicePillars[i] || def.servicePillars[i];
    return {
      category: p.category,
      headline: clampStr(p.headline, 180),
      summary: clampStr(p.summary, 400),
      items: p.items.map((x) => clampStr(x, 120)).filter(Boolean).slice(0, 30),
    };
  });

  const cleanIndustries = content.industriesServed
    .map((s) => clampStr(s, 100))
    .filter(Boolean)
    .slice(0, 30);

  const cleanPortfolio = (
    content.portfolioProjects.length > 0 ? content.portfolioProjects : def.portfolioProjects
  )
    .slice(0, 16)
    .map((p, idx) => ({
      id: clampStr(p.id, 80) || `proj_${idx + 1}`,
      title: clampStr(p.title, 200),
      client: clampStr(p.client, 160),
      category: p.category,
      year: clampStr(p.year, 20),
      runVolume: clampStr(p.runVolume, 80),
      turnaround: clampStr(p.turnaround, 80),
      materials: clampStr(p.materials, 300),
      finishes: (p.finishes || []).map((f) => clampStr(f, 80)).filter(Boolean).slice(0, 8),
      summary: clampStr(p.summary, 600),
      impactMetric: clampStr(p.impactMetric, 200),
      imageUrl: clampStr(p.imageUrl, 500) || def.portfolioProjects[0].imageUrl,
    }));

  try {
    await setDoc(doc(db, 'siteContent', 'main'), {
      id: 'main',
      company: cleanCompany,
      banners: cleanBanners,
      home: {
        featuredProductsKicker: clampStr(content.home.featuredProductsKicker, 120),
        featuredProductsTitle: clampStr(content.home.featuredProductsTitle, 200),
        proofStats: cleanProofStats,
        marqueeItems: cleanMarquee.length > 0 ? cleanMarquee : def.home.marqueeItems,
        servicesKicker: clampStr(content.home.servicesKicker, 120),
        servicesHeading: clampStr(content.home.servicesHeading, 200),
        servicesSubheading: clampStr(content.home.servicesSubheading, 400),
        industriesKicker: clampStr(content.home.industriesKicker, 120),
        industriesHeading: clampStr(content.home.industriesHeading, 200),
        industriesSubheading: clampStr(content.home.industriesSubheading, 400),
        industriesBadge: clampStr(content.home.industriesBadge, 100),
        caseStudiesKicker: clampStr(content.home.caseStudiesKicker, 120),
        caseStudiesHeading: clampStr(content.home.caseStudiesHeading, 200),
      },
      about: {
        kicker: clampStr(content.about.kicker, 120),
        cityTag: clampStr(content.about.cityTag, 100),
        headline: clampStr(content.about.headline, 240),
        description: clampStr(content.about.description, 1000),
        heroImageUrl: clampStr(content.about.heroImageUrl, 500) || def.about.heroImageUrl,
        facilityKicker: clampStr(content.about.facilityKicker, 120),
        facilityHeading: clampStr(content.about.facilityHeading, 240),
        valuePillars: cleanPillars,
        plantTitle: clampStr(content.about.plantTitle, 160),
      },
      servicePillars: cleanServicePillars,
      industriesServed: cleanIndustries.length > 0 ? cleanIndustries : def.industriesServed,
      portfolioProjects: cleanPortfolio,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
