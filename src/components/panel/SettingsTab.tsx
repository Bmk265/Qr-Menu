import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  WifiOff,
  Wifi,
  Database,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const FIRESTORE_RULES_SNIPPET = `rules_version = '2';

// Production Security Rules for Deccan Courtyard HMS.
// Deploy via Firebase Console -> Firestore Database -> Rules -> Publish
// (or \`firebase deploy --only firestore:rules\`).
//
// Staff access requires a matching document at:
//   restaurants/{restId}/staff/{request.auth.uid}
// (with \`active\` omitted or \`true\`).
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isStaff(restId) {
      return isSignedIn()
        && exists(/databases/$(database)/documents/restaurants/$(restId)/staff/$(request.auth.uid))
        && get(/databases/$(database)/documents/restaurants/$(restId)/staff/$(request.auth.uid)).data.get('active', true) == true;
    }

    function isActiveRestaurantOrUnset(restId) {
      return !exists(/databases/$(database)/documents/restaurants/$(restId))
        || get(/databases/$(database)/documents/restaurants/$(restId)).data.get('active', true) == true;
    }

    match /restaurants/{restId} {
      allow read: if resource == null
        || resource.data.get('active', true) == true
        || isStaff(restId);
      allow write: if isStaff(restId);

      match /categories/{categoryId} {
        allow read: if isActiveRestaurantOrUnset(restId) || isStaff(restId);
        allow write: if isStaff(restId);
      }

      match /menuItems/{itemId} {
        allow read: if isActiveRestaurantOrUnset(restId) || isStaff(restId);
        allow write: if isStaff(restId);
      }

      match /tables/{tableId} {
        allow read: if isActiveRestaurantOrUnset(restId) || isStaff(restId);
        allow write: if isStaff(restId);
      }

      match /orders/{orderId} {
        allow read: if isStaff(restId)
          || (isSignedIn() && resource.data.guestUid == request.auth.uid);
        allow create: if isStaff(restId)
          || (isSignedIn()
              && request.resource.data.guestUid == request.auth.uid
              && request.resource.data.status == 'new');
        allow update, delete: if isStaff(restId);
      }

      match /serviceRequests/{requestId} {
        allow read: if isStaff(restId);
        allow create: if isStaff(restId)
          || (isSignedIn()
              && request.resource.data.guestUid == request.auth.uid
              && request.resource.data.resolved == false);
        allow update, delete: if isStaff(restId);
      }

      match /staff/{staffId} {
        allow read: if isStaff(restId)
          || (isSignedIn() && request.auth.uid == staffId);
        allow write: if isStaff(restId);
      }

      match /ingredients/{ingredientId} {
        allow read, write: if isStaff(restId);
      }

      match /stockLogs/{logId} {
        allow read, write: if isStaff(restId);
      }

      match /rooms/{roomId} {
        allow read, write: if isStaff(restId);
      }

      match /bookings/{bookingId} {
        allow read, write: if isStaff(restId);
      }

      match /bills/{billId} {
        allow read, write: if isStaff(restId);
      }

      match /customers/{customerId} {
        allow read, write: if isStaff(restId);
      }
    }
  }
}`;

