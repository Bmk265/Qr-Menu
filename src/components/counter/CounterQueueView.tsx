import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const CounterQueueView: React.FC = () => {
  const { state, toggleCounterDark } = useAppStore();

  const preparing = state.orders
    .filter((o) => o.status === 'new' || o.status === 'accepted' || o.status === 'preparing')
    .sort((a, b) => a.createdAt - b.createdAt);

  const ready = state.orders
    .filter((o) => o.status === 'ready')
    .sort((a, b) => (b.readyAt || b.updatedAt) - (a.readyAt || a.updatedAt));

  return (
    <div className={state.counterDark ? 'dark' : ''}>
      <div className="min-h-[calc(100vh-52px)] bg-[#F8F7F4] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-4 sm:p-8 transition-colors">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {state.settings.businessName} · Pickup Display
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight">Order Status Board</h1>
            </div>

            <button
              type="button"
              onClick={toggleCounterDark}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 text-xs font-bold"
            >
              {state.counterDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              {state.counterDark ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Preparing Column */}
            <section className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
              <div className="bg-amber-500 px-6 py-4 text-zinc-950">
                <h2 className="font-display text-2xl font-bold">
                  Preparing ({preparing.length})
                </h2>
              </div>
              <div className="p-6 grid grid-cols-2 sm:grid-cols-3 gap-4 min-h-[300px] content-start">
                {preparing.length === 0 ? (
                  <p className="col-span-full text-center text-sm text-zinc-500 dark:text-zinc-400 py-10">
                    No tokens currently preparing.
                  </p>
                ) : (
                  preparing.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-center"
                    >
                      <div className="font-mono text-4xl font-bold text-amber-900 dark:text-amber-300 tabular-nums">
                        {o.tokenNumber}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-zinc-600 dark:text-zinc-400 truncate">
                        {o.targetLabel}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Ready Column */}
            <section className="rounded-3xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-zinc-900 overflow-hidden">
              <div className="bg-[#0F3D2E] dark:bg-emerald-600 px-6 py-4 text-white">
                <h2 className="font-display text-2xl font-bold">
                  Ready for Pickup ({ready.length})
                </h2>
              </div>
              <div className="p-6 grid grid-cols-2 sm:grid-cols-3 gap-4 min-h-[300px] content-start">
                {ready.length === 0 ? (
                  <p className="col-span-full text-center text-sm text-zinc-500 dark:text-zinc-400 py-10">
                    Orders ready for pickup will appear here.
                  </p>
                ) : (
                  ready.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 p-4 text-center"
                    >
                      <div className="font-mono text-4xl font-bold text-[#0F3D2E] dark:text-emerald-300 tabular-nums">
                        {o.tokenNumber}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-emerald-800 dark:text-emerald-200 truncate">
                        {o.targetLabel}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
