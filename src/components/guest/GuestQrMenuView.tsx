import React, { useMemo, useState } from 'react';
import {
  Search,
  Droplets,
  Bell,
  ReceiptText,
  ShoppingBag,
  Clock,
  Globe,
  Plus,
  Minus,
  Check,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CartItem, Dish, DishAddon, Language, OrderStatus } from '../../store/types';
import { formatINR, formatTimeShort } from '../../utils/format';
import { FssaiMark, ORDER_STATUS_META, SafeDishImage, SpiceIndicator } from '../shared/Badges';
import { DishCustomizeModal } from '../shared/DishCustomizeModal';
import { PortalModal } from '../shared/PortalModal';

const UI_COPY = {
  en: {
    searchPlaceholder: 'Search biryani, dosa, tikka, chai…',
    all: 'All',
    veg: 'Veg',
    nonVeg: 'Non-Veg',
    water: 'Water',
    waiter: 'Call Waiter',
    bill: 'Bill Please',
    open: 'Open',
    closed: 'Closed',
    add: 'ADD',
    soldOut: 'Sold Out',
    bestseller: 'Bestseller',
    viewCart: 'View Cart',
    placeOrder: 'Send Order to Kitchen',
    itemsInCart: 'Your Order',
    emptyCart: 'Your cart is empty. Tap any dish to customize and add.',
    liveTracker: 'Live Orders',
    subtotal: 'Subtotal',
    gst: 'GST',
    total: 'Total',
    nameLabel: 'Your Name',
    phoneLabel: 'Mobile Number',
    optional: 'Optional',
    required: 'Required',
    noDishes: 'No dishes match your filter.',
  },
  te: {
    searchPlaceholder: 'బిర్యానీ, దోస, టిక్కా, చాయ్ వెతకండి…',
    all: 'అన్నీ',
    veg: 'వెజ్',
    nonVeg: 'నాన్-వెజ్',
    water: 'నీళ్లు',
    waiter: 'వెయిటర్',
    bill: 'బిల్లు',
    open: 'తెరిచి ఉంది',
    closed: 'మూసి ఉంది',
    add: 'జోడించు',
    soldOut: 'అందుబాటులో లేదు',
    bestseller: 'ప్రసిద్ధం',
    viewCart: 'కార్ట్ చూడండి',
    placeOrder: 'కిచెన్‌కు ఆర్డర్ పంపండి',
    itemsInCart: 'మీ ఆర్డర్',
    emptyCart: 'మీ కార్ట్ ఖాళీగా ఉంది. డిష్ ఎంచుకుని జోడించండి.',
    liveTracker: 'లైవ్ ఆర్డర్లు',
    subtotal: 'మొత్తం',
    gst: 'జీఎస్టీ',
    total: 'గ్రాండ్ టోటల్',
    nameLabel: 'మీ పేరు',
    phoneLabel: 'మొబైల్ నంబర్',
    optional: 'ఐచ్ఛికం',
    required: 'తప్పనిసరి',
    noDishes: 'ఈ ఫిల్టర్‌కు వంటకాలు లేవు.',
  },
};

const TRACKER_STEPS: { key: OrderStatus; en: string; te: string }[] = [
  { key: 'new', en: 'New', te: 'కొత్తది' },
  { key: 'accepted', en: 'Accepted', te: 'స్వీకరించబడింది' },
  { key: 'preparing', en: 'Preparing', te: 'తయారవుతోంది' },
  { key: 'ready', en: 'Ready', te: 'సిద్ధం' },
  { key: 'served', en: 'Served', te: 'వడ్డించబడింది' },
  { key: 'paid', en: 'Paid', te: 'చెల్లించబడింది' },
];

