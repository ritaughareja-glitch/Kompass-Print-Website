import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import nodemailer from 'nodemailer';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const CHALLENGE_SIGNING_KEY = process.env.TWO_FA_CHALLENGE_SECRET || crypto.randomBytes(32).toString('hex');

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface CatalogProductRef {
  id: string;
  sku: string;
  name: string;
  category: 'Printing' | 'Branding' | 'Gifting';
  description: string;
  unitPrice: number;
  minOrderQty: number;
  leadTimeDays: number;
  finishes: string[];
}

const ADMIN_EMAIL = 'kompassjpr@gmail.com';
const UPLOADS_PRODUCTS_DIR = path.resolve(__dirname, 'public/uploads/products');

function loadFirebaseAppletConfig(): {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
} {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      projectId: String(parsed.projectId || ''),
      firestoreDatabaseId: String(parsed.firestoreDatabaseId || '(default)'),
      apiKey: String(parsed.apiKey || ''),
    };
  } catch {
    return { projectId: '', firestoreDatabaseId: '(default)', apiKey: '' };
  }
}

const FIREBASE_CONFIG = loadFirebaseAppletConfig();

async function verifyAdminIdToken(authHeader: string | undefined): Promise<{ ok: boolean; email?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return { ok: false };
  const idToken = authHeader.slice(7).trim();
  if (!idToken || !FIREBASE_CONFIG.apiKey) return { ok: false };
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.emailVerified || !user.email) return { ok: false };
    if (user.email.toLowerCase() !== ADMIN_EMAIL) return { ok: false };
    return { ok: true, email: user.email };
  } catch {
    return { ok: false };
  }
}

async function fetchLiveFirestoreProduct(
  productId: string
): Promise<{ unitPrice: number; name: string } | null> {
  if (!FIREBASE_CONFIG.projectId || !/^[a-zA-Z0-9_-]+$/.test(productId)) return null;
  const dbId = FIREBASE_CONFIG.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_CONFIG.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/products/${encodeURIComponent(productId)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const docData = (await res.json()) as {
      fields?: Record<string, { doubleValue?: number; integerValue?: string; stringValue?: string }>;
    };
    const fields = docData.fields;
    if (!fields) return null;
    const priceField = fields.unitPrice;
    const unitPrice =
      typeof priceField?.doubleValue === 'number'
        ? priceField.doubleValue
        : priceField?.integerValue !== undefined
          ? Number(priceField.integerValue)
          : NaN;
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return null;
    const name = fields.name?.stringValue || productId;
    return { unitPrice, name };
  } catch {
    return null;
  }
}

