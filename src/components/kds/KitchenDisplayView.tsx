import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Check, Sun, Moon, ChefHat } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { KitchenStation } from '../../store/types';
import { elapsedClock, elapsedMinutes } from '../../utils/format';

const STATIONS: ('All' | KitchenStation)[] = ['All', 'Kitchen', 'Tandoor', 'Drinks', 'Desserts'];

export const KitchenDisplayView: React.FC = () => {
  const { state, updateOrderStatus, toggleKdsDark } = useAppStore();
  const [station, setStation] = useState<'All' | KitchenStation>('All');
  const [nowTs, setNowTs] = useState(Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const kdsOrders = useMemo(() => {
    return state.orders
      .filter((o) => o.status === 'new' || o.status === 'accepted' || o.status === 'preparing')
      .map((order) => {
        const stationItems =
          station === 'All' ? order.items : order.items.filter((i) => i.station === station);
        return { order, stationItems };
      })
      .filter((entry) => entry.stationItems.length > 0)
      .sort((a, b) => a.order.createdAt - b.order.createdAt); // Oldest tickets first
  }, [state.orders, station]);

  return (
    <div className={state.kdsDark ? 'dark' : ''}>
      <div className="min-h-[calc(100vh-52px)] bg-[#F8F7F4] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-4 sm:p-6 transition-colors">
        <div className="mx-auto max-w-[1440px] space-y-5">
          {/* Header Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F3D2E] text-white">
                <ChefHat className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">Kitchen Display (KOT)</h1>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {kdsOrders.length} active ticket{kdsOrders.length !== 1 ? 's' : ''} · Amber &gt;10m · Red &gt;20m
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Station Filter */}
              <div className="inline-flex rounded-xl bg-zinc-200/80 dark:bg-zinc-900 border border-transparent dark:border-zinc-800 p-1 overflow-x-auto no-scrollbar">
                {STATIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStation(st)}
                    className={`h-9 rounded-lg px-3 text-xs font-bold transition whitespace-nowrap ${
                      station === st
                        ? 'bg-[#0F3D2E] text-white dark:bg-[#EA580C]'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-white/60 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Optional Dark Mode Toggle */}
              <button
                type="button"
                onClick={toggleKdsDark}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 text-xs font-bold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                {state.kdsDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
                {state.kdsDark ? 'Light' : 'Dark'}
              </button>
            </div>
          </div>

          {/* Ticket Cards Grid */}
          {kdsOrders.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 py-20 text-center">
              <p className="font-display text-lg font-bold text-zinc-700 dark:text-zinc-200">
                All caught up! No pending tickets.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {kdsOrders.map(({ order, stationItems }) => {
                const mins = elapsedMinutes(order.createdAt, nowTs);
                const clockStr = elapsedClock(order.createdAt, nowTs);
                const isRed = mins >= 20;
                const isAmber = mins >= 10 && mins < 20;

                const headerTone = isRed
                  ? 'bg-red-600 text-white'
                  : isAmber
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-[#0F3D2E] text-white';

                return (
                  <div
                    key={order.id}
                    className={`flex flex-col rounded-2xl border overflow-hidden bg-white dark:bg-zinc-900 shadow-sm ${
                      isRed
                        ? 'border-red-500'
                        : isAmber
                          ? 'border-amber-500'
                          : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className={`px-4 py-3 flex items-start justify-between gap-2 ${headerTone}`}>
                      <div>
                        <div className="font-mono text-xs opacity-90 font-semibold">
                          {order.orderNumber} · Token #{order.tokenNumber}
                        </div>
                        <div className="font-display text-lg font-bold leading-tight mt-0.5">
                          {order.targetLabel}
                        </div>
                        <div className="text-[11px] opacity-90 mt-0.5">{order.source}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="inline-flex items-center gap-1 font-mono text-base font-bold tabular-nums">
                          <Clock className="h-4 w-4" />
                          {clockStr}
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wide mt-0.5">
                          {isRed ? 'Overdue' : isAmber ? 'Watch' : order.status}
                        </div>
                      </div>
                    </div>

                    <div className="flex-1 p-4 divide-y divide-zinc-100 dark:divide-zinc-800 space-y-2.5">
                      {stationItems.map((item) => (
                        <div key={item.id} className="pt-2.5 first:pt-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                              <span className="font-mono text-[#EA580C] mr-1.5">{item.qty}×</span>
                              {item.name}
                            </span>
                            <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 shrink-0 mt-1">
                              {item.station}
                            </span>
                          </div>
                          {item.addons.length > 0 && (
                            <p className="mt-0.5 text-xs font-medium text-sky-700 dark:text-sky-400">
                              + {item.addons.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          {item.note && (
                            <p className="mt-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-1 text-xs font-semibold text-amber-900 dark:text-amber-300">
                              Note: {item.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="p-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-2">
                      {order.status === 'new' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, 'preparing')}
                          className="h-11 flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-bold text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700"
                        >
                          Start Prep
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, 'ready')}
                        className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-500 active:scale-[0.98] transition"
                      >
                        <Check className="h-4 w-4" />
                        Mark Ready
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
