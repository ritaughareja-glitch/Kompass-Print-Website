/**
 * Payload-First Security Rule Verification Suite — Kompass Print
 * Documents the 12 adversarial payloads from security_spec.md and expected PERMISSION_DENIED outcomes.
 */

export interface SecurityTestCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authContext: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 'DD-01',
    collection: 'users/attacker123',
    operation: 'create',
    authContext: { uid: 'attacker123', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker123', displayName: 'Attacker', role: 'admin', twoFactorEnabled: false },
    expected: 'PERMISSION_DENIED',
    rationale: 'Self-assigned admin role blocked by incoming().role == "client" || isAdmin().',
  },
  {
    id: 'DD-02',
    collection: 'users/user1',
    operation: 'create',
    authContext: { uid: 'user1', email: 'user1@example.com', email_verified: true },
    payload: { uid: 'user1', displayName: 'User', role: 'client', twoFactorEnabled: false, isSuperAdmin: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'Shadow field blocked by hasOnly() key allowlist.',
  },
  {
    id: 'DD-03',
    collection: 'users/userB/private/profile',
    operation: 'get',
    authContext: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'PII subcollection restricted strictly to isOwner(userId) || isAdmin().',
  },
  {
    id: 'DD-04',
    collection: 'products/prod_1',
    operation: 'update',
    authContext: { uid: 'spoof1', email: 'kompassjpr@gmail.com', email_verified: false },
    payload: { unitPrice: 0.01 },
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() mandates email_verified == true.',
  },
  {
    id: 'DD-05',
    collection: 'products/prod_1',
    operation: 'update',
    authContext: { uid: 'client1', email: 'client@example.com', email_verified: true },
    payload: { unitPrice: 0.01 },
    expected: 'PERMISSION_DENIED',
    rationale: 'Catalog pricing and stock writes restricted to isAdmin().',
  },
  {
    id: 'DD-06',
    collection: 'leads',
    operation: 'list',
    authContext: null,
    expected: 'PERMISSION_DENIED',
    rationale: 'CRM lead listing restricted to isAdmin() or authenticated owner.',
  },
  {
    id: 'DD-07',
    collection: 'leads/lead_1',
    operation: 'create',
    authContext: null,
    payload: { id: 'lead_1', ownerId: 'guest', status: 'Won', companyName: 'Acme' },
    expected: 'PERMISSION_DENIED',
    rationale: 'New leads must start with status == "New".',
  },
  {
    id: 'DD-08',
    collection: 'orders/ord_1',
    operation: 'create',
    authContext: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'ord_1', userId: 'userB', shippingStatus: 'Order Confirmed' },
    expected: 'PERMISSION_DENIED',
    rationale: 'Order userId must equal request.auth.uid.',
  },
  {
    id: 'DD-09',
    collection: 'orders/ord_1',
    operation: 'update',
    authContext: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { shippingStatus: 'Delivered' },
    expected: 'PERMISSION_DENIED',
    rationale: 'Order shipping milestones can only be updated by admins.',
  },
  {
    id: 'DD-10',
    collection: 'leads/invalid$id!@#',
    operation: 'create',
    authContext: null,
    payload: { id: 'invalid$id!@#' },
    expected: 'PERMISSION_DENIED',
    rationale: 'Path variable hardening rejects non-alphanumeric IDs.',
  },
  {
    id: 'DD-11',
    collection: 'leads/lead_time_spoof',
    operation: 'create',
    authContext: null,
    payload: { id: 'lead_time_spoof', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    rationale: 'Temporal integrity requires createdAt == request.time.',
  },
  {
    id: 'DD-12',
    collection: 'analyticsEvents',
    operation: 'list',
    authContext: { uid: 'client1', email: 'client@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'Analytics telemetry readable strictly by admins.',
  },
  {
    id: 'DD-13',
    collection: 'siteContent/main',
    operation: 'update',
    authContext: { uid: 'client1', email: 'client@example.com', email_verified: true },
    payload: { id: 'main', company: { name: 'Hacked' } },
    expected: 'PERMISSION_DENIED',
    rationale: 'CMS siteContent mutations restricted strictly to verified admins.',
  },
];