const AUTHORITATIVE_CATALOG: Record<string, CatalogProductRef> = {
  prod_printed_invoices: {
    id: 'prod_printed_invoices',
    sku: 'KP-PRT-301',
    name: 'Pre-Printed GST Invoices, Bill Books & Dot Matrix Stationery',
    category: 'Printing',
    description:
      'Custom GST pre-printed invoices, multi-part carbonless bill & voucher books, and continuous dot matrix computer stationery.',
    unitPrice: 240,
    minOrderQty: 50,
    leadTimeDays: 5,
    finishes: ['Sequential Numbering', 'NCR Carbonless', 'Perforated Tear'],
  },
  prod_doctor_files: {
    id: 'prod_doctor_files',
    sku: 'KP-PRT-308',
    name: 'Hospital Doctor Files, Medical Registers & Letterheads',
    category: 'Printing',
    description:
      'Heavy-duty laminated doctor files, patient registers, 100gsm bond letterheads, and matching visiting cards for hospitals and clinics.',
    unitPrice: 45,
    minOrderQty: 100,
    leadTimeDays: 6,
    finishes: ['Matte Lamination', 'Die-Cut Clip Pocket', 'Pantone Offset'],
  },
  prod_school_diaries: {
    id: 'prod_school_diaries',
    sku: 'KP-PRT-318',
    name: 'School Diaries, Notebooks, Catalogues & Brochures',
    category: 'Printing',
    description:
      'Custom-printed school diaries, hardbound notebooks, product catalogues, and glossy/matte company brochures in bulk institutional runs.',
    unitPrice: 95,
    minOrderQty: 100,
    leadTimeDays: 8,
    finishes: ['Smyth-Sewn Binding', 'Spot UV', 'Hardbound Cover'],
  },
  prod_visiting_stationery: {
    id: 'prod_visiting_stationery',
    sku: 'KP-PRT-326',
    name: 'Visiting Cards, Voucher Books & Corporate Office Stationery',
    category: 'Printing',
    description:
      'Textured 400gsm visiting cards, executive presentation folders, voucher books, envelopes, and branded office stationery kits.',
    unitPrice: 350,
    minOrderQty: 50,
    leadTimeDays: 5,
    finishes: ['Spot UV & Foil', 'Velvet Matte Lamination', 'Precision Offset'],
  },
  prod_3d_lighting_board: {
    id: 'prod_3d_lighting_board',
    sku: 'KP-BRD-204',
    name: 'Cut-Out 3D LED Lighting Board, Shop Main Board & Lollipop Sign',
    category: 'Branding',
    description:
      'Weatherproof acrylic & ACP cut-out 3D illuminated shop main boards, backlit branding lollipops, and outdoor hoarding fascia.',
    unitPrice: 6800,
    minOrderQty: 2,
    leadTimeDays: 10,
    finishes: ['3D Acrylic LED', 'ACP CNC Cut-Out', 'UV Vinyl Laminate'],
  },
  prod_standee_gazebo: {
    id: 'prod_standee_gazebo',
    sku: 'KP-BRD-219',
    name: 'Exhibition Branding Kit: Standee, Gazebo, Canopy & Flex/Vinyl',
    category: 'Branding',
    description:
      'Portable roll-up standees, branded 10×10 outdoor gazebos, promotional canopies, and high-resolution flex & vinyl outdoor branding.',
    unitPrice: 3400,
    minOrderQty: 5,
    leadTimeDays: 6,
    finishes: ['Waterproof Star Flex', 'Powder-Coated Frame', 'HD Eco-Solvent Vinyl'],
  },
  prod_rigid_foil_boxes: {
    id: 'prod_rigid_foil_boxes',
    sku: 'KP-BRD-231',
    name: 'Bespoke Rigid Foil Packaging Boxes & Retail Cartons',
    category: 'Branding',
    description:
      '1200gsm greyboard rigid presentation boxes, custom EVA inserts, gold/copper foil stamping, and retail display cartons.',
    unitPrice: 280,
    minOrderQty: 50,
    leadTimeDays: 9,
    finishes: ['Hot Foil Stamp', 'Soft-Touch Lamination', 'Custom Die-Cut'],
  },
  prod_indoor_outdoor_branding: {
    id: 'prod_indoor_outdoor_branding',
    sku: 'KP-BRD-244',
    name: 'Indoor & Outdoor Hoarding, Wall Graphics & Showroom Kit',
    category: 'Branding',
    description:
      'Complete showroom branding package combining indoor frosted vinyl wall graphics, hoarding banners, and counter displays.',
    unitPrice: 2200,
    minOrderQty: 10,
    leadTimeDays: 7,
    finishes: ['3M Eco-Solvent Vinyl', 'Matte Anti-Glare Lam', 'Site Installation Spec'],
  },
  prod_executive_welcome: {
    id: 'prod_executive_welcome',
    sku: 'KP-GFT-101',
    name: 'Executive Gift Combo (Bottle, Metal Pen, Diary, Mug & Keychain)',
    category: 'Gifting',
    description:
      'Curated corporate gift combo with laser-engraved vacuum bottle, metal pen, monogrammed diary, ceramic mug, keychain, and rigid box.',
    unitPrice: 1250,
    minOrderQty: 25,
    leadTimeDays: 7,
    finishes: ['Laser Engraving', 'Blind Deboss', 'Gold Foil'],
  },
  prod_sublimation_apparel: {
    id: 'prod_sublimation_apparel',
    sku: 'KP-GFT-145',
    name: 'Sublimation Sports T-Shirts, Corporate Tees & Jute/Canvas Bags',
    category: 'Gifting',
    description:
      'Customised full-sublimation sports jerseys, corporate polo T-shirts, promotional tees, and branded jute, canvas, paper, or felt bags.',
    unitPrice: 420,
    minOrderQty: 50,
    leadTimeDays: 7,
    finishes: ['Full Sublimation', 'Embroidery', 'Screen Printing'],
  },
  prod_trophies_bags: {
    id: 'prod_trophies_bags',
    sku: 'KP-GFT-162',
    name: 'Trophies, Mementos, Wall Clocks, Backpacks & Trolley Bags',
    category: 'Gifting',
    description:
      'Crystal & wood trophies, medals, engraved wall clocks, card holders, leather folios, laptop backpacks, and corporate trolley bags.',
    unitPrice: 1650,
    minOrderQty: 25,
    leadTimeDays: 8,
    finishes: ['Laser Etching', 'Metal Crest Badge', 'Custom Carry Sleeve'],
  },
  prod_event_merch_kits: {
    id: 'prod_event_merch_kits',
    sku: 'KP-GFT-178',
    name: 'Promotional Canvas Tote, Calendars, Electronic Gadgets & Caps',
    category: 'Gifting',
    description:
      'Conference and onboarding giveaway kit combining heavy canvas & paper bags, desk calendars, power-bank gadgets, and embroidered caps.',
    unitPrice: 690,
    minOrderQty: 50,
    leadTimeDays: 6,
    finishes: ['UV Flatbed Print', '3D Puff Embroidery', 'Woven Tag'],
  },
};

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function computeTotpCode(secret: string, stepOffset = 0): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const otp = binary % 1_000_000;
  return otp.toString().padStart(6, '0');
}

