import React, { useState } from 'react';
import { RotateCcw, WifiOff, Wifi } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const SettingsTab: React.FC = () => {
  const { state, updateSettings, toggleOfflineMode, resetDemoData } = useAppStore();
  const [form, setForm] = useState(state.settings);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-zinc-900">Settings &amp; Demo Controls</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Configure GSTIN, FSSAI, UPI QR ID, delivery rules, thermal width, and offline sync simulation.
        </p>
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