export const GuestQrMenuView: React.FC = () => {
  const {
    state,
    setGuestTarget,
    placeOrder,
    createServiceRequest,
    pushToast,
  } = useAppStore();

  const [lang, setLang] = useState<Language>('en');
  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [activeCatId, setActiveCatId] = useState<string>('all');
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  const t = UI_COPY[lang];

  const currentTargetLabel = useMemo(() => {
    if (state.guestTarget.type === 'table') {
      const tb = state.tables.find((x) => x.id === state.guestTarget.id);
      return tb ? `Table ${tb.label}` : 'Table T1';
    }
    const rm = state.rooms.find((x) => x.id === state.guestTarget.id);
    return rm ? `Room ${rm.number}` : 'Room 101';
  }, [state.guestTarget, state.tables, state.rooms]);

  const activeTargetOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.targetType === state.guestTarget.type && o.targetId === state.guestTarget.id)
        .sort((a, b) => b.createdAt - a.createdAt),
    [state.orders, state.guestTarget]
  );

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.dishes.filter((d) => {
      if (activeCatId !== 'all' && d.categoryId !== activeCatId) return false;
      if (dietFilter === 'veg' && !d.isVeg) return false;
      if (dietFilter === 'nonveg' && d.isVeg) return false;
      if (q) {
        const hay = `${d.name} ${d.nameTe} ${d.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.dishes, activeCatId, dietFilter, search]);

  const handleAddToCart = (payload: {
    dish: Dish;
    addons: DishAddon[];
    qty: number;
    note: string;
    unitTotal: number;
  }) => {
    const addonKey = payload.addons.map((a) => a.id).sort().join(',');
    const key = `${payload.dish.id}__${addonKey}__${payload.note}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + payload.qty } : i));
      }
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
    pushToast(`Added ${payload.qty}× ${payload.dish.name}`, 'success');
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.unitTotal * i.qty, 0);
  const cartGst = Math.round(((cartSubtotal * state.settings.gstRate) / 100) * 100) / 100;
  const cartTotal = Math.round((cartSubtotal + cartGst) * 100) / 100;

  const handleSubmitOrder = () => {
    if (!state.settings.isOpen) {
      pushToast('Restaurant is currently closed for orders.', 'warning');
      return;
    }
    if (cart.length === 0) return;
    if (state.settings.requireCustomerName && !guestName.trim()) {
      pushToast('Please enter your name before placing the order.', 'warning');
      return;
    }
    if (state.settings.requireCustomerPhone && guestPhone.replace(/\D/g, '').length < 10) {
      pushToast('Please enter a valid 10-digit mobile number.', 'warning');
      return;
    }

    const created = placeOrder({
      source: state.guestTarget.type === 'room' ? 'Room' : 'Table',
      targetType: state.guestTarget.type,
      targetId: state.guestTarget.id,
      targetLabel: currentTargetLabel,
      cartItems: cart,
      customerName: guestName,
      customerPhone: guestPhone,
    });

    setCart([]);
    setCartOpen(false);
    setTrackerOpen(true);
    pushToast(`Order ${created.orderNumber} sent to kitchen!`, 'success');
  };

  const selectedValue = `${state.guestTarget.type}:${state.guestTarget.id}`;

  return (
    <div className="min-h-[calc(100vh-52px)] bg-[#F8F7F4] pb-28">
      {/* Guest Venue Header */}
      <div className="bg-white border-b border-zinc-200">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F3D2E] font-display text-sm font-bold text-white">
                DC
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <span className={state.settings.isOpen ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                    {state.settings.isOpen ? t.open : t.closed}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{state.settings.subtitle}</span>
                </div>
                <h1 className="font-display text-lg font-bold text-zinc-900 truncate">
                  {state.settings.businessName}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Table / Room QR Switcher */}
              <select
                aria-label="Select table or room"
                value={selectedValue}
                onChange={(e) => {
                  const [type, id] = e.target.value.split(':') as ['table' | 'room', string];
                  setGuestTarget(type, id);
                }}
                className="h-11 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm font-semibold text-zinc-900 focus:border-[#0F3D2E] focus:outline-none"
              >
                <optgroup label="Restaurant Tables">
                  {state.tables.map((tb) => (
                    <option key={tb.id} value={`table:${tb.id}`}>
                      Table {tb.label} ({tb.section})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Hotel Rooms">
                  {state.rooms.map((rm) => (
                    <option key={rm.id} value={`room:${rm.id}`}>
                      Room {rm.number} ({rm.type})
                    </option>
                  ))}
                </optgroup>
              </select>

              {/* EN / Telugu Toggle */}
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'te' : 'en'))}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-900 hover:bg-zinc-50 active:scale-95 transition whitespace-nowrap"
              >
                <Globe className="h-4 w-4 text-[#0F3D2E]" />
                {lang === 'en' ? 'తెలుగు' : 'EN'}
              </button>
            </div>
          </div>

          {/* One-Tap Service Requests + Live Tracker trigger */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                createServiceRequest('water', state.guestTarget.type, state.guestTarget.id, currentTargetLabel)
              }
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-semibold text-zinc-800 hover:bg-sky-50 hover:border-sky-200 hover:text-sky-900 active:scale-95 transition whitespace-nowrap"
            >
              <Droplets className="h-4 w-4 text-sky-600" />
              {t.water}
            </button>
            <button
              type="button"
              onClick={() =>
                createServiceRequest('waiter', state.guestTarget.type, state.guestTarget.id, currentTargetLabel)
              }
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-semibold text-zinc-800 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-900 active:scale-95 transition whitespace-nowrap"
            >
              <Bell className="h-4 w-4 text-amber-600" />
              {t.waiter}
            </button>
            <button
              type="button"
              onClick={() =>
                createServiceRequest('bill', state.guestTarget.type, state.guestTarget.id, currentTargetLabel)
              }
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-semibold text-zinc-800 hover:bg-red-50 hover:border-red-200 hover:text-red-900 active:scale-95 transition whitespace-nowrap"
            >
              <ReceiptText className="h-4 w-4 text-red-600" />
              {t.bill}
            </button>

            {activeTargetOrders.length > 0 && (
              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 text-xs font-bold text-[#0F3D2E] hover:bg-emerald-100 active:scale-95 transition whitespace-nowrap"
              >
                <span>{t.liveTracker} ({activeTargetOrders.length})</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Search, Diet Filter & Category Rail */}
      <div className="mx-auto max-w-6xl px-4 pt-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#0F3D2E] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/10"
            />
          </div>

          <div className="inline-flex h-11 items-center rounded-xl bg-zinc-200/70 p-1 shrink-0 self-start">
            {(['all', 'veg', 'nonveg'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDietFilter(mode)}
                className={`h-9 px-3.5 rounded-lg text-xs font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  dietFilter === mode
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {mode === 'veg' && <FssaiMark isVeg size="sm" />}
                {mode === 'nonveg' && <FssaiMark isVeg={false} size="sm" />}
                {mode === 'all' ? t.all : mode === 'veg' ? t.veg : t.nonVeg}
              </button>
            ))}
          </div>
        </div>

        {/* Category Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActiveCatId('all')}
            className={`h-10 shrink-0 rounded-xl px-4 text-xs font-semibold transition whitespace-nowrap border ${
              activeCatId === 'all'
                ? 'bg-[#0F3D2E] text-white border-[#0F3D2E]'
                : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
            }`}
          >
            {t.all} ({state.dishes.length})
          </button>
          {state.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCatId(cat.id)}
              className={`h-10 shrink-0 rounded-xl px-4 text-xs font-semibold transition whitespace-nowrap border ${
                activeCatId === cat.id
                  ? 'bg-[#0F3D2E] text-white border-[#0F3D2E]'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              {lang === 'te' ? cat.nameTe : cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Dish Grid (Responsive: 1 col mobile, 2 col tablet, 3 col desktop) */}
      <div className="mx-auto max-w-6xl px-4 pt-4">
        {filteredDishes.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white py-14 text-center">
            <p className="text-sm font-medium text-zinc-600">{t.noDishes}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDishes.map((dish) => {
              const title = lang === 'te' && dish.nameTe ? dish.nameTe : dish.name;
              const desc = lang === 'te' && dish.descriptionTe ? dish.descriptionTe : dish.description;
              const inCartCount = cart
                .filter((i) => i.dishId === dish.id)
                .reduce((sum, i) => sum + i.qty, 0);

              return (
                <article
                  key={dish.id}
                  onClick={() => setSelectedDish(dish)}
                  className={`group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition cursor-pointer hover:border-zinc-300 hover:shadow-md ${
                    !dish.inStock ? 'opacity-70' : ''
                  }`}
                >
                  <div className="relative h-44 w-full overflow-hidden bg-zinc-100">
                    <SafeDishImage
                      src={dish.imageUrl}
                      alt={title}
                      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                        !dish.inStock ? 'grayscale' : ''
                      }`}
                    />
                    {!dish.inStock && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                        <span className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-zinc-900">
                          {t.soldOut}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <FssaiMark isVeg={dish.isVeg} size="sm" />
                      <span>{dish.isVeg ? t.veg : t.nonVeg}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3 w-3" />
                        {dish.prepTimeMin}m
                      </span>
                      {dish.spiceLevel > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <SpiceIndicator level={dish.spiceLevel} />
                        </>
                      )}
                      {dish.isBestseller && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#EA580C]">{t.bestseller}</span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-1.5 font-display text-base font-bold text-zinc-900 leading-snug">
                      {title}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-600 line-clamp-2 leading-relaxed flex-1">
                      {desc}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                      <span className="font-mono text-base font-bold text-[#0F3D2E] tabular-nums">
                        {formatINR(dish.price)}
                      </span>
                      <button
                        type="button"
                        disabled={!dish.inStock}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDish(dish);
                        }}
                        className={`inline-flex h-11 min-w-[88px] items-center justify-center gap-1 rounded-xl px-4 text-xs font-bold transition active:scale-95 ${
                          !dish.inStock
                            ? 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                            : inCartCount > 0
                              ? 'bg-[#0F3D2E] text-white hover:bg-[#14533F]'
                              : 'bg-[#EA580C] text-white hover:bg-[#C2410C]'
                        }`}
                      >
                        {dish.inStock ? (
                          inCartCount > 0 ? `${t.add} (${inCartCount})` : t.add
                        ) : (
                          t.soldOut
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 safe-pb pointer-events-none">
          <div className="mx-auto max-w-2xl pointer-events-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex h-14 w-full items-center justify-between gap-4 rounded-2xl bg-[#0F3D2E] px-5 text-white shadow-xl shadow-[#0F3D2E]/25 hover:bg-[#14533F] active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-3">
                <ShoppingBag className="h-5 w-5 text-amber-300" />
                <div className="text-left">
                  <div className="text-xs font-medium text-emerald-100 tabular-nums">
                    {cartCount} {cartCount === 1 ? 'item' : 'items'} · {currentTargetLabel}
                  </div>
                  <div className="font-mono text-sm font-bold tabular-nums">{formatINR(cartTotal)}</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-sm font-bold whitespace-nowrap">
                {t.viewCart}
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Dish Customization Popup */}
      <DishCustomizeModal
        dish={selectedDish}
        lang={lang}
        onClose={() => setSelectedDish(null)}
        onAdd={handleAddToCart}
      />

      {/* Cart Checkout Sheet */}
      <PortalModal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={t.itemsInCart}
        subtitle={`${currentTargetLabel} · ${state.settings.businessName}`}
        variant="sheet"
        maxWidth="max-w-lg"
        footer={
          cart.length > 0 ? (
            <button
              type="button"
              onClick={handleSubmitOrder}
              className="h-12 w-full rounded-xl bg-[#EA580C] text-sm font-bold text-white hover:bg-[#C2410C] active:scale-[0.98] transition tabular-nums"
            >
              {t.placeOrder} • {formatINR(cartTotal)}
            </button>
          ) : undefined
        }
      >
        {cart.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-500">{t.emptyCart}</p>
        ) : (
          <div className="space-y-5">
            <div className="divide-y divide-zinc-100">
              {cart.map((item) => (
                <div key={item.key} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <FssaiMark isVeg={item.isVeg} size="sm" />
                      <span className="text-sm font-semibold text-zinc-900 truncate">
                        {lang === 'te' && item.nameTe ? item.nameTe : item.name}
                      </span>
                    </div>
                    {item.addons.length > 0 && (
                      <p className="mt-0.5 text-xs text-zinc-500">
                        + {item.addons.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    {item.note && (
                      <p className="mt-0.5 text-xs text-amber-700">Note: {item.note}</p>
                    )}
                    <div className="mt-1 font-mono text-xs font-semibold text-zinc-700 tabular-nums">
                      {formatINR(item.unitTotal * item.qty)}
                    </div>
                  </div>
                  <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-zinc-50 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, -1)}
                      aria-label="Remove one"
                      className="flex h-11 w-11 items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-l-xl"
                    >
                      {item.qty === 1 ? <Trash2 className="h-4 w-4 text-red-600" /> : <Minus className="h-4 w-4" />}
                    </button>
                    <span className="min-w-[26px] text-center font-mono text-sm font-bold tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, 1)}
                      aria-label="Add one"
                      className="flex h-11 w-11 items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-r-xl"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Guest Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-zinc-200 pt-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  {t.nameLabel} ({state.settings.requireCustomerName ? t.required : t.optional})
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Enter your name"
                  className="h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm focus:border-[#0F3D2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  {t.phoneLabel} ({state.settings.requireCustomerPhone ? t.required : t.optional})
                </label>
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm font-mono focus:border-[#0F3D2E] focus:outline-none"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-zinc-600">
                <span>{t.subtotal}</span>
                <span className="font-mono">{formatINR(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>
                  {t.gst} ({state.settings.gstRate}%)
                </span>
                <span className="font-mono">{formatINR(cartGst)}</span>
              </div>
              <div className="flex justify-between font-bold text-zinc-900 pt-1.5 border-t border-zinc-200">
                <span>{t.total}</span>
                <span className="font-mono text-[#0F3D2E]">{formatINR(cartTotal)}</span>
              </div>
            </div>
          </div>
        )}
      </PortalModal>

      {/* Live Order Status Tracker */}
      <PortalModal
        open={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        title={t.liveTracker}
        subtitle={`${currentTargetLabel} · Auto-updates live`}
        variant="sheet"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          {activeTargetOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">No orders placed yet for {currentTargetLabel}.</p>
          ) : (
            activeTargetOrders.map((order) => {
              const currentStepIdx = TRACKER_STEPS.findIndex((s) => s.key === order.status);
              const meta = ORDER_STATUS_META[order.status];
              return (
                <div key={order.id} className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <span className="font-mono font-bold text-zinc-900">{order.orderNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>Token #{order.tokenNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimeShort(order.createdAt)}</span>
                      </div>
                    </div>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md border ${meta.bg} ${meta.text} ${meta.border}`}>
                      {meta.label}
                    </span>
                  </div>

                  {/* Stepper */}
                  <div className="grid grid-cols-6 gap-1 pt-1">
                    {TRACKER_STEPS.map((st, idx) => {
                      const done = currentStepIdx >= idx;
                      return (
                        <div key={st.key} className="flex flex-col items-center gap-1 text-center">
                          <div
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold transition ${
                              done ? 'bg-[#0F3D2E] text-white' : 'bg-zinc-100 text-zinc-400'
                            }`}
                          >
                            {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                          </div>
                          <span className={`text-[10px] leading-tight ${done ? 'font-semibold text-zinc-900' : 'text-zinc-400'}`}>
                            {lang === 'te' ? st.te : st.en}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t border-zinc-100 pt-2.5 text-xs text-zinc-700 space-y-1">
                    {order.items.map((it) => (
                      <div key={it.id} className="flex justify-between tabular-nums">
                        <span>
                          {it.qty}× {lang === 'te' && it.nameTe ? it.nameTe : it.name}
                        </span>
                        <span className="font-mono">{formatINR(it.lineTotal)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-1.5 border-t border-zinc-100 font-bold text-zinc-900 tabular-nums">
                      <span>{t.total} (incl. GST)</span>
                      <span className="font-mono text-[#0F3D2E]">{formatINR(order.grandTotal)}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </PortalModal>
    </div>
  );
};