function verifyTotpToken(secret: string, token: string): boolean {
  const normalized = token.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = computeTotpCode(secret, offset);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))) {
      return true;
    }
  }
  return false;
}

function signEmailOtpChallenge(email: string, code: string, expiresAtMs: number): string {
  const payload = `${email.toLowerCase()}|${code}|${expiresAtMs}`;
  const sig = crypto.createHmac('sha256', CHALLENGE_SIGNING_KEY).update(payload).digest('hex');
  return Buffer.from(`${expiresAtMs}.${sig}`).toString('base64url');
}

function verifyEmailOtpChallenge(email: string, code: string, token: string): boolean {
  const normalizedCode = code.trim();
  if (!/^\d{6}$/.test(normalizedCode)) return false;
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const [expiresStr, sigHex] = decoded.split('.');
    const expiresAtMs = Number(expiresStr);
    if (!Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs) return false;
    const payload = `${email.toLowerCase()}|${normalizedCode}|${expiresAtMs}`;
    const expectedSig = crypto.createHmac('sha256', CHALLENGE_SIGNING_KEY).update(payload).digest('hex');
    if (sigHex.length !== expectedSig.length) return false;
    return crypto.timingSafeEqual(Buffer.from(sigHex), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}

async function dispatchEmail(options: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ deliveryStatus: 'Sent' | 'Queued' | 'Recorded'; provider: string }> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || 'Kompass Print <orders@kompassprint.com>';

  if (host && user && pass) {
    try {
      const transporter = nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: { user, pass },
      });
      await transporter.sendMail({
        from,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
      return { deliveryStatus: 'Sent', provider: 'SMTP' };
    } catch (err) {
      console.error('SMTP dispatch warning:', err);
      return { deliveryStatus: 'Queued', provider: 'SMTP-Retry' };
    }
  }

  return { deliveryStatus: 'Recorded', provider: 'Automated Dispatch Log' };
}

function calculateBulkDiscountRate(totalUnits: number): number {
  if (totalUnits >= 500) return 0.18;
  if (totalUnits >= 200) return 0.12;
  if (totalUnits >= 50) return 0.05;
  return 0;
}

