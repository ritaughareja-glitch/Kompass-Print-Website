import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Mail,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  formatInr,
  SHIPPING_MILESTONES,
  STUDIO_IMAGE_PRESETS,
  type ProductItem,
  type ServiceCategory,
  type ShippingStatus,
  type SiteContent,
} from '../data/catalogData';
import { auth } from '../lib/firebase';
import { AdminSiteContentEditor } from './AdminSiteContentEditor';
import {
  createNotificationInFirestore,
  deleteProductFromFirestore,
  fetchAnalyticsEvents,
  saveProductToFirestore,
  seedDefaultProductsToFirestore,
  subscribeAllLeads,
  subscribeAllNotifications,
  subscribeAllOrders,
  updateLeadInFirestore,
  updateOrderShippingInFirestore,
  type AnalyticsRecord,
  type ClientOrder,
  type CrmLead,
  type LeadStatus,
  type NotificationRecord,
} from '../lib/firestoreStore';

interface AdminDashboardProps {
  products: ProductItem[];
  siteContent?: SiteContent;
  isAdmin: boolean;
  onBackToPortal: () => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toCsv(headers: string[], rows: (string | number)[][]): string {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

const EMPTY_PRODUCT_DRAFT: ProductItem = {
  id: '',
  sku: '',
  name: '',
  category: 'Printing',
  description: '',
  unitPrice: 450,
  minOrderQty: 50,
  stockQty: 500,
  reorderThreshold: 75,
  leadTimeDays: 7,
  finishes: ['Offset CMYK Print', 'Matte Lamination'],
  imageUrl: STUDIO_IMAGE_PRESETS[0].imageUrl,
  active: true,
};

export function AdminDashboard({
  products,
  siteContent = DEFAULT_SITE_CONTENT,
  isAdmin,
  onBackToPortal,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<'catalog' | 'content' | 'crm' | 'operations' | 'analytics'>('catalog');
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [orders, setOrders] = useState<ClientOrder[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsRecord[]>([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Catalog Manager States
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<'All' | ServiceCategory>('All');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [inlinePrices, setInlinePrices] = useState<Record<string, string>>({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [seedingProducts, setSeedingProducts] = useState(false);

  // Product Image & Details Editor Modal States
  const [editorOpen, setEditorOpen] = useState(false);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [draftProduct, setDraftProduct] = useState<ProductItem>(EMPTY_PRODUCT_DRAFT);
  const [draftFinishesText, setDraftFinishesText] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // CRM States
  const [leadFilter, setLeadFilter] = useState<'All' | LeadStatus>('All');
  const [leadSearch, setLeadSearch] = useState('');
  const [editingLeadNotes, setEditingLeadNotes] = useState<Record<string, string>>({});

  // Orders Shipping States
  const [trackingEdits, setTrackingEdits] = useState<
    Record<string, { carrier: string; trackingNumber: string; status: ShippingStatus }>
  >({});
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    const unsubLeads = subscribeAllLeads(setLeads);
    const unsubOrders = subscribeAllOrders(setOrders);
    const unsubNotifs = subscribeAllNotifications(setNotifications);
    return () => {
      unsubLeads();
      unsubOrders();
      unsubNotifs();
    };
  }, [isAdmin]);

  const loadAnalytics = async () => {
    if (!isAdmin) return;
    setLoadingAnalytics(true);
    try {
      const evts = await fetchAnalyticsEvents();
      setAnalyticsEvents(evts);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    if (isAdmin && tab === 'analytics') {
      void loadAnalytics();
    }
  }, [isAdmin, tab]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = catalogCategoryFilter === 'All' || p.category === catalogCategoryFilter;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, catalogCategoryFilter, catalogSearch]);

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const matchStatus = leadFilter === 'All' || l.status === leadFilter;
      const q = leadSearch.trim().toLowerCase();
      const matchQuery =
        !q ||
        l.companyName.toLowerCase().includes(q) ||
        l.contactName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.projectBrief.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [leads, leadFilter, leadSearch]);

  const metrics = useMemo(() => {
    const totalRevenue = orders.reduce((acc, o) => acc + Number(o.totalAmount || 0), 0);
    const avgOrderValue = orders.length > 0 ? totalRevenue / orders.length : 0;
    const wonLeads = leads.filter((l) => l.status === 'Won').length;
    const activePipelineValue = leads
      .filter((l) => l.status !== 'Archived')
      .reduce((acc, l) => acc + Number(l.estimatedValue || 0), 0);

    const pageViews = analyticsEvents.filter((e) => e.eventType === 'page_view').length;
    const portfolioViews = analyticsEvents.filter((e) => e.eventType === 'portfolio_view').length;
    const nlpSearches = analyticsEvents.filter((e) => e.eventType === 'nlp_search').length;
    const leadSubmits = Math.max(
      leads.length,
      analyticsEvents.filter((e) => e.eventType === 'lead_submit').length
    );
    const checkouts = Math.max(
      orders.length,
      analyticsEvents.filter((e) => e.eventType === 'checkout_complete').length
    );
    const baseTraffic = Math.max(pageViews, 1);
    const leadConversionRate = ((leadSubmits / baseTraffic) * 100).toFixed(1);
    const checkoutConversionRate = ((checkouts / baseTraffic) * 100).toFixed(1);

    const gatewayCounts: Record<string, number> = {};
    orders.forEach((o) => {
      gatewayCounts[o.paymentGateway] = (gatewayCounts[o.paymentGateway] || 0) + 1;
    });

    const leadCategoryCounts: Record<string, number> = {
      Printing: 0,
      Branding: 0,
      Gifting: 0,
      'Full Suite': 0,
    };
    leads.forEach((l) => {
      leadCategoryCounts[l.serviceCategory] = (leadCategoryCounts[l.serviceCategory] || 0) + 1;
    });

    const lowStockCount = products.filter((p) => p.stockQty <= p.reorderThreshold).length;
    const inventoryValuation = products.reduce((acc, p) => acc + p.stockQty * p.unitPrice, 0);

    return {
      totalRevenue,
      avgOrderValue,
      wonLeads,
      activePipelineValue,
      pageViews,
      portfolioViews,
      nlpSearches,
      leadSubmits,
      checkouts,
      leadConversionRate,
      checkoutConversionRate,
      gatewayCounts,
      leadCategoryCounts,
      lowStockCount,
      inventoryValuation,
    };
  }, [orders, leads, analyticsEvents, products]);

  if (!isAdmin) {
    return (
      <section className="max-w-xl mx-auto px-4 py-20">
        <div className="bg-white border border-[#E5E3DC] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#18181B]">
            Administrator Access Required
          </h1>
          <p className="text-sm text-[#52525B]">
            Sign in with the verified Kompass Print administrator account to manage product images, INR pricing, CRM records, and dispatch tracking.
          </p>
          <button
            type="button"
            onClick={onBackToPortal}
            className="px-5 py-2.5 bg-[#2B3087] text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            Return to Client Portal
          </button>
        </div>
      </section>
    );
  }

  const openEditModal = (product: ProductItem) => {
    setIsNewProduct(false);
    setDraftProduct({ ...product });
    setDraftFinishesText(product.finishes.join(', '));
    setEditorError(null);
    setConfirmDelete(false);
    setEditorOpen(true);
  };

  const openCreateModal = () => {
    setIsNewProduct(true);
    setDraftProduct({
      ...EMPTY_PRODUCT_DRAFT,
      sku: `KP-${Math.floor(400 + Math.random() * 500)}`,
    });
    setDraftFinishesText(EMPTY_PRODUCT_DRAFT.finishes.join(', '));
    setEditorError(null);
    setConfirmDelete(false);
    setEditorOpen(true);
  };

  const handleUploadImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type.toLowerCase())) {
      setEditorError('Please upload a PNG, JPG, or WEBP image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setEditorError('Image size must be 4 MB or smaller.');
      return;
    }

    setUploadingImage(true);
    setEditorError(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Your verified administrator session expired. Please sign in again.');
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
        throw new Error(data.error || 'Failed to upload product image.');
      }

      setDraftProduct((prev) => ({ ...prev, imageUrl: data.imageUrl }));
      setActionFeedback(`Uploaded image "${file.name}" for ${draftProduct.name || 'product'}.`);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Unable to upload product image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveDraftProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);

    const cleanName = draftProduct.name.trim();
    const cleanSku = draftProduct.sku.trim().toUpperCase();
    const cleanImageUrl = draftProduct.imageUrl.trim();
    const parsedPrice = Number(draftProduct.unitPrice);

    if (cleanName.length < 2 || cleanName.length > 140) {
      setEditorError('Product name must be between 2 and 140 characters.');
      return;
    }
    if (cleanSku.length < 2 || cleanSku.length > 40) {
      setEditorError('SKU code must be between 2 and 40 characters.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 1000000) {
      setEditorError('Unit price must be between ₹0 and ₹10,00,000.');
      return;
    }
    if (cleanImageUrl.startsWith('data:')) {
      setEditorError('Use the "Upload Image" button instead of pasting a raw data URI.');
      return;
    }
    if (cleanImageUrl.length > 500) {
      setEditorError('Image URL must be 500 characters or fewer.');
      return;
    }

    const finishes = draftFinishesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    const safeId = isNewProduct
      ? `prod_${cleanSku.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString(36)}`
      : draftProduct.id;

    const payload: ProductItem = {
      ...draftProduct,
      id: safeId,
      sku: cleanSku,
      name: cleanName,
      description:
        draftProduct.description.trim() ||
        `Custom ${draftProduct.category.toLowerCase()} edition crafted by Kompass Print Jaipur.`,
      unitPrice: Number(parsedPrice.toFixed(2)),
      minOrderQty: Math.max(1, Math.min(100000, Math.round(Number(draftProduct.minOrderQty) || 1))),
      stockQty: Math.max(0, Math.min(10000000, Math.round(Number(draftProduct.stockQty) || 0))),
      reorderThreshold: Math.max(
        0,
        Math.min(100000, Math.round(Number(draftProduct.reorderThreshold) || 0))
      ),
      leadTimeDays: Math.max(1, Math.min(365, Math.round(Number(draftProduct.leadTimeDays) || 7))),
      finishes: finishes.length > 0 ? finishes : ['Standard Press Finish'],
      imageUrl: cleanImageUrl || STUDIO_IMAGE_PRESETS[0].imageUrl,
    };

    setSavingProductId(safeId);
    try {
      await saveProductToFirestore(payload);
      setEditorOpen(false);
      setActionFeedback(
        `${isNewProduct ? 'Added' : 'Updated'} "${payload.name}" (${formatInr(payload.unitPrice)}) in live catalog.`
      );
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Unable to save product changes.');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleDeleteProduct = async () => {
    if (!draftProduct.id) return;
    setSavingProductId(draftProduct.id);
    try {
      await deleteProductFromFirestore(draftProduct.id);
      setEditorOpen(false);
      setConfirmDelete(false);
      setActionFeedback(`Removed ${draftProduct.sku} (${draftProduct.name}) from catalog.`);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Unable to delete product.');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleInlinePriceSave = async (product: ProductItem) => {
    const raw = inlinePrices[product.id];
    const parsed = Number(raw ?? product.unitPrice);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000) {
      setActionFeedback('Invalid price entered. Enter a value between ₹0 and ₹10,00,000.');
      return;
    }
    setSavingProductId(product.id);
    try {
      const nextPrice = Number(parsed.toFixed(2));
      await saveProductToFirestore({ ...product, unitPrice: nextPrice });
      setInlinePrices((prev) => {
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      });
      setActionFeedback(`Updated ${product.sku} unit price to ${formatInr(nextPrice)} INR.`);
    } finally {
      setSavingProductId(null);
    }
  };

  const handleToggleProductActive = async (product: ProductItem) => {
    setSavingProductId(product.id);
    try {
      await saveProductToFirestore({ ...product, active: !product.active });
      setActionFeedback(
        `${product.sku} is now ${!product.active ? 'visible on storefront' : 'hidden from storefront'}.`
      );
    } finally {
      setSavingProductId(null);
    }
  };

  const handleStockAdjust = async (product: ProductItem, delta: number) => {
    const nextQty = Math.max(0, product.stockQty + delta);
    await saveProductToFirestore({ ...product, stockQty: nextQty });
    setActionFeedback(`Updated ${product.sku} stock to ${nextQty.toLocaleString('en-IN')} units.`);
  };

  const handleSeedProducts = async () => {
    setSeedingProducts(true);
    try {
      await seedDefaultProductsToFirestore();
      setActionFeedback('Default 12 Kompass Print SKUs (INR pricing) synchronized to Firestore.');
    } finally {
      setSeedingProducts(false);
    }
  };

  const handleUpdateOrderShipping = async (order: ClientOrder) => {
    const edit = trackingEdits[order.id] || {
      carrier: order.carrier || 'Blue Dart Express',
      trackingNumber: order.trackingNumber || '',
      status: order.shippingStatus,
    };

    await updateOrderShippingInFirestore(order.id, {
      shippingStatus: edit.status,
      carrier: edit.carrier,
      trackingNumber: edit.trackingNumber,
    });

    const emailRes = await fetch('/api/notifications/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipientEmail: order.customerEmail,
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        shippingStatus: edit.status,
        carrier: edit.carrier,
        trackingNumber: edit.trackingNumber,
      }),
    });
    const emailData = await emailRes.json();

    await createNotificationInFirestore({
      userId: order.userId,
      orderId: order.id,
      recipientEmail: order.customerEmail,
      subject: emailData.subject || `Order ${order.orderNumber} Update: ${edit.status}`,
      bodyPreview: emailData.bodyPreview || `Order updated to ${edit.status}.`,
      channel: 'Email',
      deliveryStatus: emailData.deliveryStatus || 'Recorded',
    });

    setActionFeedback(
      `Order ${order.orderNumber} updated to "${edit.status}" and customer email alert (${emailData.deliveryStatus || 'Recorded'}) logged.`
    );
  };

