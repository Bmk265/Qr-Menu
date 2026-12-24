import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  Truck,
  Store,
  Minus,
  Plus,
  CheckCircle2,
  MapPin,
  Search,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CartItem, Dish, DishAddon, PaymentMethod } from '../../store/types';
import { formatINR } from '../../utils/format';
import { FssaiMark, SafeDishImage } from '../shared/Badges';
import { DishCustomizeModal } from '../shared/DishCustomizeModal';
import { PortalModal } from '../shared/PortalModal';

export const OnlineStoreView: React.FC = () => {
  const { state, placeOrder, pushToast } = useAppStore();

  const [fulfillment, setFulfillment] = useState<'delivery' | 'takeaway'>('delivery');
  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [lastPlacedOrderNum, setLastPlacedOrderNum] = useState<string | null>(null);

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.dishes.filter((d) => {
      if (dietFilter === 'veg' && !d.isVeg) return false;
      if (dietFilter === 'nonveg' && d.isVeg) return false;
      if (q && !`${d.name} ${d.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.dishes, search, dietFilter]);

  const subtotal = cart.reduce((sum, i) => sum + i.unitTotal * i.qty, 0);
  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const qualifiesFreeDelivery = subtotal >= state.settings.freeDeliveryThreshold;
  const deliveryFee =
    fulfillment === 'delivery' && subtotal > 0 && !qualifiesFreeDelivery
      ? state.settings.deliveryFee
      : 0;
  const gstAmount = Math.round(((subtotal * state.settings.gstRate) / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + gstAmount + deliveryFee) * 100) / 100;
  const belowMinOrder = fulfillment === 'delivery' && subtotal < state.settings.minOnlineOrder;
  const remainingForFree = Math.max(0, state.settings.freeDeliveryThreshold - subtotal);

  const handleAdd = (payload: {
    dish: Dish;
    addons: DishAddon[];
    qty: number;
    note: string;
    unitTotal: number;
  }) => {
    const key = `${payload.dish.id}__${payload.addons.map((a) => a.id).sort().join(',')}__${payload.note}`;
    setCart((prev) => {
      const ex = prev.find((x) => x.key === key);
      if (ex) return prev.map((x) => (x.key === key ? { ...x, qty: x.qty + payload.qty } : x));
      return [
        ...prev,
        {
          key,
          dishId: payload.dish.id,
          name: payload.dish.name,
          nameTe: payload.dish.nameTe,
          station: payload.dish.station,
          isVeg: payload.dish.isVeg,
          imageUrl: payload.dish.imageUrl,
          basePrice: payload.dish.price,
          addons: payload.addons,
          qty: payload.qty,
          note: payload.note,
          unitTotal: payload.unitTotal,
        },
      ];
    });
    pushToast(`Added ${payload.dish.name} to bag`, 'success');
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev.map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0)
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (belowMinOrder) {
      pushToast(`Minimum delivery order is ${formatINR(state.settings.minOnlineOrder)}.`, 'warning');
      return;
    }
    if (!customerName.trim() || customerPhone.replace(/\D/g, '').length < 10) {
      pushToast('Please enter your name and valid 10-digit mobile number.', 'warning');
      return;
    }
    if (fulfillment === 'delivery' && !address.trim()) {
      pushToast('Please enter your delivery address.', 'warning');
      return;
    }

    const created = placeOrder({
      source: fulfillment === 'delivery' ? 'Delivery' : 'Online',
      targetType: fulfillment === 'delivery' ? 'delivery' : 'online',
      targetId: `web_${Date.now()}`,
      targetLabel: fulfillment === 'delivery' ? 'Direct Delivery' : 'Online Takeaway',
      cartItems: cart,
      customerName,
      customerPhone,
      deliveryAddress: fulfillment === 'delivery' ? address : undefined,
      deliveryLandmark: fulfillment === 'delivery' ? landmark : undefined,
      deliveryFee,
      paymentMethod,
    });

    setLastPlacedOrderNum(created.orderNumber);
    setCart([]);
    setCheckoutOpen(false);
    pushToast(`Order ${created.orderNumber} received! Live in Manager Panel.`, 'success');
  };

  return (
    <div className="min-h-[calc(100vh-52px)] bg-[#F8F7F4] pb-20">
      {/* Direct Ordering Banner */}
      <div className="bg-[#0F3D2E] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div>
              <p className="text-xs font-medium text-emerald-200">
                Commission-Free Direct Store · {state.settings.address}
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Order Direct from {state.settings.businessName}
              </h1>
              <p className="mt-1.5 text-sm text-emerald-100/90 max-w-xl">
                Fresh Hyderabadi biryanis, tandoor plates, and South Indian tiffins. Free delivery on orders above{' '}
                <span className="font-mono font-semibold text-white">
                  {formatINR(state.settings.freeDeliveryThreshold)}
                </span>
                .
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-white/10 p-1 self-start">
              <button
                type="button"
                onClick={() => setFulfillment('delivery')}
                className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-bold transition whitespace-nowrap ${
                  fulfillment === 'delivery' ? 'bg-white text-[#0F3D2E]' : 'text-emerald-100 hover:text-white'
                }`}
              >
                <Truck className="h-4 w-4" />
                Delivery
              </button>
              <button
                type="button"
                onClick={() => setFulfillment('takeaway')}
                className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-bold transition whitespace-nowrap ${
                  fulfillment === 'takeaway' ? 'bg-white text-[#0F3D2E]' : 'text-emerald-100 hover:text-white'
                }`}
              >
                <Store className="h-4 w-4" />
                Takeaway
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Banner */}
      {lastPlacedOrderNum && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
              <span>
                Order <span className="font-mono font-bold">{lastPlacedOrderNum}</span> confirmed! It is now visible on the Live Orders board and KDS.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLastPlacedOrderNum(null)}
              className="text-xs font-bold text-emerald-800 hover:underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main 2-column Desktop Store Layout */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Catalog */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes…"
                className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
            <div className="inline-flex h-11 rounded-xl bg-zinc-200/70 p-1 self-start">
              {(['all', 'veg', 'nonveg'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDietFilter(m)}
                  className={`h-9 rounded-lg px-3.5 text-xs font-bold transition whitespace-nowrap ${
                    dietFilter === m ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                  }`}
                >
                  {m === 'all' ? 'All' : m === 'veg' ? 'Veg' : 'Non-Veg'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredDishes.map((dish) => (
              <div
                key={dish.id}
                onClick={() => setSelectedDish(dish)}
                className={`flex gap-3.5 rounded-2xl border border-zinc-200 bg-white p-3.5 cursor-pointer hover:border-zinc-300 hover:shadow-sm transition ${
                  !dish.inStock ? 'opacity-65' : ''
                }`}
              >
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-zinc-100">
                  <SafeDishImage src={dish.imageUrl} alt={dish.name} />
                </div>
                <div className="flex flex-1 flex-col min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <FssaiMark isVeg={dish.isVeg} size="sm" />
                    <span>{dish.prepTimeMin}m</span>
                    {dish.isBestseller && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#EA580C]">Popular</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-sm font-bold text-zinc-900 truncate">
                    {dish.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 line-clamp-2 flex-1">{dish.description}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-[#0F3D2E] tabular-nums">
                      {formatINR(dish.price)}
                    </span>
                    <button
                      type="button"
                      disabled={!dish.inStock}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDish(dish);
                      }}
                      className="h-9 rounded-lg bg-[#EA580C] px-3.5 text-xs font-bold text-white hover:bg-[#C2410C] disabled:bg-zinc-200 disabled:text-zinc-500 transition"
                    >
                      {dish.inStock ? 'ADD' : 'Sold Out'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sticky Order Summary Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-16 rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
            <h2 className="font-display text-base font-bold text-zinc-900 flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#0F3D2E]" />
              {fulfillment === 'delivery' ? 'Delivery Bag' : 'Takeaway Bag'}
            </h2>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">{cartCount} items</span>
          </div>

          {fulfillment === 'delivery' && (
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 text-xs space-y-1.5">
              {qualifiesFreeDelivery ? (
                <div className="font-semibold text-emerald-700">Free delivery unlocked!</div>
              ) : (
                <div className="text-zinc-700">
                  Add <span className="font-mono font-bold">{formatINR(remainingForFree)}</span> more for free delivery.
                </div>
              )}
              <div className="h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
                <div
                  className="h-full bg-[#0F3D2E] transition-all"
                  style={{
                    width: `${Math.min(100, (subtotal / Math.max(1, state.settings.freeDeliveryThreshold)) * 100)}%`,
                  }}
                />
              </div>
              {belowMinOrder && subtotal > 0 && (
                <p className="text-amber-700 font-medium">
                  Minimum delivery order is {formatINR(state.settings.minOnlineOrder)}.
                </p>
              )}
            </div>
          )}

          {cart.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              Select dishes from the menu to start your direct order.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100 max-h-64 overflow-y-auto pr-1">
              {cart.map((it) => (
                <div key={it.key} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-900 truncate">{it.name}</div>
                    {it.addons.length > 0 && (
                      <div className="text-[11px] text-zinc-500 truncate">
                        + {it.addons.map((a) => a.name).join(', ')}
                      </div>
                    )}
                    <div className="font-mono text-xs text-zinc-700 tabular-nums mt-0.5">
                      {formatINR(it.unitTotal * it.qty)}
                    </div>
                  </div>
                  <div className="inline-flex items-center rounded-lg border border-zinc-200 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(it.key, -1)}
                      aria-label="Decrease"
                      className="flex h-8 w-8 items-center justify-center text-zinc-600 hover:bg-zinc-100"
                    >
                      {it.qty === 1 ? <Trash2 className="h-3.5 w-3.5 text-red-600" /> : <Minus className="h-3.5 w-3.5" />}
                    </button>
                    <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">{it.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(it.key, 1)}
                      aria-label="Increase"
                      className="flex h-8 w-8 items-center justify-center text-zinc-600 hover:bg-zinc-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {cart.length > 0 && (
            <>
              <div className="space-y-1.5 border-t border-zinc-100 pt-3 text-xs tabular-nums">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>GST ({state.settings.gstRate}%)</span>
                  <span className="font-mono">{formatINR(gstAmount)}</span>
                </div>
                {fulfillment === 'delivery' && (
                  <div className="flex justify-between text-zinc-600">
                    <span>Delivery Fee</span>
                    <span className="font-mono">{deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-zinc-200 text-sm font-bold text-zinc-900">
                  <span>To Pay</span>
                  <span className="font-mono text-[#0F3D2E]">{formatINR(grandTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={belowMinOrder}
                onClick={() => setCheckoutOpen(true)}
                className="h-12 w-full rounded-xl bg-[#EA580C] text-sm font-bold text-white hover:bg-[#C2410C] disabled:bg-zinc-200 disabled:text-zinc-500 active:scale-[0.98] transition"
              >
                {belowMinOrder
                  ? `Min order ${formatINR(state.settings.minOnlineOrder)}`
                  : `Proceed to Checkout • ${formatINR(grandTotal)}`}
              </button>
            </>
          )}
        </aside>
      </div>

      {/* Dish Modal */}
      <DishCustomizeModal
        dish={selectedDish}
        lang="en"
        onClose={() => setSelectedDish(null)}
        onAdd={handleAdd}
      />

      {/* Checkout Modal */}
      <PortalModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title={fulfillment === 'delivery' ? 'Delivery Checkout' : 'Takeaway Checkout'}
        subtitle={`Payable total ${formatINR(grandTotal)} (incl. GST)`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm focus:border-[#0F3D2E] focus:outline-none"
                placeholder="e.g. Rohan Sharma"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Mobile Number *</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm font-mono focus:border-[#0F3D2E] focus:outline-none"
                placeholder="10-digit number"
              />
            </div>
          </div>

          {fulfillment === 'delivery' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#0F3D2E]" />
                  Delivery Address *
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
                  placeholder="House/Flat No., Building, Street, Area"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Nearby Landmark</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm focus:border-[#0F3D2E] focus:outline-none"
                  placeholder="e.g. Opposite Metro Gate B"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-2">Payment Method</label>
            <div className="grid grid-cols-3 gap-2">
              {(['UPI', 'Online', 'COD'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`h-11 rounded-xl border text-xs font-bold transition ${
                    paymentMethod === method
                      ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  {method === 'COD' ? 'Cash on Delivery' : method === 'Online' ? 'Card / Online' : 'UPI Pay'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="h-12 w-full rounded-xl bg-[#EA580C] text-sm font-bold text-white hover:bg-[#C2410C] transition tabular-nums"
          >
            Place Order • {formatINR(grandTotal)}
          </button>
        </form>
      </PortalModal>
    </div>
  );
};