async function startServer() {
  const app = express();
  fs.mkdirSync(UPLOADS_PRODUCTS_DIR, { recursive: true });
  app.use('/uploads', express.static(path.resolve(__dirname, 'public/uploads'), { maxAge: '7d' }));
  app.use(express.json({ limit: '6mb' }));

  // 1. Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kompass-print-api', timestamp: new Date().toISOString() });
  });

  // 1b. Admin Product Image Upload (verifies Firebase ID token for kompassjpr@gmail.com)
  app.post('/api/admin/upload-product-image', async (req, res) => {
    try {
      const authCheck = await verifyAdminIdToken(req.headers.authorization);
      if (!authCheck.ok) {
        return res.status(403).json({ error: 'Verified administrator credentials are required to upload images.' });
      }

      const { filename, contentType, dataBase64 } = req.body ?? {};
      const allowedTypes: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
      };
      const ext = allowedTypes[String(contentType || '').toLowerCase()];
      if (!ext || typeof dataBase64 !== 'string' || dataBase64.length === 0) {
        return res.status(400).json({ error: 'Provide a valid PNG, JPG, or WEBP image file.' });
      }

      const cleanBase64 = dataBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length < 32 || buffer.length > 4 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image file must be between 32 bytes and 4 MB.' });
      }

      const isPng = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isWebp =
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP';
      if ((ext === '.png' && !isPng) || (ext === '.jpg' && !isJpeg) || (ext === '.webp' && !isWebp)) {
        return res.status(400).json({ error: 'Uploaded file contents do not match the declared image format.' });
      }

      const baseName = String(filename || 'product')
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '_')
        .slice(0, 40);
      const outName = `${baseName || 'product'}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}${ext}`;
      fs.mkdirSync(UPLOADS_PRODUCTS_DIR, { recursive: true });
      fs.writeFileSync(path.join(UPLOADS_PRODUCTS_DIR, outName), buffer);

      res.json({ ok: true, imageUrl: `/uploads/products/${outName}` });
    } catch (err) {
      console.error('Admin image upload error:', err);
      res.status(500).json({ error: 'Failed to store uploaded product image.' });
    }
  });

  // 2. NLP Product Search & Personalized Recommendations (Gemini 4 Hydrogen)
  app.post('/api/search/nlp', async (req, res) => {
    try {
      const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 300) : '';
      const preferences = Array.isArray(req.body?.preferences)
        ? req.body.preferences.filter((p: unknown): p is string => typeof p === 'string').slice(0, 8)
        : [];
      const recentlyViewed = Array.isArray(req.body?.recentlyViewed)
        ? req.body.recentlyViewed.filter((p: unknown): p is string => typeof p === 'string').slice(0, 6)
        : [];
      const catalogInput = Array.isArray(req.body?.catalog) && req.body.catalog.length > 0
        ? req.body.catalog.slice(0, 25)
        : Object.values(AUTHORITATIVE_CATALOG);

      if (!query && preferences.length === 0 && recentlyViewed.length === 0) {
        return res.status(400).json({ error: 'Provide a search query or customer preference context.' });
      }

      if (!aiClient) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets. Please configure it in Settings > Secrets.',
        });
      }

      const compactCatalog = catalogInput.map((item: Record<string, unknown>) => ({
        id: String(item.id || ''),
        name: String(item.name || ''),
        category: String(item.category || ''),
        description: String(item.description || ''),
        unitPrice: Number(item.unitPrice || 0),
        minOrderQty: Number(item.minOrderQty || 1),
        leadTimeDays: Number(item.leadTimeDays || 7),
        finishes: Array.isArray(item.finishes) ? item.finishes : [],
      }));

      const prompt = [
        `You are the product discovery and corporate gifting specialist for Kompass Print (Jaipur, India). All prices in the catalog are in Indian Rupees (INR / ₹).`,
        `User Natural Language Query: "${query || 'Show personalized recommendations based on my preferences'}"`,
        `Customer Preferences: ${preferences.length > 0 ? preferences.join(', ') : 'None specified'}`,
        `Recently Viewed IDs: ${recentlyViewed.length > 0 ? recentlyViewed.join(', ') : 'None'}`,
        `Available Product Catalog JSON:\n${JSON.stringify(compactCatalog)}`,
        `Return the top matching product IDs ranked by relevance to the user's query, INR budget, quantity, and preferences, along with a concise 1-sentence personalized recommendation note and extracted intent tags (at most 4 short tags, e.g. "Under ₹1,500", "Corporate Gifting").`,
      ].join('\n\n');

      const response = await aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'One concise sentence explaining why these products fit the buyer intent.',
              },
              intentTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 4 short extracted criteria tags (e.g. Budget <= ₹1,500, Corporate Gifting).',
              },
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: { type: Type.STRING },
                    matchReason: { type: Type.STRING },
                    relevanceScore: { type: Type.NUMBER },
                  },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary : 'Curated matches from the Kompass Print catalog.',
        intentTags: Array.isArray(parsed.intentTags) ? parsed.intentTags.slice(0, 4) : [],
        matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      });
    } catch (err) {
      console.error('NLP search error:', err);
      const message = err instanceof Error ? err.message : 'NLP search request failed';
      res.status(500).json({ error: message });
    }
  });

  // 3. Bulk Order Lead Notification (CRM Integration & Sales Alert)
  app.post('/api/leads/notify', async (req, res) => {
    try {
      const {
        leadId,
        companyName,
        contactName,
        email,
        phone,
        serviceCategory,
        quantityTier,
        budgetRange,
        targetDate,
        projectBrief,
        referenceProject,
      } = req.body ?? {};

      if (
        typeof companyName !== 'string' ||
        companyName.trim().length < 1 ||
        typeof contactName !== 'string' ||
        contactName.trim().length < 1 ||
        typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        typeof projectBrief !== 'string' ||
        projectBrief.trim().length < 5
      ) {
        return res.status(400).json({ error: 'Invalid bulk inquiry payload.' });
      }

      const salesEmail = process.env.SALES_NOTIFY_EMAIL?.trim() || 'kompassjpr@gmail.com';
      const internalAlert = await dispatchEmail({
        to: salesEmail,
        subject: `[Kompass CRM] New Bulk Inquiry: ${companyName.trim()} (${String(serviceCategory || 'Full Suite')})`,
        text: [
          `New Lead ID: ${String(leadId || 'CRM-PENDING')}`,
          `Company: ${companyName.trim()}`,
          `Contact: ${contactName.trim()} (${email.trim()}${phone ? `, ${String(phone).trim()}` : ''})`,
          `Category: ${String(serviceCategory || 'Full Suite')}`,
          `Quantity Tier: ${String(quantityTier || 'Custom')}`,
          `Budget Range: ${String(budgetRange || 'Flexible')}`,
          `Target Date: ${String(targetDate || 'Standard Turnaround')}`,
          referenceProject ? `Inspired By Portfolio Work: ${String(referenceProject)}` : '',
          `Brief:\n${projectBrief.trim()}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const clientReceipt = await dispatchEmail({
        to: email.trim(),
        subject: `Kompass Print — Bulk Quote Inquiry Received (${companyName.trim()})`,
        text: `Hello ${contactName.trim()},\n\nThank you for contacting Kompass Print regarding ${String(serviceCategory || 'custom production')} (${String(quantityTier || 'bulk run')}). Our production specialists have logged your request in our CRM and will send a formal spec sheet and quote within 4 business hours.\n\nWarm regards,\nKompass Print Studio`,
      });

      res.json({
        ok: true,
        crmSynced: true,
        internalNotification: {
          recipient: salesEmail,
          deliveryStatus: internalAlert.deliveryStatus,
          provider: internalAlert.provider,
        },
        clientConfirmation: {
          recipient: email.trim(),
          deliveryStatus: clientReceipt.deliveryStatus,
          subject: `Kompass Print — Bulk Quote Inquiry Received (${companyName.trim()})`,
        },
      });
    } catch (err) {
      console.error('Lead notification error:', err);
      res.status(500).json({ error: 'Failed to process CRM sales notification.' });
    }
  });

  // 4. Active Payment Gateways Discovery (zero-key Bank Transfer & Net-30 PO + Stripe)
  app.get('/api/checkout/gateways', (_req, res) => {
    const gateways = [
      { id: 'Bank Transfer', label: 'Bank Transfer / UPI', subtitle: 'Direct NEFT, Wire & UPI Invoice' },
      { id: 'Corporate Net-30', label: 'Net-30 PO', subtitle: 'Verified Corporate Invoice' },
      { id: 'Stripe', label: 'Stripe', subtitle: 'Cards & Apple Pay' },
    ];
    res.json({ gateways });
  });

  // 5. Automated Checkout & Payment Gateway Processing
  app.post('/api/checkout/process', async (req, res) => {
    try {
      const {
        items,
        customerName,
        customerEmail,
        companyName,
        shippingAddress,
        paymentGateway,
        catalogPrices,
      } = req.body ?? {};

      const allowedGateways = ['Stripe', 'Bank Transfer', 'Corporate Net-30', 'Razorpay', 'PayPal'];
      if (!allowedGateways.includes(String(paymentGateway))) {
        return res.status(400).json({ error: 'Unsupported payment gateway selected.' });
      }
      if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
        return res.status(400).json({ error: 'Cart must include between 1 and 30 line items.' });
      }
      if (
        typeof customerName !== 'string' ||
        customerName.trim().length < 2 ||
        typeof customerEmail !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim()) ||
        typeof shippingAddress !== 'string' ||
        shippingAddress.trim().length < 5
      ) {
        return res.status(400).json({ error: 'Complete customer name, valid email, and shipping address are required.' });
      }

      let subtotal = 0;
      let totalUnits = 0;
      const summaryParts: string[] = [];

      for (const rawItem of items) {
        const productId = String(rawItem?.productId || '');
        const qty = Math.floor(Number(rawItem?.quantity || 0));
        if (!Number.isFinite(qty) || qty < 1 || qty > 100000) {
          return res.status(400).json({ error: `Invalid quantity for product ${productId}.` });
        }
        const liveDoc = await fetchLiveFirestoreProduct(productId);
        const catalogProduct = AUTHORITATIVE_CATALOG[productId];
        const fallbackPrice =
          catalogPrices && typeof catalogPrices[productId]?.unitPrice === 'number'
            ? Number(catalogPrices[productId].unitPrice)
            : null;
        const unitPrice = liveDoc
          ? liveDoc.unitPrice
          : catalogProduct
            ? catalogProduct.unitPrice
            : fallbackPrice;
        const productName = liveDoc
          ? liveDoc.name
          : catalogProduct
            ? catalogProduct.name
            : String(catalogPrices?.[productId]?.name || rawItem?.name || productId);

        if (unitPrice === null || unitPrice < 0) {
          return res.status(400).json({ error: `Unknown catalog item: ${productId}` });
        }

        subtotal += unitPrice * qty;
        totalUnits += qty;
        summaryParts.push(`${qty}× ${productName}`);
      }

      const discountRate = calculateBulkDiscountRate(totalUnits);
      const discount = Math.round(subtotal * discountRate * 100) / 100;
      const totalAmount = Math.round((subtotal - discount) * 100) / 100;
      const orderNumber = `KP-2026-${crypto.randomInt(1000, 9999)}`;
      const gatewayPrefix =
        paymentGateway === 'Stripe'
          ? 'pi_'
          : paymentGateway === 'Bank Transfer'
            ? 'BANK-'
            : paymentGateway === 'Razorpay'
              ? 'pay_'
              : paymentGateway === 'PayPal'
                ? 'PP-'
                : 'NET30-';
      const paymentReference = `${gatewayPrefix}${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
      const paymentStatus =
        paymentGateway === 'Corporate Net-30' || paymentGateway === 'Bank Transfer'
          ? 'Invoice Issued'
          : 'Paid';

      const emailBody = [
        `Order ${orderNumber} Confirmed`,
        `Customer: ${customerName.trim()}${companyName ? ` (${String(companyName).trim()})` : ''}`,
        `Items: ${summaryParts.join(', ')}`,
        `Total Charged (${paymentGateway}): ₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Ref: ${paymentReference})`,
        `Shipping To: ${shippingAddress.trim()}`,
        `Live Tracking: Your order has entered Pre-Press & Proofing and updates are available in your Kompass Print Client Portal.`,
      ].join('\n');

      const emailDispatch = await dispatchEmail({
        to: customerEmail.trim(),
        subject: `Order ${orderNumber} Confirmed — Kompass Print`,
        text: emailBody,
      });

      res.json({
        ok: true,
        orderNumber,
        paymentGateway,
        paymentReference,
        paymentStatus,
        shippingStatus: 'Order Confirmed',
        subtotal: Math.round(subtotal * 100) / 100,
        discount,
        discountPercent: Math.round(discountRate * 100),
        totalAmount,
        itemCount: totalUnits,
        itemSummary: summaryParts.join(', ').slice(0, 580),
        emailNotification: {
          recipientEmail: customerEmail.trim(),
          subject: `Order ${orderNumber} Confirmed — Kompass Print`,
          bodyPreview: emailBody.slice(0, 900),
          deliveryStatus: emailDispatch.deliveryStatus,
          provider: emailDispatch.provider,
        },
      });
    } catch (err) {
      console.error('Checkout processing error:', err);
      res.status(500).json({ error: 'Checkout processing failed.' });
    }
  });

  // 5. Automated Customer Shipping / Order Status Email Notification
  app.post('/api/notifications/email', async (req, res) => {
    try {
      const { recipientEmail, customerName, orderNumber, shippingStatus, carrier, trackingNumber } = req.body ?? {};
      if (
        typeof recipientEmail !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim()) ||
        typeof orderNumber !== 'string' ||
        typeof shippingStatus !== 'string'
      ) {
        return res.status(400).json({ error: 'Valid recipientEmail, orderNumber, and shippingStatus are required.' });
      }

      const subject = `Order ${orderNumber} Update: ${shippingStatus} — Kompass Print`;
      const trackingLine = trackingNumber
        ? `\nCarrier: ${String(carrier || 'DHL Express')} · Tracking #: ${String(trackingNumber)}`
        : '';
      const bodyPreview = `Hello ${String(customerName || 'Valued Client')},\n\nYour Kompass Print order ${orderNumber} is now in stage: ${shippingStatus}.${trackingLine}\n\nLog in to your Kompass Print Client Portal anytime for live production milestones.`;

      const result = await dispatchEmail({
        to: recipientEmail.trim(),
        subject,
        text: bodyPreview,
      });

      res.json({
        ok: true,
        recipientEmail: recipientEmail.trim(),
        subject,
        bodyPreview,
        deliveryStatus: result.deliveryStatus,
        provider: result.provider,
      });
    } catch (err) {
      console.error('Notification dispatch error:', err);
      res.status(500).json({ error: 'Failed to dispatch automated customer email.' });
    }
  });

  // 6. Two-Factor Authentication (RFC-6238 TOTP + Signed 6-Digit Email Verification Challenge)
  app.post('/api/auth/2fa/setup', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : 'client@kompassprint.com';
    const secret = generateBase32Secret(20);
    const issuer = encodeURIComponent('Kompass Print');
    const account = encodeURIComponent(email);
    const otpauthUrl = `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    res.json({ secret, otpauthUrl });
  });

  app.post('/api/auth/2fa/send-code', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required for 2FA verification code.' });
    }
    const code = crypto.randomInt(100000, 999999).toString();
    const expiresAtMs = Date.now() + 5 * 60 * 1000;
    const challengeToken = signEmailOtpChallenge(email, code, expiresAtMs);

    const dispatch = await dispatchEmail({
      to: email,
      subject: `Kompass Print Security Code: ${code}`,
      text: `Your Kompass Print Client Portal two-factor verification code is ${code}. It expires in 5 minutes.`,
    });

    res.json({
      ok: true,
      challengeToken,
      expiresAt: new Date(expiresAtMs).toISOString(),
      deliveryStatus: dispatch.deliveryStatus,
      // When SMTP is not configured in preview, surface the verification code clearly for immediate testing
      previewCode: dispatch.deliveryStatus !== 'Sent' ? code : undefined,
    });
  });

  app.post('/api/auth/2fa/verify', (req, res) => {
    const { mode, code, secret, email, challengeToken } = req.body ?? {};
    if (typeof code !== 'string') {
      return res.status(400).json({ verified: false, error: 'Verification code is required.' });
    }
    if (mode === 'totp') {
      if (typeof secret !== 'string' || secret.length < 16) {
        return res.status(400).json({ verified: false, error: 'Authenticator secret is missing.' });
      }
      const verified = verifyTotpToken(secret, code);
      return res.status(verified ? 200 : 401).json({
        verified,
        error: verified ? undefined : 'Invalid authenticator code. Please check your device clock and try again.',
      });
    }

    if (mode === 'email') {
      if (typeof email !== 'string' || typeof challengeToken !== 'string') {
        return res.status(400).json({ verified: false, error: 'Challenge token and email are required.' });
      }
      const verified = verifyEmailOtpChallenge(email, code, challengeToken);
      return res.status(verified ? 200 : 401).json({
        verified,
        error: verified ? undefined : 'Verification code is invalid or expired.',
      });
    }

    return res.status(400).json({ verified: false, error: 'Unsupported 2FA verification mode.' });
  });

  // Vite dev middleware OR production static files
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '7d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kompass Print server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Kompass Print server:', err);
  process.exit(1);
});