  const exportLeadsCsv = () => {
    const csv = toCsv(
      ['Lead ID', 'Company', 'Contact', 'Email', 'Category', 'Quantity Tier', 'Est. Value (INR)', 'Status', 'Brief'],
      leads.map((l) => [
        l.id,
        l.companyName,
        l.contactName,
        l.email,
        l.serviceCategory,
        l.quantityTier,
        l.estimatedValue ?? 0,
        l.status,
        l.projectBrief,
      ])
    );
    downloadFile('kompass-print-crm-leads.csv', csv, 'text/csv;charset=utf-8');
  };

  const exportOrdersCsv = () => {
    const csv = toCsv(
      ['Order #', 'Customer', 'Email', 'Gateway', 'Payment Status', 'Shipping Status', 'Carrier', 'Tracking #', 'Total (INR)', 'Items'],
      orders.map((o) => [
        o.orderNumber,
        o.customerName,
        o.customerEmail,
        o.paymentGateway,
        o.paymentStatus,
        o.shippingStatus,
        o.carrier || '',
        o.trackingNumber || '',
        o.totalAmount,
        o.itemSummary,
      ])
    );
    downloadFile('kompass-print-orders-inr.csv', csv, 'text/csv;charset=utf-8');
  };

  const exportInventoryCsv = () => {
    const csv = toCsv(
      ['SKU', 'Name', 'Category', 'Unit Price (INR)', 'Stock Qty', 'Reorder Threshold', 'Stock Valuation (INR)', 'Image URL'],
      products.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.unitPrice,
        p.stockQty,
        p.reorderThreshold,
        (p.stockQty * p.unitPrice).toFixed(2),
        p.imageUrl,
      ])
    );
    downloadFile('kompass-print-catalog-inventory-inr.csv', csv, 'text/csv;charset=utf-8');
  };

  const exportAnalyticsJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      currency: 'INR',
      company: 'Kompass Print',
      summary: metrics,
      ordersCount: orders.length,
      leadsCount: leads.length,
      productsCount: products.length,
    };
    downloadFile('kompass-print-analytics-report-inr.json', JSON.stringify(payload, null, 2), 'application/json');
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E5E3DC]">
        <div>
          <p className="text-xs font-semibold text-[#2B3087]">Kompass Print Admin Panel · Jaipur</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] mt-1">
            Product Images, INR Pricing, CRM & Analytics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-lg">
            {[
              { id: 'catalog', label: `Products & Pricing (${products.length})` },
              { id: 'content', label: 'Site Content Editor' },
              { id: 'crm', label: `CRM Pipeline (${leads.length})` },
              { id: 'operations', label: `Orders & Dispatch (${orders.length})` },
              { id: 'analytics', label: 'Analytics & Reports' },
            ].map((item) => {
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`relative px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive ? 'text-white' : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="admin-command-tab-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 bg-[#2B3087] rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {actionFeedback && (
        <div className="p-4 bg-white border border-[#43AD36]/50 rounded-xl flex items-center justify-between gap-4 text-xs text-[#18181B]">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#2E7D24] shrink-0" />
            {actionFeedback}
          </span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-[#52525B] hover:text-[#18181B] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        >
      {/* TAB 1: PRODUCT IMAGES, PRICING & CATALOG MANAGER */}
      {tab === 'catalog' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-[#E5E3DC] rounded-xl p-5">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-[#18181B]">
                Manage Product Images, INR Unit Prices & Stock
              </h2>
              <p className="text-xs text-[#52525B] tabular-nums">
                {products.length} SKUs configured · Total Stock Value:{' '}
                <strong className="text-[#18181B]">{formatInr(metrics.inventoryValuation)}</strong> ·{' '}
                {metrics.lowStockCount} Low Stock Alerts
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={seedingProducts}
                onClick={() => void handleSeedProducts()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF9F5] border border-[#E5E3DC] text-xs font-semibold rounded-lg hover:border-[#2B3087] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{seedingProducts ? 'Syncing...' : 'Sync Default 12 SKUs'}</span>
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F58220] text-white text-xs font-semibold rounded-lg hover:bg-[#DF7112] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Product</span>
              </button>
              <button
                type="button"
                onClick={exportInventoryCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E5E3DC] text-xs font-semibold rounded-lg hover:bg-[#F3F2EE] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-lg self-start">
              {(['All', 'Printing', 'Branding', 'Gifting'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatalogCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                    catalogCategoryFilter === cat
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {cat === 'Gifting' ? 'Corporate Gifting' : cat}
                </button>
              ))}
            </div>

            <div className="relative sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filter products by name or SKU..."
                className="w-full h-9 pl-8 pr-3 bg-white border border-[#E5E3DC] rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Product Cards Grid for Visual Image + Quick INR Pricing Edits */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((p) => {
              const isLow = p.stockQty <= p.reorderThreshold;
              const currentPriceInput = inlinePrices[p.id] ?? String(p.unitPrice);
              const priceDirty =
                inlinePrices[p.id] !== undefined && Number(inlinePrices[p.id]) !== p.unitPrice;
              const isSaving = savingProductId === p.id;

              return (
                <div
                  key={p.id}
                  className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[4/3] bg-[#F3F2EE] overflow-hidden group">
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="absolute bottom-3 right-3 px-3 py-1.5 bg-[#18181B]/90 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 hover:bg-[#2B3087] transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Change Image</span>
                      </button>
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#2B3087]">
                          {p.category} · <span className="font-mono-tabular text-[#52525B]">{p.sku}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleProductActive(p)}
                          className={`text-[11px] font-semibold underline cursor-pointer ${
                            p.active ? 'text-[#2E7D24]' : 'text-[#52525B]'
                          }`}
                        >
                          {p.active ? 'Live' : 'Hidden'}
                        </button>
                      </div>

                      <h3 className="font-display text-base font-bold text-[#18181B] leading-snug">
                        {p.name}
                      </h3>

                      {/* Inline INR Unit Price Control */}
                      <div className="pt-2 space-y-1.5">
                        <label
                          htmlFor={`price-${p.id}`}
                          className="block text-[11px] font-semibold text-[#52525B]"
                        >
                          Unit Price (INR ₹) · MOQ {p.minOrderQty}
                        </label>
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#52525B]">
                              ₹
                            </span>
                            <input
                              id={`price-${p.id}`}
                              type="number"
                              min="0"
                              max="1000000"
                              step="1"
                              value={currentPriceInput}
                              onChange={(e) =>
                                setInlinePrices((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              className="w-full h-9 pl-7 pr-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-sm font-mono-tabular font-semibold text-[#18181B] focus:outline-2 focus:outline-[#2B3087]"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={isSaving || !priceDirty}
                            onClick={() => void handleInlinePriceSave(p)}
                            className={`h-9 px-3.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                              priceDirty
                                ? 'bg-[#2B3087] text-white hover:bg-[#22266E]'
                                : 'bg-[#F3F2EE] text-[#A1A1AA] cursor-not-allowed'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isSaving ? 'Saving' : 'Save Price'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-[#FAF9F5] border-t border-[#E5E3DC] flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 text-[#C25E07] font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{p.stockQty} left</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#2E7D24] font-semibold">
                          <Package className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{p.stockQty.toLocaleString('en-IN')} units</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleStockAdjust(p, -25)}
                        className="px-1.5 py-0.5 border border-[#E5E3DC] bg-white rounded hover:bg-[#F3F2EE] font-mono-tabular cursor-pointer"
                      >
                        -25
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleStockAdjust(p, 50)}
                        className="px-1.5 py-0.5 border border-[#E5E3DC] bg-white rounded hover:bg-[#F3F2EE] font-mono-tabular cursor-pointer"
                      >
                        +50
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditModal(p)}
                      className="inline-flex items-center gap-1 font-semibold text-[#2B3087] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Details</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: CRM PIPELINE */}
      {tab === 'crm' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', 'New', 'Qualified', 'Quoted', 'Won', 'Archived'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setLeadFilter(status)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    leadFilter === status
                      ? 'bg-[#2B3087] text-white border-[#2B3087]'
                      : 'bg-white text-[#52525B] border-[#E5E3DC]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Filter company or contact..."
                  className="h-9 pl-8 pr-3 bg-white border border-[#E5E3DC] rounded-lg text-xs"
                />
              </div>
              <button
                type="button"
                onClick={exportLeadsCsv}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-white border border-[#E5E3DC] text-xs font-semibold rounded-lg hover:bg-[#F3F2EE] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
            {filteredLeads.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#52525B]">
                No incoming bulk inquiries match this filter yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E3DC]">
                {filteredLeads.map((lead) => (
                  <div key={lead.id} className="p-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
                          <span className="font-semibold text-[#2B3087]">{lead.serviceCategory}</span>
                          <span aria-hidden="true">·</span>
                          <span>{lead.quantityTier}</span>
                          <span aria-hidden="true">·</span>
                          <span>{lead.budgetRange || 'Custom INR Budget'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{lead.id}</span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#18181B]">
                          {lead.companyName}{' '}
                          <span className="font-sans text-sm font-normal text-[#52525B]">
                            ({lead.contactName} · {lead.email})
                          </span>
                        </h3>
                        <p className="text-sm text-[#52525B] leading-relaxed">{lead.projectBrief}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        {typeof lead.estimatedValue === 'number' && (
                          <span className="text-xs font-mono-tabular font-semibold text-[#2E7D24]">
                            Est. {formatInr(lead.estimatedValue)}
                          </span>
                        )}
                        <select
                          aria-label={`CRM status for ${lead.companyName}`}
                          value={lead.status}
                          onChange={(e) => {
                            const next = e.target.value as LeadStatus;
                            void updateLeadInFirestore(lead, { status: next }).then(() =>
                              setActionFeedback(`Lead ${lead.companyName} moved to ${next}.`)
                            );
                          }}
                          className="h-9 px-3 bg-[#FAFAF8] border border-[#E5E3DC] rounded-lg text-xs font-semibold text-[#18181B]"
                        >
                          <option value="New">New</option>
                          <option value="Qualified">Qualified</option>
                          <option value="Quoted">Quoted</option>
                          <option value="Won">Won</option>
                          <option value="Archived">Archived</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E5E3DC]">
                      <input
                        type="text"
                        value={editingLeadNotes[lead.id] ?? lead.crmNotes ?? ''}
                        onChange={(e) =>
                          setEditingLeadNotes((prev) => ({ ...prev, [lead.id]: e.target.value }))
                        }
                        placeholder="Add internal CRM follow-up notes, press quote #, or next action..."
                        className="flex-1 h-9 px-3 bg-[#FAFAF8] border border-[#E5E3DC] rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const notes = editingLeadNotes[lead.id] ?? lead.crmNotes ?? '';
                          void updateLeadInFirestore(lead, { crmNotes: notes }).then(() =>
                            setActionFeedback(`Saved CRM notes for ${lead.companyName}.`)
                          );
                        }}
                        className="h-9 px-4 bg-[#2B3087] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Save CRM Note
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS, SHIPPING & EMAIL DISPATCH */}
      {tab === 'operations' && (
        <div className="space-y-10">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#18181B]">
                  Order Fulfillment & Automated Shipping Alerts
                </h2>
                <p className="text-xs text-[#52525B]">
                  Advancing any milestone updates the client portal in real time and sends an automated email notification.
                </p>
              </div>
              <button
                type="button"
                onClick={exportOrdersCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E5E3DC] text-xs font-semibold rounded-lg hover:bg-[#F3F2EE] cursor-pointer self-start"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Orders CSV (INR)</span>
              </button>
            </div>

            <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
              {orders.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#52525B]">
                  No orders recorded yet. Orders placed through checkout appear here immediately.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E3DC]">
                  {orders.map((order) => {
                    const edit = trackingEdits[order.id] || {
                      carrier: order.carrier || 'Blue Dart Express',
                      trackingNumber: order.trackingNumber || '',
                      status: order.shippingStatus,
                    };
                    return (
                      <div key={order.id} className="p-5 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 text-xs text-[#52525B]">
                              <span className="font-mono-tabular font-bold text-[#18181B]">
                                {order.orderNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {order.customerName} ({order.customerEmail})
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{order.paymentGateway}</span>
                            </div>
                            <p className="text-xs text-[#52525B] mt-1">{order.itemSummary}</p>
                          </div>
                          <span className="text-base font-bold text-[#18181B] tabular-nums">
                            {formatInr(order.totalAmount, true)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E5E3DC]">
                          <select
                            aria-label={`Shipping stage for ${order.orderNumber}`}
                            value={edit.status}
                            onChange={(e) =>
                              setTrackingEdits((prev) => ({
                                ...prev,
                                [order.id]: { ...edit, status: e.target.value as ShippingStatus },
                              }))
                            }
                            className="h-9 px-3 bg-[#FAFAF8] border border-[#E5E3DC] rounded-lg text-xs font-semibold"
                          >
                            {SHIPPING_MILESTONES.map((stage) => (
                              <option key={stage} value={stage}>
                                {stage}
                              </option>
                            ))}
                          </select>

                          <input
                            type="text"
                            value={edit.carrier}
                            onChange={(e) =>
                              setTrackingEdits((prev) => ({
                                ...prev,
                                [order.id]: { ...edit, carrier: e.target.value },
                              }))
                            }
                            placeholder="Carrier (e.g. Blue Dart / DTDC)"
                            className="h-9 px-3 bg-[#FAFAF8] border border-[#E5E3DC] rounded-lg text-xs"
                          />

                          <input
                            type="text"
                            value={edit.trackingNumber}
                            onChange={(e) =>
                              setTrackingEdits((prev) => ({
                                ...prev,
                                [order.id]: { ...edit, trackingNumber: e.target.value },
                              }))
                            }
                            placeholder="AWB / Tracking Number"
                            className="h-9 px-3 bg-[#FAFAF8] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular"
                          />

                          <button
                            type="button"
                            onClick={() => void handleUpdateOrderShipping(order)}
                            className="h-9 px-4 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#22266E] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Update & Notify</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Automated Email Notification History */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-[#18181B]">
              Recent Automated Customer Email Dispatches ({notifications.length})
            </h3>
            <div className="bg-white border border-[#E5E3DC] rounded-xl divide-y divide-[#E5E3DC]">
              {notifications.slice(0, 8).map((ntf) => (
                <div
                  key={ntf.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#18181B]">{ntf.subject}</span>
                    <span className="text-[#52525B]"> · To {ntf.recipientEmail}</span>
                  </div>
                  <span className="text-[#2E7D24] font-semibold">{ntf.deliveryStatus}</span>
                </div>
              ))}
              {notifications.length === 0 && (
                <div className="p-6 text-xs text-[#52525B] text-center">
                  No automated email dispatches logged yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANALYTICS & EXPORTABLE REPORTS */}
      {tab === 'analytics' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#18181B]">
                Traffic, Conversion & INR Sales Performance
              </h2>
              <p className="text-xs text-[#52525B]">
                Real-time conversion funnel telemetry paired with CRM pipeline and INR order ledger metrics.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loadingAnalytics}
                onClick={() => void loadAnalytics()}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E3DC] text-xs font-semibold rounded-lg hover:bg-[#F3F2EE] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{loadingAnalytics ? 'Refreshing...' : 'Refresh Telemetry'}</span>
              </button>
              <button
                type="button"
                onClick={exportAnalyticsJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#22266E] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Executive Report (JSON)</span>
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#52525B]">Processed Order Revenue</p>
              <p className="font-display text-2xl font-bold text-[#18181B] tabular-nums">
                {formatInr(metrics.totalRevenue, true)}
              </p>
              <p className="text-xs text-[#52525B] tabular-nums">
                Avg Order: {formatInr(metrics.avgOrderValue, true)}
              </p>
            </div>

            <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#52525B]">Active CRM Pipeline Value</p>
              <p className="font-display text-2xl font-bold text-[#18181B] tabular-nums">
                {formatInr(metrics.activePipelineValue)}
              </p>
              <p className="text-xs text-[#2E7D24] font-medium tabular-nums">
                {metrics.wonLeads} Won · {leads.length} Total Leads
              </p>
            </div>

            <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#52525B]">Lead Conversion Rate</p>
              <p className="font-display text-2xl font-bold text-[#18181B] tabular-nums">
                {metrics.leadConversionRate}%
              </p>
              <p className="text-xs text-[#52525B] tabular-nums">
                {metrics.leadSubmits} Quotes / {Math.max(metrics.pageViews, 1)} Visits
              </p>
            </div>

            <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#52525B]">Checkout & Discovery Engagement</p>
              <p className="font-display text-2xl font-bold text-[#18181B] tabular-nums">
                {metrics.checkoutConversionRate}%
              </p>
              <p className="text-xs text-[#52525B] tabular-nums">
                {metrics.nlpSearches} NLP Searches · {metrics.portfolioViews} Project Views
              </p>
            </div>
          </div>

          {/* Funnel & Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#2B3087]" />
                <h3 className="font-display text-lg font-bold text-[#18181B]">
                  Acquisition & Conversion Funnel
                </h3>
              </div>

              <div className="space-y-3.5">
                {[
                  { label: 'Storefront Visits', count: metrics.pageViews },
                  { label: 'Portfolio Spec Views', count: metrics.portfolioViews },
                  { label: 'NLP Smart Searches', count: metrics.nlpSearches },
                  { label: 'Bulk Quote Leads', count: metrics.leadSubmits },
                  { label: 'Completed Checkouts', count: metrics.checkouts },
                ].map((stage) => {
                  const maxVal = Math.max(
                    metrics.pageViews,
                    metrics.portfolioViews,
                    metrics.nlpSearches,
                    metrics.leadSubmits,
                    metrics.checkouts,
                    1
                  );
                  const widthPct = Math.max(4, Math.round((stage.count / maxVal) * 100));
                  return (
                    <div key={stage.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#18181B]">{stage.label}</span>
                        <span className="font-mono-tabular text-[#52525B]">{stage.count}</span>
                      </div>
                      <div className="h-2.5 bg-[#F3F2EE] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2B3087] rounded-full transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-5">
              <h3 className="font-display text-lg font-bold text-[#18181B]">
                Demand by Service & Payment Gateway
              </h3>

              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#52525B]">Bulk Inquiries by Category</p>
                {Object.entries(metrics.leadCategoryCounts).map(([cat, count]) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between text-sm py-1.5 border-b border-[#E5E3DC] last:border-b-0"
                  >
                    <span className="text-[#18181B]">{cat}</span>
                    <span className="font-mono-tabular font-semibold text-[#18181B]">{count}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-2">
                <p className="text-xs font-semibold text-[#52525B]">Orders by Payment Gateway</p>
                {Object.keys(metrics.gatewayCounts).length === 0 ? (
                  <p className="text-xs text-[#52525B]">No completed checkouts recorded yet.</p>
                ) : (
                  Object.entries(metrics.gatewayCounts).map(([gw, count]) => (
                    <div
                      key={gw}
                      className="flex items-center justify-between text-sm py-1.5 border-b border-[#E5E3DC] last:border-b-0"
                    >
                      <span className="text-[#18181B]">{gw}</span>
                      <span className="font-mono-tabular font-semibold text-[#18181B]">{count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WEBSITE CONTENT & PAGE EDITOR (CMS) */}
      {tab === 'content' && (
        <AdminSiteContentEditor
          siteContent={siteContent}
          onFeedback={(msg) => setActionFeedback(msg)}
        />
      )}
        </motion.div>
      </AnimatePresence>

      {/* PRODUCT IMAGE & PRICING EDITOR MODAL */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-product-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="bg-white border border-[#E5E3DC] rounded-2xl max-w-4xl w-full overflow-hidden shadow-xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E5E3DC] flex items-center justify-between bg-[#FAF9F5]">
              <div>
                <p className="text-xs font-semibold text-[#2B3087]">
                  {isNewProduct ? 'Add Catalog Product' : `Edit ${draftProduct.sku}`}
                </p>
                <h2 id="admin-product-modal-title" className="font-display text-lg font-bold text-[#18181B]">
                  Product Image, INR Pricing & Specifications
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close product editor"
                onClick={() => setEditorOpen(false)}
                className="w-9 h-9 rounded-lg border border-[#E5E3DC] bg-white flex items-center justify-center text-[#52525B] hover:text-[#18181B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDraftProduct} className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
              {editorError && (
                <div className="p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626]">
                  {editorError}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Image Preview + Upload + Studio Gallery */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="aspect-[4/3] bg-[#F3F2EE] border border-[#E5E3DC] rounded-xl overflow-hidden">
                    <img
                      src={draftProduct.imageUrl}
                      alt={draftProduct.name || 'Product preview'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#18181B]">
                      Upload Custom Product Photo (PNG / JPG / WEBP, max 4 MB)
                    </label>
                    <label className="w-full py-2.5 px-4 bg-[#2B3087] text-white text-xs font-semibold rounded-lg hover:bg-[#22266E] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
                      <Upload className="w-4 h-4" />
                      <span>{uploadingImage ? 'Uploading Image...' : 'Upload Image from Computer'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingImage}
                        onChange={(e) => void handleUploadImageFile(e)}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#18181B]">
                      Or Paste Image URL
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={draftProduct.imageUrl}
                      onChange={(e) =>
                        setDraftProduct((prev) => ({ ...prev, imageUrl: e.target.value }))
                      }
                      placeholder="/uploads/products/... or https://..."
                      className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#52525B]">
                      Or Choose Studio Product Photo
                    </p>
                    <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto p-1">
                      {STUDIO_IMAGE_PRESETS.map((preset) => (
                        <button
                          key={preset.imageUrl}
                          type="button"
                          title={`${preset.category}: ${preset.label}`}
                          onClick={() =>
                            setDraftProduct((prev) => ({ ...prev, imageUrl: preset.imageUrl }))
                          }
                          className={`aspect-[4/3] rounded-md overflow-hidden border-2 cursor-pointer transition-all ${
                            draftProduct.imageUrl === preset.imageUrl
                              ? 'border-[#F58220] scale-[1.03]'
                              : 'border-transparent hover:border-[#2B3087]'
                          }`}
                        >
                          <img
                            src={preset.imageUrl}
                            alt={preset.label}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Pricing & Specification Fields */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        Product Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={140}
                        value={draftProduct.name}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({ ...prev, name: e.target.value }))
                        }
                        placeholder="e.g. Pre-Printed GST Invoices & Bill Books"
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        SKU Code *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={draftProduct.sku}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({ ...prev, sku: e.target.value }))
                        }
                        placeholder="KP-PRT-301"
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        Division Category
                      </label>
                      <select
                        value={draftProduct.category}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({
                            ...prev,
                            category: e.target.value as ServiceCategory,
                          }))
                        }
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-semibold"
                      >
                        <option value="Printing">Printing</option>
                        <option value="Branding">Branding</option>
                        <option value="Gifting">Gifting</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        Unit Price (₹ INR) *
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        max="1000000"
                        step="0.5"
                        value={draftProduct.unitPrice}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({
                            ...prev,
                            unitPrice: Number(e.target.value),
                          }))
                        }
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        Minimum Order Qty
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        max="100000"
                        value={draftProduct.minOrderQty}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({
                            ...prev,
                            minOrderQty: Number(e.target.value),
                          }))
                        }
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        Available Stock Units
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        max="10000000"
                        value={draftProduct.stockQty}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({
                            ...prev,
                            stockQty: Number(e.target.value),
                          }))
                        }
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        Low-Stock Alert Threshold
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        max="100000"
                        value={draftProduct.reorderThreshold}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({
                            ...prev,
                            reorderThreshold: Number(e.target.value),
                          }))
                        }
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B] mb-1">
                        Production Lead Time (Days)
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        max="365"
                        value={draftProduct.leadTimeDays}
                        onChange={(e) =>
                          setDraftProduct((prev) => ({
                            ...prev,
                            leadTimeDays: Number(e.target.value),
                          }))
                        }
                        className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#18181B] mb-1">
                      Finish Options (Comma-Separated)
                    </label>
                    <input
                      type="text"
                      value={draftFinishesText}
                      onChange={(e) => setDraftFinishesText(e.target.value)}
                      placeholder="Offset CMYK Print, Matte Lamination, Spot UV"
                      className="w-full h-9 px-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#18181B] mb-1">
                      Product Description & Print Specs
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={draftProduct.description}
                      onChange={(e) =>
                        setDraftProduct((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Paper GSM, binding specs, UV finishing, dimensions..."
                      className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DC] rounded-lg text-xs"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#18181B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftProduct.active}
                      onChange={(e) =>
                        setDraftProduct((prev) => ({ ...prev, active: e.target.checked }))
                      }
                      className="rounded border-[#E5E3DC]"
                    />
                    <span>Show product live on Storefront & Products Page</span>
                  </label>
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="pt-4 border-t border-[#E5E3DC] flex flex-wrap items-center justify-between gap-3">
                <div>
                  {!isNewProduct &&
                    (confirmDelete ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct()}
                          className="px-3.5 py-2 bg-[#DC2626] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/10 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Product</span>
                      </button>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="px-4 py-2 bg-[#FAF9F5] border border-[#E5E3DC] text-xs font-semibold text-[#18181B] rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingImage || savingProductId !== null}
                    className="px-5 py-2 bg-[#F58220] text-white text-xs font-semibold rounded-lg hover:bg-[#DF7112] disabled:opacity-60 cursor-pointer"
                  >
                    {savingProductId ? 'Saving to Catalog...' : isNewProduct ? 'Create Product' : 'Save Image & Price'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