export const SettingsTab: React.FC = () => {
  const {
    state,
    firestore,
    authState,
    seedDemoDataToFirestore,
    retryFirestoreConnection,
    signOutStaff,
    exitDemoMode,
    pushToast,
    updateSettings,
    toggleOfflineMode,
    resetDemoData,
  } = useAppStore();
  const [form, setForm] = useState(state.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  useEffect(() => {
    setForm(state.settings);
  }, [state.settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const seedDisabled =
    !firestore.enabled ||
    firestore.demoMode ||
    firestore.permissionDenied ||
    firestore.seeding ||
    firestore.hasFirestoreMenuItems;

  const statusLabel = !firestore.enabled
    ? 'Local Demo Mode'
    : firestore.demoMode
    ? 'Demo Mode (offline/local)'
    : firestore.permissionDenied
    ? `Local Demo Fallback (${firestore.restaurantId} blocked)`
    : firestore.connected
    ? `Connected (${firestore.restaurantId})`
    : `Offline (${firestore.restaurantId})`;

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      pushToast('Firestore rules copied. Paste them into Firebase Console → Firestore → Rules.', 'success');
      window.setTimeout(() => setCopiedRules(false), 2000);
    } catch {
      pushToast('Could not copy automatically. Select and copy the rules text manually.', 'warning');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-zinc-900">Settings &amp; Demo Controls</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Configure GSTIN, FSSAI, UPI QR ID, delivery rules, thermal width, and offline sync simulation.
        </p>
      </div>

      {/* Firebase Firestore Seed & Connection Control */}
      <div
        className={`rounded-2xl border p-5 space-y-4 ${
          firestore.permissionDenied
            ? 'border-amber-300 bg-amber-50/70'
            : 'border-zinc-200 bg-white'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {firestore.permissionDenied ? (
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              ) : (
                <Database className="h-4 w-4 text-[#0F3D2E]" />
              )}
              <h2 className="font-display text-sm font-bold text-zinc-900">
                Firebase Firestore Sync
              </h2>
              <span
                className={`text-xs font-medium ${
                  firestore.permissionDenied
                    ? 'text-amber-800'
                    : firestore.enabled && firestore.connected
                    ? 'text-emerald-700'
                    : 'text-zinc-500'
                }`}
              >
                · {statusLabel}
              </span>
            </div>
            {!firestore.enabled ? (
              <p className="text-xs text-zinc-500">
                Set <span className="font-mono text-zinc-700">VITE_FIREBASE_API_KEY</span> and Firebase config variables in your environment to enable live cloud sync and multi-tab offline persistence.
              </p>
            ) : firestore.permissionDenied ? (
              <p className="text-xs text-amber-900">
                Your Firebase project denied access to{' '}
                <span className="font-mono font-semibold">restaurants/{firestore.restaurantId}</span>.
                The app automatically switched to local demo mode so you can keep working without errors.
                Publish the production rules below in Firebase Console → Firestore Database → Rules, then click{' '}
                <span className="font-semibold">Retry Connection</span>.
              </p>
            ) : firestore.hasFirestoreMenuItems ? (
              <p className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Populated ({firestore.menuItemsCount} menuItems active under restaurants/{firestore.restaurantId}).
              </p>
            ) : (
              <p className="text-xs text-zinc-500">
                Database is empty. Click once to populate categories, 18 menu items, tables, rooms, bookings, ingredients, staff PINs, and sample orders.
              </p>
            )}
            {firestore.error && !firestore.permissionDenied && (
              <p className="text-xs text-red-600 font-medium">Firestore notice: {firestore.error}</p>
            )}
            {firestore.enabled && !firestore.demoMode && authState.isStaffSignedIn && (
              <p className="text-xs text-zinc-600">
                Signed in as <span className="font-semibold text-zinc-800">{authState.email}</span>
                {authState.isStaffVerified ? ' (verified staff)' : ' (pending staff profile)'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {firestore.enabled && firestore.demoMode && (
              <button
                type="button"
                onClick={exitDemoMode}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-xs font-bold text-emerald-900 hover:bg-emerald-100 transition whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Connect Live Firestore
              </button>
            )}
            {firestore.enabled && !firestore.demoMode && authState.isStaffSignedIn && (
              <button
                type="button"
                onClick={() => {
                  void signOutStaff();
                }}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50 transition whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
            {firestore.permissionDenied && (
              <button
                type="button"
                onClick={retryFirestoreConnection}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-400 bg-white px-4 text-xs font-bold text-amber-900 hover:bg-amber-100 transition whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Connection
              </button>
            )}
            <button
              type="button"
              disabled={seedDisabled}
              onClick={() => {
                void seedDemoDataToFirestore();
              }}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white hover:bg-[#14533F] disabled:bg-zinc-200 disabled:text-zinc-500 disabled:cursor-not-allowed transition whitespace-nowrap"
            >
              {firestore.seeding ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Seeding…
                </>
              ) : firestore.hasFirestoreMenuItems ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Already Seeded
                </>
              ) : (
                <>
                  <Database className="h-4 w-4" />
                  Seed Demo Data to Firestore
                </>
              )}
            </button>
          </div>
        </div>

        {firestore.permissionDenied && (
          <div className="rounded-xl border border-amber-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-amber-100 bg-amber-50/50">
              <span className="font-mono text-[11px] font-semibold text-zinc-700">
                firestore.rules (production role-based rules — staff doc required at staff/&#123;uid&#125;)
              </span>
              <button
                type="button"
                onClick={() => {
                  void handleCopyRules();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-800 hover:bg-zinc-50 transition"
              >
                {copiedRules ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Rules
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 text-[11px] leading-relaxed font-mono text-zinc-800 overflow-x-auto max-h-56">
              {FIRESTORE_RULES_SNIPPET}
            </pre>
          </div>
        )}
      </div>

      {/* Offline Simulation + Reset Demo Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-bold text-zinc-900">Offline Queue Simulation</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Toggle offline mode to queue new orders locally in the browser and sync when reconnected.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleOfflineMode}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
              state.offlineMode
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'border border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100'
            }`}
          >
            {state.offlineMode ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4 text-emerald-700" />}
            {state.offlineMode ? 'Go Online' : 'Test Offline Mode'}
          </button>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-bold text-zinc-900">Reset Demo Data</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Restores initial 8 tables, 6 rooms, 18 dishes, ingredients, staff PINs, and sample orders.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="h-10 rounded-xl bg-red-600 px-3 text-xs font-bold text-white"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-10 rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Business Settings Form */}
      <form onSubmit={handleSave} className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Business Name</label>
            <input
              type="text"
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Subtitle</label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">GSTIN</label>
            <input
              type="text"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">FSSAI License</label>
            <input
              type="text"
              value={form.fssai}
              onChange={(e) => setForm({ ...form, fssai: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">SAC Code</label>
            <input
              type="text"
              value={form.sacCode}
              onChange={(e) => setForm({ ...form, sacCode: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">UPI ID (for Billing QR)</label>
            <input
              type="text"
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Invoice Prefix</label>
            <input
              type="text"
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">GST Rate (%)</label>
            <input
              type="number"
              value={form.gstRate}
              onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) || 0 })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Delivery Fee (₹)</label>
            <input
              type="number"
              value={form.deliveryFee}
              onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) || 0 })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Free Delivery Threshold (₹)</label>
            <input
              type="number"
              value={form.freeDeliveryThreshold}
              onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) || 0 })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Min Online Order (₹)</label>
            <input
              type="number"
              value={form.minOnlineOrder}
              onChange={(e) => setForm({ ...form, minOnlineOrder: Number(e.target.value) || 0 })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Default Thermal Printer Width</label>
            <select
              value={form.thermalWidth}
              onChange={(e) => setForm({ ...form, thermalWidth: Number(e.target.value) as 58 | 80 })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            >
              <option value={58}>58mm Compact</option>
              <option value={80}>80mm Standard</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Google Review URL (WhatsApp Generator)</label>
            <input
              type="text"
              value={form.googleReviewUrl}
              onChange={(e) => setForm({ ...form, googleReviewUrl: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Receipt Footer Message</label>
            <input
              type="text"
              value={form.thankYouMessage}
              onChange={(e) => setForm({ ...form, thankYouMessage: e.target.value })}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-100 text-xs">
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.isOpen}
              onChange={(e) => setForm({ ...form, isOpen: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
            Restaurant Open for QR &amp; Online Orders
          </label>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoSoldOutOnZeroStock}
              onChange={(e) => setForm({ ...form, autoSoldOutOnZeroStock: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
            Auto-mark dishes Sold Out when stock hits 0
          </label>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.requireCustomerName}
              onChange={(e) => setForm({ ...form, requireCustomerName: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
            Require customer name on QR orders
          </label>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.requireCustomerPhone}
              onChange={(e) => setForm({ ...form, requireCustomerPhone: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
            Require mobile number on QR orders
          </label>
        </div>

        <button
          type="submit"
          className="h-11 rounded-xl bg-[#0F3D2E] px-6 text-sm font-bold text-white hover:bg-[#14533F]"
        >
          Save Settings
        </button>
      </form>
    </div>
  );
};
