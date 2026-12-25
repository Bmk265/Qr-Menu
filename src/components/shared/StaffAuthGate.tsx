import React, { useState } from 'react';
import {
  ShieldCheck,
  Mail,
  Lock,
  Loader2,
  LogOut,
  RefreshCw,
  Copy,
  Check,
  ArrowLeft,
  AlertTriangle,
  WifiOff,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const VIEW_TITLES: Record<string, string> = {
  panel: 'Manager Panel',
  kds: 'Kitchen Display (KOT)',
  counter: 'Counter Queue',
  rider: 'Delivery Rider App',
};

interface StaffAuthGateProps {
  children: React.ReactNode;
}

export const StaffAuthGate: React.FC<StaffAuthGateProps> = ({ children }) => {
  const {
    state,
    firestore,
    authState,
    signInStaff,
    signOutStaff,
    enterDemoMode,
    retryStaffCheck,
    setActiveView,
    pushToast,
  } = useAppStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  // Local / unconfigured / explicit Demo Mode bypasses sign-in gate
  if (!firestore.enabled || firestore.demoMode) {
    return <>{children}</>;
  }

  const isBrowserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const canOfferDemoMode =
    !firestore.enabled ||
    state.offlineMode ||
    isBrowserOffline ||
    !firestore.connected ||
    firestore.permissionDenied;

  const viewLabel = VIEW_TITLES[state.activeView] || 'Staff Workspace';

  if (authState.loading || (authState.isStaffSignedIn && authState.checkingStaff)) {
    return (
      <div className="min-h-[calc(100vh-52px)] flex items-center justify-center px-4 py-12 bg-[#F8F7F4]">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#0F3D2E]" />
          <p className="mt-3 text-sm font-semibold text-zinc-800">
            {authState.loading ? 'Checking authentication…' : 'Verifying staff access…'}
          </p>
        </div>
      </div>
    );
  }

  // Signed in with email/password, but missing active staff document at restaurants/{restId}/staff/{uid}
  if (authState.isStaffSignedIn && !authState.isStaffVerified) {
    const staffPath = `restaurants/${firestore.restaurantId}/staff/${authState.uid}`;

    const handleCopyUid = async () => {
      if (!authState.uid) return;
      try {
        await navigator.clipboard.writeText(authState.uid);
        setCopiedUid(true);
        pushToast('User UID copied.', 'success');
        window.setTimeout(() => setCopiedUid(false), 2000);
      } catch {
        pushToast('Select and copy the UID manually.', 'warning');
      }
    };

    return (
      <div className="min-h-[calc(100vh-52px)] flex items-center justify-center px-4 py-12 bg-[#F8F7F4]">
        <div className="w-full max-w-md rounded-2xl border border-amber-300 bg-white p-7 shadow-sm space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-zinc-900">
                Staff Access Required
              </h1>
              <p className="mt-1 text-xs text-zinc-600">
                You are signed in as <span className="font-semibold text-zinc-800">{authState.email}</span>,
                but no active staff profile exists for your account yet.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Add this Firestore document to grant access
            </p>
            <p className="font-mono text-xs text-zinc-800 break-all">{staffPath}</p>
            {authState.uid && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="font-mono text-[11px] text-zinc-500 truncate">
                  UID: {authState.uid}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyUid();
                  }}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100"
                >
                  {copiedUid ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUid ? 'Copied' : 'Copy UID'}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={retryStaffCheck}
              className="flex-1 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white hover:bg-[#14533F] transition"
            >
              <RefreshCw className="h-4 w-4" />
              Recheck Access
            </button>
            <button
              type="button"
              onClick={() => {
                void signOutStaff();
              }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50 transition"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>

          {canOfferDemoMode && (
            <button
              type="button"
              onClick={enterDemoMode}
              className="w-full inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-bold text-amber-900 hover:bg-amber-100 transition"
            >
              <WifiOff className="h-4 w-4" />
              Continue in Demo Mode
            </button>
          )}
        </div>
      </div>
    );
  }

  // Verified staff member — render protected workspace
  if (authState.isStaffVerified) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await signInStaff(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Sign-in failed.');
    } else {
      setPassword('');
    }
  };

  return (
    <div className="min-h-[calc(100vh-52px)] flex items-center justify-center px-4 py-12 bg-[#F8F7F4]">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm space-y-6">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F3D2E] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              {state.settings.businessName}
            </p>
            <h1 className="font-display text-xl font-bold text-zinc-900">
              Owner / Staff Sign-In
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500">
              Sign in with your staff email to open <span className="font-semibold text-zinc-700">{viewLabel}</span>.
            </p>
          </div>
        </div>

        {(errorMsg || authState.authError) && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errorMsg || authState.authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="staff-email" className="block text-xs font-semibold text-zinc-700 mb-1">
              Staff Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                id="staff-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@deccancourtyard.in"
                className="h-11 w-full rounded-xl border border-zinc-200 pl-10 pr-3 text-sm text-zinc-900 focus:border-[#0F3D2E] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="staff-password" className="block text-xs font-semibold text-zinc-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-11 w-full rounded-xl border border-zinc-200 pl-10 pr-3 text-sm text-zinc-900 focus:border-[#0F3D2E] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] px-4 text-sm font-bold text-white hover:bg-[#14533F] disabled:opacity-60 transition"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing In…
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div className="space-y-2.5 pt-2 border-t border-zinc-100">
          {canOfferDemoMode && (
            <button
              type="button"
              onClick={enterDemoMode}
              className="w-full inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-bold text-amber-900 hover:bg-amber-100 transition"
            >
              <WifiOff className="h-4 w-4" />
              Continue in Demo Mode
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveView('guest')}
            className="w-full inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Guest QR Menu
          </button>
        </div>
      </div>
    </div>
  );
};
