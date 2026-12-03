import { CheckCircle2, KeyRound, Lock, LogOut, Mail, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { formatInr, SHIPPING_MILESTONES } from '../data/catalogData';
import { db, handleFirestoreError, OperationType, signInWithGoogle, signOutUser } from '../lib/firebase';
import {
  subscribeUserLeads,
  subscribeUserNotifications,
  subscribeUserOrders,
  type ClientOrder,
  type CrmLead,
  type NotificationRecord,
  type UserPrivateProfile,
  type UserPublicProfile,
} from '../lib/firestoreStore';

interface ClientPortalProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  twoFactorVerified: boolean;
  onMarkTwoFactorVerified: () => void;
  onOpenAdmin: () => void;
  userPreferences: string[];
  onTogglePreference: (category: string) => void;
}

export function ClientPortal({
  user,
  authReady,
  isAdmin,
  twoFactorVerified,
  onMarkTwoFactorVerified,
  onOpenAdmin,
  userPreferences,
  onTogglePreference,
}: ClientPortalProps) {
  const [publicProfile, setPublicProfile] = useState<UserPublicProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<UserPrivateProfile | null>(null);
  const [orders, setOrders] = useState<ClientOrder[]>([]);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'orders' | 'inquiries' | 'notifications' | 'security'>('orders');

  // 2FA Setup & Challenge State
  const [setupSecret, setSetupSecret] = useState<string>('');
  const [setupUri, setSetupUri] = useState<string>('');
  const [totpCodeInput, setTotpCodeInput] = useState('');
  const [emailOtpChallenge, setEmailOtpChallenge] = useState<{
    token: string;
    previewCode?: string;
    deliveryStatus?: string;
  } | null>(null);
  const [emailCodeInput, setEmailCodeInput] = useState('');
  const [twoFaMessage, setTwoFaMessage] = useState<string | null>(null);
  const [twoFaError, setTwoFaError] = useState<string | null>(null);
  const [busy2fa, setBusy2fa] = useState(false);

  // Sync user public & private profile docs on sign-in
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setPublicProfile(null);
      setPrivateProfile(null);
      return;
    }

    const syncUser = async () => {
      const pubRef = doc(db, 'users', user.uid);
      const privRef = doc(db, 'users', user.uid, 'private', 'profile');

      try {
        const pubSnap = await getDoc(pubRef);
        if (!pubSnap.exists()) {
          const initialPub: Record<string, unknown> = {
            uid: user.uid,
            displayName: (user.displayName || user.email || 'Client').slice(0, 100),
            role: isAdmin ? 'admin' : 'client',
            twoFactorEnabled: false,
            preferences: userPreferences.slice(0, 8),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(pubRef, initialPub);
          setPublicProfile({
            uid: user.uid,
            displayName: String(initialPub.displayName),
            role: isAdmin ? 'admin' : 'client',
            twoFactorEnabled: false,
            preferences: userPreferences,
          });
        } else {
          setPublicProfile(pubSnap.data() as UserPublicProfile);
        }

        const privSnap = await getDoc(privRef);
        if (!privSnap.exists()) {
          await setDoc(privRef, {
            uid: user.uid,
            email: (user.email || '').slice(0, 200),
            updatedAt: serverTimestamp(),
          });
          setPrivateProfile({ uid: user.uid, email: user.email || '' });
        } else {
          setPrivateProfile(privSnap.data() as UserPrivateProfile);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }
    };

    void syncUser();
  }, [authReady, user, isAdmin]);

  const portalUnlocked = Boolean(
    user && user.emailVerified && (!publicProfile?.twoFactorEnabled || twoFactorVerified)
  );

  // Attach real-time Firestore listeners only once authenticated & 2FA unlocked
  useEffect(() => {
    if (!portalUnlocked || !user) return;
    const unsubOrders = subscribeUserOrders(user.uid, setOrders);
    const unsubLeads = subscribeUserLeads(user.uid, setLeads);
    const unsubNotifs = subscribeUserNotifications(user.uid, setNotifications);
    return () => {
      unsubOrders();
      unsubLeads();
      unsubNotifs();
    };
  }, [portalUnlocked, user]);

  const handleInitTotp = async () => {
    if (!user) return;
    setBusy2fa(true);
    setTwoFaError(null);
    setTwoFaMessage(null);
    try {
      const res = await fetch('/api/auth/2fa/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      });
      const data = await res.json();
      setSetupSecret(data.secret);
      setSetupUri(data.otpauthUrl);
    } catch {
      setTwoFaError('Failed to initialize 2FA authenticator secret.');
    } finally {
      setBusy2fa(false);
    }
  };

  const handleVerifyAndEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const activeSecret = setupSecret || privateProfile?.totpSecret || '';
    if (!activeSecret) {
      setTwoFaError('Generate a setup key first.');
      return;
    }

    setBusy2fa(true);
    setTwoFaError(null);
    try {
      const res = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'totp', code: totpCodeInput, secret: activeSecret }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        throw new Error(data.error || 'Invalid 6-digit authenticator code.');
      }

      await setDoc(
        doc(db, 'users', user.uid, 'private', 'profile'),
        {
          uid: user.uid,
          email: (user.email || '').slice(0, 200),
          totpSecret: activeSecret,
          twoFactorVerifiedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, 'users', user.uid),
        {
          twoFactorEnabled: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setPublicProfile((prev) => (prev ? { ...prev, twoFactorEnabled: true } : prev));
      setPrivateProfile((prev) => (prev ? { ...prev, totpSecret: activeSecret } : prev));
      setSetupSecret('');
      setTotpCodeInput('');
      setTwoFaMessage('Two-factor authentication verified and enabled.');
      onMarkTwoFactorVerified();
    } catch (err) {
      setTwoFaError(err instanceof Error ? err.message : '2FA verification failed.');
    } finally {
      setBusy2fa(false);
    }
  };

  const handleSendEmailOtp = async () => {
    if (!user?.email) return;
    setBusy2fa(true);
    setTwoFaError(null);
    setTwoFaMessage(null);
    try {
      const res = await fetch('/api/auth/2fa/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not issue 2FA email code.');
      setEmailOtpChallenge({
        token: data.challengeToken,
        previewCode: data.previewCode,
        deliveryStatus: data.deliveryStatus,
      });
      setTwoFaMessage(
        data.previewCode
          ? `Verification code generated (Preview Code: ${data.previewCode}).`
          : `A 6-digit verification code has been emailed to ${user.email}.`
      );
    } catch (err) {
      setTwoFaError(err instanceof Error ? err.message : 'Email OTP dispatch failed.');
    } finally {
      setBusy2fa(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !emailOtpChallenge) return;
    setBusy2fa(true);
    setTwoFaError(null);
    try {
      const res = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'email',
          email: user.email,
          code: emailCodeInput,
          challengeToken: emailOtpChallenge.token,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        throw new Error(data.error || 'Invalid email verification code.');
      }
      await setDoc(
        doc(db, 'users', user.uid, 'private', 'profile'),
        {
          uid: user.uid,
          twoFactorVerifiedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setEmailCodeInput('');
      setEmailOtpChallenge(null);
      setTwoFaMessage('Two-factor session verified.');
      onMarkTwoFactorVerified();
    } catch (err) {
      setTwoFaError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy2fa(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#52525B]">
        Initializing secure client portal...
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-4 py-20">
        <div className="bg-white border border-[#E5E3DC] rounded-2xl p-8 space-y-6 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#F3F2EE] border border-[#E5E3DC] flex items-center justify-center mx-auto text-[#18181B]">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-[#18181B]">
              Kompass Print Client Portal
            </h1>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Sign in securely with your verified Google account to view real-time production milestones, shipping tracking, automated invoices, and configure two-factor verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3 px-5 bg-[#1E40AF] text-white text-sm font-semibold rounded-lg hover:bg-[#1E3A8A] transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  // 2FA Gate when enabled and not yet verified for this session
  if (publicProfile?.twoFactorEnabled && !twoFactorVerified) {
    return (
      <section className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-[#E5E3DC] rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1E40AF]/10 text-[#1E40AF] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#18181B]">
                Two-Factor Verification Required
              </h1>
              <p className="text-xs text-[#52525B]">{user.email}</p>
            </div>
          </div>

          {twoFaError && (
            <div className="p-3 bg-[#DC2626]/5 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626]">
              {twoFaError}
            </div>
          )}
          {twoFaMessage && (
            <div className="p-3 bg-[#16A34A]/5 border border-[#16A34A]/30 rounded-lg text-xs text-[#16A34A]">
              {twoFaMessage}
            </div>
          )}

          {privateProfile?.totpSecret && (
            <form onSubmit={handleVerifyAndEnableTotp} className="space-y-3 pt-2 border-t border-[#E5E3DC]">
              <label className="block text-xs font-semibold text-[#18181B]">
                Enter 6-Digit Authenticator App Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={totpCodeInput}
                  onChange={(e) => setTotpCodeInput(e.target.value)}
                  placeholder="000000"
                  className="flex-1 h-11 px-3.5 border border-[#E5E3DC] rounded-lg text-sm font-mono-tabular tracking-widest"
                />
                <button
                  type="submit"
                  disabled={busy2fa}
                  className="px-5 h-11 bg-[#1E40AF] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Verify TOTP
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3 pt-4 border-t border-[#E5E3DC]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#18181B]">
                Or verify via 6-digit email code
              </span>
              <button
                type="button"
                disabled={busy2fa}
                onClick={() => void handleSendEmailOtp()}
                className="text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer"
              >
                Send Verification Code
              </button>
            </div>
            {emailOtpChallenge && (
              <form onSubmit={handleVerifyEmailOtp} className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={emailCodeInput}
                  onChange={(e) => setEmailCodeInput(e.target.value)}
                  placeholder="6-digit email code"
                  className="flex-1 h-11 px-3.5 border border-[#E5E3DC] rounded-lg text-sm font-mono-tabular"
                />
                <button
                  type="submit"
                  disabled={busy2fa}
                  className="px-5 h-11 bg-[#18181B] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Unlock Portal
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Portal Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E5E3DC]">
        <div>
          <p className="text-xs font-semibold text-[#1E40AF]">
            Client Portal · {publicProfile?.twoFactorEnabled ? '2FA Protected' : 'Standard Session'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] mt-1">
            Welcome, {user.displayName || user.email}
          </h1>
          <p className="text-xs text-[#52525B] mt-1">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 bg-[#1E40AF] text-white text-xs font-semibold rounded-lg hover:bg-[#1E3A8A] cursor-pointer whitespace-nowrap shrink-0"
            >
              Open Admin Command Center
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E5E3DC] text-xs font-semibold text-[#18181B] rounded-lg hover:bg-[#F3F2EE] cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3F2EE] border border-[#E5E3DC] rounded-lg">
        {[
          { id: 'orders', label: `Live Orders (${orders.length})` },
          { id: 'inquiries', label: `Bulk Inquiries (${leads.length})` },
          { id: 'notifications', label: `Email Alerts (${notifications.length})` },
          { id: 'security', label: '2FA & Preferences' },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`relative px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#2B3087]' : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="portal-tab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  className="absolute inset-0 bg-white rounded-md shadow-xs"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
      {/* Tab 1: Live Orders & Real-Time Shipping Tracker */}
      {activeTab === 'orders' && (
        <div className="space-y-5">
          {orders.length === 0 ? (
            <div className="p-10 bg-white border border-[#E5E3DC] rounded-xl text-center space-y-2">
              <PackageCheck className="w-7 h-7 text-[#52525B] mx-auto" />
              <p className="font-display text-lg font-semibold text-[#18181B]">No orders yet</p>
              <p className="text-sm text-[#52525B]">
                Place an order from our catalog to view real-time press milestones and shipping updates here.
              </p>
            </div>
          ) : (
            orders.map((order) => {
              const currentIdx = SHIPPING_MILESTONES.indexOf(order.shippingStatus);
              return (
                <div
                  key={order.id}
                  className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E3DC]">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#52525B]">
                        <span className="font-mono-tabular font-semibold text-[#18181B]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.paymentGateway}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#16A34A] font-medium">{order.paymentStatus}</span>
                      </div>
                      <p className="text-sm font-medium text-[#18181B] mt-1">{order.itemSummary}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-lg font-bold text-[#18181B] tabular-nums">
                        {formatInr(order.totalAmount, true)}
                      </p>
                      <p className="text-xs text-[#52525B] font-mono-tabular">
                        Ref: {order.paymentReference}
                      </p>
                    </div>
                  </div>

                  {/* 6-Stage Real-Time Shipping Stepper */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E40AF]">
                        <Truck className="w-3.5 h-3.5" />
                        <span>Current Stage: {order.shippingStatus}</span>
                      </span>
                      {order.trackingNumber && (
                        <span className="font-mono-tabular text-[#52525B]">
                          {order.carrier || 'Carrier'}: {order.trackingNumber}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                      {SHIPPING_MILESTONES.map((stage, idx) => {
                        const completed = idx <= currentIdx;
                        return (
                          <div
                            key={stage}
                            className={`p-2.5 rounded-lg border text-xs ${
                              completed
                                ? 'bg-[#1E40AF]/5 border-[#1E40AF]/40 text-[#18181B] font-semibold'
                                : 'bg-[#FAFAF8] border-[#E5E3DC] text-[#71717A]'
                            }`}
                          >
                            <span className="block font-mono-tabular text-[11px] mb-0.5">
                              0{idx + 1}
                            </span>
                            <span className="line-clamp-1">{stage}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Bulk Inquiries */}
      {activeTab === 'inquiries' && (
        <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
          {leads.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#52525B]">
              No bulk quote requests submitted while signed in yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E3DC]">
              {leads.map((lead) => (
                <div key={lead.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[#52525B]">
                      {lead.serviceCategory} · {lead.quantityTier} · <span className="font-mono-tabular">{lead.id}</span>
                    </p>
                    <p className="text-sm font-semibold text-[#18181B]">{lead.companyName}</p>
                    <p className="text-xs text-[#52525B] line-clamp-2">{lead.projectBrief}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#1E40AF] shrink-0">
                    Status: {lead.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Automated Email Notifications */}
      {activeTab === 'notifications' && (
        <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#52525B]">
              Automated order confirmation and shipping alert emails will appear here.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E3DC]">
              {notifications.map((ntf) => (
                <div key={ntf.id} className="p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-4 text-xs text-[#52525B]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#18181B]">
                      <Mail className="w-3.5 h-3.5 text-[#1E40AF]" />
                      {ntf.subject}
                    </span>
                    <span className="text-[#16A34A] font-medium">{ntf.deliveryStatus}</span>
                  </div>
                  <p className="text-xs text-[#52525B] whitespace-pre-line">{ntf.bodyPreview}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: 2FA Security & Preferences */}
      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#18181B]">
                  Two-Factor Verification (2FA)
                </h2>
                <p className="text-xs text-[#52525B] mt-1">
                  Protect portal orders, invoices, and saved artwork approvals with TOTP authenticator verification.
                </p>
              </div>
              <span
                className={`text-xs font-semibold ${
                  publicProfile?.twoFactorEnabled ? 'text-[#16A34A]' : 'text-[#B45309]'
                }`}
              >
                {publicProfile?.twoFactorEnabled ? 'Enabled' : 'Not Configured'}
              </span>
            </div>

            {twoFaError && (
              <div className="p-3 bg-[#DC2626]/5 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626]">
                {twoFaError}
              </div>
            )}
            {twoFaMessage && (
              <div className="p-3 bg-[#16A34A]/5 border border-[#16A34A]/30 rounded-lg text-xs text-[#16A34A] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{twoFaMessage}</span>
              </div>
            )}

            {!setupSecret ? (
              <button
                type="button"
                disabled={busy2fa}
                onClick={() => void handleInitTotp()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#18181B] text-white text-xs font-semibold rounded-lg hover:bg-[#27272A] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {publicProfile?.twoFactorEnabled
                    ? 'Rotate Authenticator Key'
                    : 'Set Up Authenticator 2FA'}
                </span>
              </button>
            ) : (
              <form onSubmit={handleVerifyAndEnableTotp} className="space-y-4 pt-3 border-t border-[#E5E3DC]">
                <div className="p-4 bg-[#FAFAF8] border border-[#E5E3DC] rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-[#18181B]">
                    1. Add this setup key to Google Authenticator or Authy:
                  </p>
                  <p className="font-mono-tabular text-xs bg-white p-2.5 border border-[#E5E3DC] rounded select-all break-all">
                    {setupSecret}
                  </p>
                  <p className="text-[11px] text-[#52525B] break-all">URI: {setupUri}</p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#18181B]">
                    2. Enter the 6-digit code from your authenticator app:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={totpCodeInput}
                      onChange={(e) => setTotpCodeInput(e.target.value)}
                      placeholder="123456"
                      className="flex-1 h-10 px-3 border border-[#E5E3DC] rounded-lg text-sm font-mono-tabular"
                    />
                    <button
                      type="submit"
                      disabled={busy2fa}
                      className="px-4 h-10 bg-[#1E40AF] text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Verify & Activate
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* Customer Preferences */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#18181B]">
              Product Recommendation Preferences
            </h2>
            <p className="text-xs text-[#52525B] leading-relaxed">
              Select your core procurement categories to tailor our natural language catalog recommendations.
            </p>
            <div className="flex flex-wrap gap-2">
              {(['Printing', 'Branding', 'Gifting'] as const).map((pref) => {
                const active = userPreferences.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => onTogglePreference(pref)}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      active
                        ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                        : 'bg-[#FAFAF8] text-[#52525B] border-[#E5E3DC]'
                    }`}
                  >
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
