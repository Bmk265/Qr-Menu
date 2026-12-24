import React, { useState } from 'react';
import { Lock, Delete, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const PinLockOverlay: React.FC = () => {
  const { state, unlockWithPin, switchStaffDirect } = useAppStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const pressDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(false);
    if (next.length === 4) {
      const ok = unlockWithPin(next);
      if (!ok) {
        setError(true);
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const owner = state.staff.find((s) => s.role === 'Owner');

  return (
    <div className="flex min-h-[calc(100vh-52px)] items-center justify-center bg-[#F8F7F4] p-4">
      <div className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F3D2E] text-white">
          <Lock className="h-5 w-5" />
        </div>

        <div>
          <h2 className="font-display text-xl font-bold text-zinc-900">Staff PIN Required</h2>
          <p className="text-xs text-zinc-500 mt-1">
            Enter your 4-digit staff PIN to access {state.settings.businessName}.
          </p>
        </div>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-4 w-4 rounded-full border transition ${
                error
                  ? 'border-red-500 bg-red-500'
                  : idx < pin.length
                    ? 'border-[#0F3D2E] bg-[#0F3D2E]'
                    : 'border-zinc-300 bg-zinc-100'
              }`}
            />
          ))}
        </div>

        {error && <p className="text-xs font-semibold text-red-600">Invalid PIN. Try again.</p>}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => pressDigit(digit)}
              className="h-14 rounded-2xl border border-zinc-200 bg-zinc-50 font-mono text-lg font-bold text-zinc-900 hover:bg-zinc-100 active:scale-95 transition"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin('')}
            className="h-14 rounded-2xl border border-zinc-200 bg-white text-xs font-bold text-zinc-600 hover:bg-zinc-50"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => pressDigit('0')}
            className="h-14 rounded-2xl border border-zinc-200 bg-zinc-50 font-mono text-lg font-bold text-zinc-900 hover:bg-zinc-100 active:scale-95 transition"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setPin((p) => p.slice(0, -1))}
            aria-label="Backspace"
            className="flex h-14 items-center justify-center rounded-2xl border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        {owner && (
          <button
            type="button"
            onClick={() => switchStaffDirect(owner.id)}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#0F3D2E] hover:bg-emerald-100 transition"
          >
            <ShieldCheck className="h-4 w-4" />
            Owner Quick Bypass (PIN {owner.pin})
          </button>
        )}

        <div className="text-[11px] text-zinc-500 font-mono">
          Demo PINs: Owner 1234 · Mgr 2222 · Chef 4444 · Waiter 5555
        </div>
      </div>
    </div>
  );
};
