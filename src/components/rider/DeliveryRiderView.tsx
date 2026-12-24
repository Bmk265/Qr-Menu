import React, { useMemo } from 'react';
import { Bike, MapPin, Phone, CheckCircle2, Navigation, Banknote } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatINR, formatTimeShort } from '../../utils/format';
import { ORDER_STATUS_META } from '../shared/Badges';

export const DeliveryRiderView: React.FC = () => {
  const { state, updateOrderStatus } = useAppStore();

  const deliveryOrders = useMemo(() => {
    return state.orders
      .filter((o) => o.source === 'Delivery' || o.source === 'Online')
      .filter((o) => o.status !== 'cancelled')
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [state.orders]);

  const activeDeliveries = deliveryOrders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'paid'
  );
  const completedDeliveries = deliveryOrders.filter(
    (o) => o.status === 'delivered' || o.status === 'paid'
  );

  return (
    <div className="min-h-[calc(100vh-52px)] bg-[#F8F7F4] p-4 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EA580C] text-white">
              <Bike className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-zinc-900">Delivery Rider Queue</h1>
              <p className="text-xs text-zinc-500">
                {activeDeliveries.length} active · {completedDeliveries.length} completed
              </p>
            </div>
          </div>
        </div>

        {/* Active Deliveries */}
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-zinc-900">Active Runs</h2>
          {activeDeliveries.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white py-12 text-center text-sm text-zinc-500">
              No active deliveries right now. Place a delivery order in the Online Store to test!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeDeliveries.map((order) => {
                const meta = ORDER_STATUS_META[order.status];
                const isCOD = order.paymentMethod === 'COD';
                return (
                  <div
                    key={order.id}
                    className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-xs font-bold text-zinc-500">
                          {order.orderNumber} · {formatTimeShort(order.createdAt)}
                        </div>
                        <h3 className="font-display text-lg font-bold text-zinc-900">
                          {order.customerName || 'Guest'}
                        </h3>
                      </div>
                      <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.bg} ${meta.text} ${meta.border}`}>
                        {meta.label}
                      </span>
                    </div>

                    {order.deliveryAddress ? (
                      <div className="rounded-xl bg-zinc-50 border border-zinc-100 p-3 text-xs space-y-1">
                        <div className="flex items-start gap-1.5 text-zinc-800 font-medium">
                          <MapPin className="h-4 w-4 text-[#EA580C] shrink-0 mt-0.5" />
                          <span>{order.deliveryAddress}</span>
                        </div>
                        {order.deliveryLandmark && (
                          <div className="pl-5 text-zinc-500">Landmark: {order.deliveryLandmark}</div>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-500">Counter / Takeaway Pickup</div>
                    )}

                    <div className="flex items-center justify-between text-xs border-t border-zinc-100 pt-2.5 tabular-nums">
                      <span className="text-zinc-600">{order.items.reduce((s, i) => s + i.qty, 0)} items</span>
                      <span className={`inline-flex items-center gap-1 font-mono font-bold ${isCOD ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {isCOD && <Banknote className="h-3.5 w-3.5" />}
                        {isCOD ? `Collect ${formatINR(order.grandTotal)} (COD)` : `Prepaid (${order.paymentMethod || 'Online'})`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {order.customerPhone && (
                        <a
                          href={`tel:${order.customerPhone}`}
                          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
                        >
                          <Phone className="h-4 w-4" />
                          Call
                        </a>
                      )}
                      {order.status !== 'out_for_delivery' ? (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, 'out_for_delivery')}
                          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F3D2E] text-xs font-bold text-white hover:bg-[#14533F]"
                        >
                          <Navigation className="h-4 w-4" />
                          Start Delivery
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, 'delivered')}
                          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] text-xs font-bold text-white hover:bg-[#C2410C]"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark Delivered
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Completed Runs */}
        {completedDeliveries.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-bold text-zinc-900">Completed Deliveries</h2>
            <div className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
              {completedDeliveries.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs tabular-nums">
                  <div>
                    <span className="font-mono font-bold text-zinc-900">{o.orderNumber}</span>
                    <span className="text-zinc-500 ml-2">{o.customerName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-zinc-700">{formatINR(o.grandTotal)}</span>
                    <span className="font-bold text-emerald-700">Delivered</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
