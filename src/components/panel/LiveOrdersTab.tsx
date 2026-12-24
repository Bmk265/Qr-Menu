import React, { useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Plus,
  Printer,
  ArrowRightLeft,
  BellRing,
  Check,
  ReceiptText,
  Clock,
  Droplets,
  Bell,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CartItem, Order, OrderSource, OrderStatus } from '../../store/types';
import { elapsedMinutes, formatINR, formatTimeShort } from '../../utils/format';
import { ORDER_STATUS_META } from '../shared/Badges';
import { PortalModal } from '../shared/PortalModal';
import { CheckoutBillModal } from './CheckoutBillModal';

const NEXT_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  new: { next: 'accepted', label: 'Accept Order' },
  accepted: { next: 'preparing', label: 'Start Preparing' },
  preparing: { next: 'ready', label: 'Mark Ready' },
  ready: { next: 'served', label: 'Mark Served' },
};

const SOURCE_FILTERS: ('All' | OrderSource)[] = [
  'All',
  'Table',
  'Room',
  'Counter',
  'Online',
  'Delivery',
  'Swiggy',
  'Zomato',
];

export const LiveOrdersTab: React.FC = () => {
  const {
    state,
    toggleSound,
    updateOrderStatus,
    moveOrderTable,
    reprintKot,
    resolveServiceRequest,
    placeOrder,
    pushToast,
  } = useAppStore();

  const [sourceFilter, setSourceFilter] = useState<'All' | OrderSource>('All');
  const [showPaid, setShowPaid] = useState(false);

  // Move Table modal
  const [movingOrder, setMovingOrder] = useState<Order | null>(null);
  const [destTableId, setDestTableId] = useState('');

  // Manual Platform / Counter order modal
  const [addOrderOpen, setAddOrderOpen] = useState(false);
  const [platformSource, setPlatformSource] = useState<OrderSource>('Swiggy');
  const [externalRef, setExternalRef] = useState('');
  const [platformCustomer, setPlatformCustomer] = useState('');
  const [selectedDishQty, setSelectedDishQty] = useState<Record<string, number>>({});

  // Billing modal
  const [billingTarget, setBillingTarget] = useState<{
    targetType: Order['targetType'];
    targetId: string;
    targetLabel: string;
    orderIds: string[];
    customerName?: string;
    customerPhone?: string;
  } | null>(null);

  const activeRequests = useMemo(
    () => state.serviceRequests.filter((sr) => !sr.resolved),
    [state.serviceRequests]
  );

  const filteredOrders = useMemo(() => {
    return state.orders
      .filter((o) => {
        if (!showPaid && (o.status === 'paid' || o.status === 'cancelled')) return false;
        if (sourceFilter !== 'All' && o.source !== sourceFilter) return false;
        return true;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [state.orders, sourceFilter, showPaid]);

  // Running total per active table/room
  const runningTotals = useMemo(() => {
    const map = new Map<string, { total: number; count: number; ids: string[] }>();
    for (const o of state.orders) {
      if (o.status === 'paid' || o.status === 'cancelled') continue;
      if (o.targetType !== 'table' && o.targetType !== 'room') continue;
      const key = `${o.targetType}:${o.targetId}`;
      const prev = map.get(key) || { total: 0, count: 0, ids: [] };
      map.set(key, {
        total: prev.total + o.grandTotal,
        count: prev.count + 1,
        ids: [...prev.ids, o.id],
      });
    }
    return map;
  }, [state.orders]);

  const handleCreatePlatformOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const cartItems: CartItem[] = [];
    for (const [dishId, qty] of Object.entries(selectedDishQty)) {
      if (!qty || qty <= 0) continue;
      const dish = state.dishes.find((d) => d.id === dishId);
      if (!dish) continue;
      cartItems.push({
        key: dish.id,
        dishId: dish.id,
        name: dish.name,
        nameTe: dish.nameTe,
        station: dish.station,
        isVeg: dish.isVeg,
        imageUrl: dish.imageUrl,
        basePrice: dish.price,
        addons: [],
        qty,
        note: '',
        unitTotal: dish.price,
      });
    }

    if (cartItems.length === 0) {
      pushToast('Select at least one dish for the order.', 'warning');
      return;
    }

    const label =
      platformSource === 'Swiggy' || platformSource === 'Zomato'
        ? `${platformSource} ${externalRef ? `#${externalRef}` : 'Order'}`
        : platformSource === 'Counter'
          ? 'Counter Takeaway'
          : 'Direct Delivery';

    placeOrder({
      source: platformSource,
      targetType:
        platformSource === 'Swiggy' || platformSource === 'Zomato'
          ? 'platform'
          : platformSource === 'Counter'
            ? 'counter'
            : 'delivery',
      targetId: `manual_${Date.now()}`,
      targetLabel: label,
      cartItems,
      customerName: platformCustomer || `${platformSource} Guest`,
      externalRef: externalRef || undefined,
    });

    setSelectedDishQty({});
    setExternalRef('');
    setPlatformCustomer('');
    setAddOrderOpen(false);
    pushToast(`${label} added to live board & KOT.`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Live Orders</h1>
          <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
            {filteredOrders.length} orders displayed · Auto-deducts recipe stock on arrival
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition whitespace-nowrap ${
              state.soundEnabled
                ? 'border-emerald-200 bg-emerald-50 text-[#0F3D2E]'
                : 'border-zinc-200 bg-white text-zinc-600'
            }`}
          >
            {state.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {state.soundEnabled ? 'Buzzer On' : 'Buzzer Muted'}
          </button>

          <button
            type="button"
            onClick={() => setAddOrderOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white hover:bg-[#14533F] transition whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Platform / Counter Order
          </button>
        </div>
      </div>

      {/* Live Service Requests Strip */}
      {activeRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <BellRing className="h-4 w-4" />
            Guest Service Requests ({activeRequests.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {activeRequests.map((sr) => {
              const Icon = sr.type === 'water' ? Droplets : sr.type === 'bill' ? ReceiptText : Bell;
              const txt = sr.type === 'water' ? 'Water' : sr.type === 'bill' ? 'Bill Please' : 'Call Waiter';
              return (
                <div
                  key={sr.id}
                  className="inline-flex items-center gap-2.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
                >
                  <Icon className="h-4 w-4 text-[#EA580C]" />
                  <span className="font-bold text-zinc-900">{sr.targetLabel}</span>
                  <span className="text-zinc-600">· {txt}</span>
                  <span className="font-mono text-zinc-400">{formatTimeShort(sr.createdAt)}</span>
                  <button
                    type="button"
                    onClick={() => resolveServiceRequest(sr.id)}
                    className="ml-1 inline-flex h-7 items-center gap-1 rounded-lg bg-[#0F3D2E] px-2.5 text-[11px] font-bold text-white hover:bg-[#14533F]"
                  >
                    <Check className="h-3 w-3" />
                    Done
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Source Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {SOURCE_FILTERS.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setSourceFilter(src)}
              className={`h-9 shrink-0 rounded-lg px-3 text-xs font-semibold border transition whitespace-nowrap ${
                sourceFilter === src
                  ? 'bg-[#0F3D2E] text-white border-[#0F3D2E]'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {src}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showPaid}
            onChange={(e) => setShowPaid(e.target.checked)}
            className="h-4 w-4 rounded accent-[#0F3D2E]"
          />
          Show paid / closed
        </label>
      </div>

      {/* Live Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white py-14 text-center text-sm text-zinc-500">
          No orders matching this filter. Place an order from Guest QR Menu or add one manually.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOrders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const mins = elapsedMinutes(order.createdAt);
            const nextStep = NEXT_STATUS[order.status];
            const runningKey = `${order.targetType}:${order.targetId}`;
            const groupInfo = runningTotals.get(runningKey);

            return (
              <div
                key={order.id}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-white overflow-hidden"
              >
                {/* Card Top */}
                <div className="flex items-start justify-between gap-2 border-b border-zinc-100 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <span className="font-mono font-bold text-zinc-900">{order.orderNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-zinc-700">{order.source}</span>
                      {order.pendingSync && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-amber-700">Queued Offline</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-zinc-900 mt-0.5 truncate">
                      {order.targetLabel}
                    </h3>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {mins}m ago
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Token #{order.tokenNumber}</span>
                      {order.customerName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[110px]">{order.customerName}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.bg} ${meta.text} ${meta.border}`}>
                    {meta.label}
                  </span>
                </div>

                {/* Items */}
                <div className="flex-1 px-4 py-3 space-y-2 text-xs">
                  {order.items.map((it) => (
                    <div key={it.id} className="flex items-start justify-between gap-2 tabular-nums">
                      <div className="min-w-0">
                        <span className="font-semibold text-zinc-900">
                          {it.qty}× {it.name}
                        </span>
                        {it.addons.length > 0 && (
                          <div className="text-[11px] text-zinc-500">
                            +{it.addons.map((a) => a.name).join(', ')}
                          </div>
                        )}
                        {it.note && <div className="text-[11px] text-amber-700">“{it.note}”</div>}
                      </div>
                      <span className="font-mono text-zinc-700 shrink-0">{formatINR(it.lineTotal)}</span>
                    </div>
                  ))}
                  {order.deliveryAddress && (
                    <div className="rounded-lg bg-zinc-50 p-2 text-[11px] text-zinc-600">
                      Deliver to: {order.deliveryAddress}
                      {order.deliveryLandmark ? ` (${order.deliveryLandmark})` : ''}
                    </div>
                  )}
                </div>

                {/* Running Bill + Total */}
                <div className="border-t border-zinc-100 bg-zinc-50/70 px-4 py-2.5 flex items-center justify-between text-xs tabular-nums">
                  <div>
                    <span className="text-zinc-500">Order Total: </span>
                    <span className="font-mono font-bold text-zinc-900">{formatINR(order.grandTotal)}</span>
                  </div>
                  {groupInfo && groupInfo.count > 1 && (
                    <div className="text-[#0F3D2E] font-semibold">
                      Running ({groupInfo.count}): <span className="font-mono">{formatINR(groupInfo.total)}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="border-t border-zinc-100 p-3 flex flex-wrap items-center gap-2">
                  {nextStep && (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(order.id, nextStep.next)}
                      className="h-9 flex-1 rounded-lg bg-[#0F3D2E] px-3 text-xs font-bold text-white hover:bg-[#14533F] transition whitespace-nowrap"
                    >
                      {nextStep.label}
                    </button>
                  )}

                  {order.status !== 'paid' && order.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => {
                        const group = runningTotals.get(runningKey);
                        setBillingTarget({
                          targetType: order.targetType,
                          targetId: order.targetId,
                          targetLabel: order.targetLabel,
                          orderIds: group ? group.ids : [order.id],
                          customerName: order.customerName,
                          customerPhone: order.customerPhone,
                        });
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#EA580C] px-3 text-xs font-bold text-white hover:bg-[#C2410C] transition whitespace-nowrap"
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                      Settle / Split
                    </button>
                  )}

                  <button
                    type="button"
                    title="Reprint KOT"
                    aria-label="Reprint KOT"
                    onClick={() => reprintKot(order.id)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {order.kotReprintCount > 0 && (
                      <span className="ml-1 font-mono text-[10px]">{order.kotReprintCount}</span>
                    )}
                  </button>

                  {order.targetType === 'table' && order.status !== 'paid' && (
                    <button
                      type="button"
                      title="Move Table"
                      aria-label="Move Table"
                      onClick={() => {
                        setMovingOrder(order);
                        setDestTableId(state.tables.find((t) => t.id !== order.targetId)?.id || '');
                      }}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-200 bg-white px-2.5 text-zinc-700 hover:bg-zinc-50"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Move Table Modal */}
      <PortalModal
        open={Boolean(movingOrder)}
        onClose={() => setMovingOrder(null)}
        title={`Move ${movingOrder?.orderNumber || ''}`}
        subtitle={`Currently at ${movingOrder?.targetLabel || ''}`}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <label className="block text-xs font-semibold text-zinc-700">
            Select Destination Table
            <select
              value={destTableId}
              onChange={(e) => setDestTableId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold"
            >
              {state.tables
                .filter((t) => t.id !== movingOrder?.targetId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    Table {t.label} ({t.section} · {t.status.replace('_', ' ')})
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              if (movingOrder && destTableId) {
                moveOrderTable(movingOrder.id, destTableId);
                setMovingOrder(null);
              }
            }}
            className="h-11 w-full rounded-xl bg-[#0F3D2E] text-sm font-bold text-white hover:bg-[#14533F]"
          >
            Confirm Move
          </button>
        </div>
      </PortalModal>

      {/* Add Manual Platform / Counter Order */}
      <PortalModal
        open={addOrderOpen}
        onClose={() => setAddOrderOpen(false)}
        title="Add Platform / Counter Order"
        subtitle="Logs Swiggy, Zomato, Counter, or direct Delivery order onto KOT & Billing"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreatePlatformOrder} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Source</label>
              <select
                value={platformSource}
                onChange={(e) => setPlatformSource(e.target.value as OrderSource)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold"
              >
                <option value="Swiggy">Swiggy</option>
                <option value="Zomato">Zomato</option>
                <option value="Counter">Counter</option>
                <option value="Delivery">Direct Delivery</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Order Ref #</label>
              <input
                type="text"
                value={externalRef}
                onChange={(e) => setExternalRef(e.target.value)}
                placeholder="e.g. 8842"
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Guest Name</label>
              <input
                type="text"
                value={platformCustomer}
                onChange={(e) => setPlatformCustomer(e.target.value)}
                placeholder="Optional"
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-zinc-100 rounded-xl border border-zinc-200">
            {state.dishes
              .filter((d) => d.inStock)
              .map((dish) => {
                const qty = selectedDishQty[dish.id] || 0;
                return (
                  <div key={dish.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 truncate">{dish.name}</div>
                      <div className="font-mono text-zinc-500">{formatINR(dish.price)}</div>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedDishQty((p) => ({ ...p, [dish.id]: Math.max(0, (p[dish.id] || 0) - 1) }))
                        }
                        className="h-8 w-8 rounded-lg border border-zinc-200 font-bold text-zinc-700 hover:bg-zinc-50"
                      >
                        −
                      </button>
                      <span className="w-6 text-center font-mono font-bold tabular-nums">{qty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedDishQty((p) => ({ ...p, [dish.id]: (p[dish.id] || 0) + 1 }))
                        }
                        className="h-8 w-8 rounded-lg border border-zinc-200 font-bold text-zinc-700 hover:bg-zinc-50"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#EA580C] text-sm font-bold text-white hover:bg-[#C2410C]"
          >
            Create Order &amp; Send to Kitchen
          </button>
        </form>
      </PortalModal>

      {/* Checkout & Split Bill Modal */}
      {billingTarget && (
        <CheckoutBillModal
          open={Boolean(billingTarget)}
          onClose={() => setBillingTarget(null)}
          targetType={billingTarget.targetType}
          targetId={billingTarget.targetId}
          targetLabel={billingTarget.targetLabel}
          orderIds={billingTarget.orderIds}
          customerName={billingTarget.customerName}
          customerPhone={billingTarget.customerPhone}
        />
      )}
    </div>
  );
};
