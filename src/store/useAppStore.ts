import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  AppSettings,
  AppState,
  AppView,
  Bill,
  BillLineItem,
  CartItem,
  Category,
  Dish,
  FloorStatus,
  HotelRoom,
  Ingredient,
  Order,
  OrderSource,
  OrderStatus,
  PanelTab,
  PaymentMethod,
  RoomBooking,
  RoomExtra,
  ServiceRequest,
  SplitPaymentEntry,
  StaffMember,
} from './types';
import { createSeedState } from './seedData';
import { generateInvoiceNumber, nightsBetween, uid } from '../utils/format';
import { playOrderBuzzer, playReadyDing, playServiceChime } from '../utils/audio';

const STORAGE_KEY = 'deccan_courtyard_hms_v1';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export interface PlaceOrderInput {
  source: OrderSource;
  targetType: Order['targetType'];
  targetId: string;
  targetLabel: string;
  cartItems: CartItem[];
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
  deliveryFee?: number;
  discount?: number;
  paymentMethod?: PaymentMethod;
  externalRef?: string;
}

interface StoreContextValue {
  state: AppState;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;

  // Navigation & UI
  setActiveView: (view: AppView) => void;
  setActivePanelTab: (tab: PanelTab) => void;
  setGuestTarget: (type: 'table' | 'room', id: string) => void;
  toggleOfflineMode: () => void;
  toggleSound: () => void;
  toggleKdsDark: () => void;
  toggleCounterDark: () => void;
  resetDemoData: () => void;

  // Staff / PIN
  unlockWithPin: (pin: string) => StaffMember | null;
  lockPanel: () => void;
  switchStaffDirect: (staffId: string) => void;
  saveStaff: (member: Omit<StaffMember, 'id'> & { id?: string }) => void;
  deleteStaff: (staffId: string) => void;

  // Orders
  placeOrder: (input: PlaceOrderInput) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  moveOrderTable: (orderId: string, newTableId: string) => void;
  reprintKot: (orderId: string) => void;
  assignRider: (orderId: string, riderId: string) => void;

  // Service requests
  createServiceRequest: (type: ServiceRequest['type'], targetType: 'table' | 'room', targetId: string, targetLabel: string) => void;
  resolveServiceRequest: (id: string) => void;

  // Floor & Rooms
  updateTableStatus: (tableId: string, status: FloorStatus, reservedName?: string, reservedTime?: string) => void;
  updateRoomStatus: (roomId: string, status: FloorStatus) => void;
  addRoomExtra: (roomId: string, label: string, amount: number) => void;
  removeRoomExtra: (roomId: string, extraId: string) => void;
  addOrUpdateBooking: (booking: Omit<RoomBooking, 'id'> & { id?: string }) => void;
  updateBookingStatus: (bookingId: string, status: RoomBooking['status']) => void;
  deleteBooking: (bookingId: string) => void;

  // Billing / Settlement
  settleTargetBill: (params: {
    targetType: Bill['targetType'];
    targetId: string;
    targetLabel: string;
    orderIds: string[];
    discount: number;
    paymentMethod: PaymentMethod;
    splitPayments?: SplitPaymentEntry[];
    customerName?: string;
    customerPhone?: string;
    includeRoomStay?: boolean;
  }) => Bill;
  clearTableOrRoom: (targetType: 'table' | 'room', targetId: string) => void;

  // Menu Editor
  toggleDishStock: (dishId: string) => void;
  saveDish: (dish: Omit<Dish, 'id'> & { id?: string }) => void;
  deleteDish: (dishId: string) => void;
  saveCategory: (cat: Omit<Category, 'id'> & { id?: string }) => void;
  deleteCategory: (catId: string) => void;

  // Inventory
  adjustIngredientStock: (params: {
    ingredientId: string;
    type: 'stock_in' | 'wastage' | 'adjustment';
    qty: number;
    note: string;
  }) => void;
  saveIngredient: (ing: Omit<Ingredient, 'id'> & { id?: string }) => void;

  // Settings & CRM
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateCustomerNote: (customerId: string, note: string) => void;

  // Helpers
  currentStaff: StaffMember | null;
  pendingSyncCount: number;
  unresolvedRequestsCount: number;
  lowStockCount: number;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadInitialState(): AppState {
  if (typeof window === 'undefined') return createSeedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.dishes)) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const soundRef = useRef(state.soundEnabled);
  soundRef.current = state.soundEnabled;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota fallback silently ignored
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const setActiveView = useCallback((view: AppView) => {
    setState((s) => ({ ...s, activeView: view }));
  }, []);

  const setActivePanelTab = useCallback((tab: PanelTab) => {
    setState((s) => ({ ...s, activePanelTab: tab }));
  }, []);

  const setGuestTarget = useCallback((type: 'table' | 'room', id: string) => {
    setState((s) => ({ ...s, guestTarget: { type, id } }));
  }, []);

  const toggleOfflineMode = useCallback(() => {
    setState((s) => {
      const nextOffline = !s.offlineMode;
      if (!nextOffline) {
        // Reconnect & sync queued orders
        const pending = s.orders.filter((o) => o.pendingSync).length;
        if (pending > 0) {
          setTimeout(() => pushToast(`Synced ${pending} offline order${pending > 1 ? 's' : ''} successfully.`, 'success'), 50);
        } else {
          setTimeout(() => pushToast('Back online. All orders synced.', 'success'), 50);
        }
        return {
          ...s,
          offlineMode: false,
          orders: s.orders.map((o) => (o.pendingSync ? { ...o, pendingSync: false } : o)),
        };
      }
      setTimeout(() => pushToast('Offline simulation active. New orders will queue locally.', 'warning'), 50);
      return { ...s, offlineMode: true };
    });
  }, [pushToast]);

  const toggleSound = useCallback(() => {
    setState((s) => {
      const next = !s.soundEnabled;
      if (next) playReadyDing();
      return { ...s, soundEnabled: next };
    });
  }, []);

  const toggleKdsDark = useCallback(() => {
    setState((s) => ({ ...s, kdsDark: !s.kdsDark }));
  }, []);

  const toggleCounterDark = useCallback(() => {
    setState((s) => ({ ...s, counterDark: !s.counterDark }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    pushToast('Demo data restored to initial state.', 'success');
  }, [pushToast]);

  // Staff / PIN
  const unlockWithPin = useCallback((pin: string): StaffMember | null => {
    const found = state.staff.find((st) => st.active && st.pin === pin);
    if (found) {
      setState((s) => ({ ...s, currentStaffId: found.id, pinLocked: false }));
      pushToast(`Signed in as ${found.name} (${found.role}).`, 'success');
      return found;
    }
    return null;
  }, [state.staff, pushToast]);

  const lockPanel = useCallback(() => {
    setState((s) => ({ ...s, pinLocked: true }));
  }, []);

  const switchStaffDirect = useCallback((staffId: string) => {
    const found = state.staff.find((st) => st.id === staffId);
    if (!found) return;
    setState((s) => ({ ...s, currentStaffId: found.id, pinLocked: false }));
    pushToast(`Switched active staff to ${found.name} (${found.role}).`, 'info');
  }, [state.staff, pushToast]);

  const saveStaff = useCallback((member: Omit<StaffMember, 'id'> & { id?: string }) => {
    setState((s) => {
      if (member.id) {
        return {
          ...s,
          staff: s.staff.map((st) => (st.id === member.id ? { ...member, id: member.id } : st)),
        };
      }
      return { ...s, staff: [...s.staff, { ...member, id: uid('st') }] };
    });
    pushToast(member.id ? 'Staff member updated.' : 'Staff member added.', 'success');
  }, [pushToast]);

  const deleteStaff = useCallback((staffId: string) => {
    setState((s) => ({
      ...s,
      staff: s.staff.filter((st) => st.id !== staffId),
      currentStaffId: s.currentStaffId === staffId ? s.staff[0]?.id ?? null : s.currentStaffId,
    }));
    pushToast('Staff member removed.', 'info');
  }, [pushToast]);

  // Orders & recipe auto-deduction
  const placeOrder = useCallback((input: PlaceOrderInput): Order => {
    const now = Date.now();
    let createdOrder!: Order;

    setState((s) => {
      const subtotal = input.cartItems.reduce((sum, item) => sum + item.unitTotal * item.qty, 0);
      const discount = Math.min(subtotal, Math.max(0, input.discount ?? 0));
      const deliveryFee = input.deliveryFee ?? 0;
      const taxable = Math.max(0, subtotal - discount);
      const gstAmount = Math.round(((taxable * s.settings.gstRate) / 100) * 100) / 100;
      const grandTotal = Math.round((taxable + gstAmount + deliveryFee) * 100) / 100;

      const tokenNumber = s.tokenSeq;
      const orderNumber = `ORD-${300 + tokenNumber}`;
      const newOrder: Order = {
        id: uid('ord'),
        orderNumber,
        tokenNumber,
        source: input.source,
        targetType: input.targetType,
        targetId: input.targetId,
        targetLabel: input.targetLabel,
        items: input.cartItems.map((ci) => ({
          id: uid('oi'),
          dishId: ci.dishId,
          name: ci.name,
          nameTe: ci.nameTe,
          station: ci.station,
          isVeg: ci.isVeg,
          unitPrice: ci.basePrice,
          qty: ci.qty,
          addons: ci.addons,
          note: ci.note,
          lineTotal: ci.unitTotal * ci.qty,
        })),
        status: 'new',
        paymentMethod: input.paymentMethod,
        subtotal,
        discount,
        deliveryFee,
        gstRate: s.settings.gstRate,
        gstAmount,
        grandTotal,
        customerName: input.customerName?.trim() || undefined,
        customerPhone: input.customerPhone?.trim() || undefined,
        deliveryAddress: input.deliveryAddress?.trim() || undefined,
        deliveryLandmark: input.deliveryLandmark?.trim() || undefined,
        externalRef: input.externalRef?.trim() || undefined,
        assignedRiderId:
          input.source === 'Delivery'
            ? s.staff.find((st) => st.role === 'Rider' && st.active)?.id
            : undefined,
        createdAt: now,
        updatedAt: now,
        kotReprintCount: 0,
        pendingSync: s.offlineMode,
        inventoryDeducted: true,
      };
      createdOrder = newOrder;

      // Auto-deduct linked recipe ingredients
      const nextIngredients = s.ingredients.map((ing) => ({ ...ing }));
      const newLogs = [...s.stockLogs];
      const staffName = s.staff.find((st) => st.id === s.currentStaffId)?.name || 'Kitchen Auto';
      const depletedIngredientIds = new Set<string>();

      for (const item of newOrder.items) {
        const dish = s.dishes.find((d) => d.id === item.dishId);
        if (!dish || !dish.recipe.length) continue;
        for (const r of dish.recipe) {
          const ing = nextIngredients.find((i) => i.id === r.ingredientId);
          if (!ing) continue;
          const deduction = r.qtyPerUnit * item.qty;
          const prev = ing.stock;
          const next = Math.max(0, Math.round((prev - deduction) * 1000) / 1000);
          ing.stock = next;
          if (next === 0) depletedIngredientIds.add(ing.id);
          newLogs.unshift({
            id: uid('sl'),
            ingredientId: ing.id,
            ingredientName: ing.name,
            type: 'order_deduction',
            qtyDelta: -Math.round(deduction * 1000) / 1000,
            balanceAfter: next,
            note: `${orderNumber} (${item.qty}× ${item.name})`,
            createdAt: now,
            staffName,
          });
        }
      }

      // Optionally mark dishes sold out when an ingredient hits 0
      const nextDishes = s.settings.autoSoldOutOnZeroStock && depletedIngredientIds.size > 0
        ? s.dishes.map((d) =>
            d.recipe.some((r) => depletedIngredientIds.has(r.ingredientId))
              ? { ...d, inStock: false }
              : d
          )
        : s.dishes;

      // Update table/room floor status
      const nextTables =
        input.targetType === 'table'
          ? s.tables.map((t) => (t.id === input.targetId ? { ...t, status: 'new_order' as FloorStatus } : t))
          : s.tables;
      const nextRooms =
        input.targetType === 'room'
          ? s.rooms.map((r) => (r.id === input.targetId ? { ...r, status: 'new_order' as FloorStatus } : r))
          : s.rooms;

      // Upsert CRM customer if phone provided
      const nextCustomers = [...s.customers];
      if (input.customerPhone && input.customerPhone.replace(/\D/g, '').length >= 8) {
        const cleanPhone = input.customerPhone.trim();
        const existingIdx = nextCustomers.findIndex((c) => c.phone === cleanPhone);
        if (existingIdx >= 0) {
          nextCustomers[existingIdx] = {
            ...nextCustomers[existingIdx],
            name: input.customerName?.trim() || nextCustomers[existingIdx].name,
            visits: nextCustomers[existingIdx].visits + 1,
            totalSpend: Math.round((nextCustomers[existingIdx].totalSpend + grandTotal) * 100) / 100,
            lastVisit: now,
          };
        } else {
          nextCustomers.unshift({
            id: uid('cust'),
            name: input.customerName?.trim() || 'Guest',
            phone: cleanPhone,
            visits: 1,
            totalSpend: grandTotal,
            lastVisit: now,
          });
        }
      }

      return {
        ...s,
        orders: [newOrder, ...s.orders],
        ingredients: nextIngredients,
        stockLogs: newLogs.slice(0, 80),
        dishes: nextDishes,
        tables: nextTables,
        rooms: nextRooms,
        customers: nextCustomers,
        tokenSeq: s.tokenSeq + 1,
      };
    });

    if (soundRef.current) playOrderBuzzer();
    return createdOrder;
  }, []);

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    const now = Date.now();
    setState((s) => {
      const targetOrder = s.orders.find((o) => o.id === orderId);
      if (!targetOrder) return s;

      const nextOrders = s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status,
              updatedAt: now,
              readyAt: status === 'ready' ? now : o.readyAt,
            }
          : o
      );

      // Recalculate floor status for table/room
      let nextTables = s.tables;
      let nextRooms = s.rooms;
      if (targetOrder.targetType === 'table' || targetOrder.targetType === 'room') {
        const siblings = nextOrders.filter(
          (o) =>
            o.targetType === targetOrder.targetType &&
            o.targetId === targetOrder.targetId &&
            o.status !== 'paid' &&
            o.status !== 'cancelled'
        );
        let derived: FloorStatus = 'free';
        if (siblings.some((o) => o.status === 'new')) derived = 'new_order';
        else if (siblings.some((o) => o.status === 'ready')) derived = 'food_ready';
        else if (siblings.length > 0) derived = 'occupied';

        if (targetOrder.targetType === 'table') {
          nextTables = s.tables.map((t) =>
            t.id === targetOrder.targetId
              ? { ...t, status: t.status === 'bill_requested' && siblings.length > 0 ? 'bill_requested' : derived }
              : t
          );
        } else {
          nextRooms = s.rooms.map((r) =>
            r.id === targetOrder.targetId
              ? {
                  ...r,
                  status:
                    r.status === 'bill_requested' && siblings.length > 0
                      ? 'bill_requested'
                      : siblings.length > 0
                        ? derived
                        : r.currentGuestName
                          ? 'occupied'
                          : 'free',
                }
              : r
          );
        }
      }

      return { ...s, orders: nextOrders, tables: nextTables, rooms: nextRooms };
    });

    if (status === 'ready' && soundRef.current) {
      playReadyDing();
    }
    pushToast(`Order moved to ${status.replace(/_/g, ' ')}.`, 'success');
  }, [pushToast]);

  const moveOrderTable = useCallback((orderId: string, newTableId: string) => {
    setState((s) => {
      const order = s.orders.find((o) => o.id === orderId);
      const destTable = s.tables.find((t) => t.id === newTableId);
      if (!order || !destTable) return s;
      const oldTableId = order.targetType === 'table' ? order.targetId : null;

      const nextOrders = s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              source: 'Table' as OrderSource,
              targetType: 'table' as const,
              targetId: destTable.id,
              targetLabel: `Table ${destTable.label}`,
              updatedAt: Date.now(),
            }
          : o
      );

      const nextTables = s.tables.map((t) => {
        if (t.id === destTable.id) return { ...t, status: 'occupied' as FloorStatus };
        if (oldTableId && t.id === oldTableId) {
          const remaining = nextOrders.some(
            (o) => o.targetType === 'table' && o.targetId === oldTableId && o.status !== 'paid' && o.status !== 'cancelled'
          );
          return remaining ? t : { ...t, status: 'free' as FloorStatus };
        }
        return t;
      });

      return { ...s, orders: nextOrders, tables: nextTables };
    });
    pushToast('Order moved to new table.', 'success');
  }, [pushToast]);

  const reprintKot = useCallback((orderId: string) => {
    setState((s) => ({
      ...s,
      orders: s.orders.map((o) => (o.id === orderId ? { ...o, kotReprintCount: o.kotReprintCount + 1 } : o)),
    }));
    pushToast('KOT sent to kitchen printer.', 'info');
  }, [pushToast]);

  const assignRider = useCallback((orderId: string, riderId: string) => {
    setState((s) => ({
      ...s,
      orders: s.orders.map((o) => (o.id === orderId ? { ...o, assignedRiderId: riderId } : o)),
    }));
    pushToast('Rider assigned to delivery.', 'info');
  }, [pushToast]);

  // Service requests
  const createServiceRequest = useCallback((
    type: ServiceRequest['type'],
    targetType: 'table' | 'room',
    targetId: string,
    targetLabel: string
  ) => {
    setState((s) => ({
      ...s,
      serviceRequests: [
        {
          id: uid('sr'),
          type,
          targetType,
          targetId,
          targetLabel,
          createdAt: Date.now(),
          resolved: false,
        },
        ...s.serviceRequests,
      ],
      tables:
        type === 'bill' && targetType === 'table'
          ? s.tables.map((t) => (t.id === targetId ? { ...t, status: 'bill_requested' } : t))
          : s.tables,
      rooms:
        type === 'bill' && targetType === 'room'
          ? s.rooms.map((r) => (r.id === targetId ? { ...r, status: 'bill_requested' } : r))
          : s.rooms,
    }));
    if (soundRef.current) playServiceChime();
    const labelMap = { water: 'Water', waiter: 'Waiter assistance', bill: 'Bill request' };
    pushToast(`${labelMap[type]} alert sent to staff for ${targetLabel}.`, 'success');
  }, [pushToast]);

  const resolveServiceRequest = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      serviceRequests: s.serviceRequests.map((sr) => (sr.id === id ? { ...sr, resolved: true } : sr)),
    }));
    pushToast('Request marked resolved.', 'success');
  }, [pushToast]);

  // Floor & Rooms
  const updateTableStatus = useCallback((tableId: string, status: FloorStatus, reservedName?: string, reservedTime?: string) => {
    setState((s) => ({
      ...s,
      tables: s.tables.map((t) =>
        t.id === tableId
          ? {
              ...t,
              status,
              reservedName: status === 'reserved' ? reservedName : undefined,
              reservedTime: status === 'reserved' ? reservedTime : undefined,
            }
          : t
      ),
    }));
  }, []);

  const updateRoomStatus = useCallback((roomId: string, status: FloorStatus) => {
    setState((s) => ({
      ...s,
      rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, status } : r)),
    }));
  }, []);

  const addRoomExtra = useCallback((roomId: string, label: string, amount: number) => {
    const extra: RoomExtra = { id: uid('ex'), label, amount, createdAt: Date.now() };
    setState((s) => ({
      ...s,
      rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, extras: [...r.extras, extra] } : r)),
    }));
    pushToast(`Added "${label}" to room bill.`, 'success');
  }, [pushToast]);

  const removeRoomExtra = useCallback((roomId: string, extraId: string) => {
    setState((s) => ({
      ...s,
      rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, extras: r.extras.filter((e) => e.id !== extraId) } : r)),
    }));
  }, []);

  const addOrUpdateBooking = useCallback((booking: Omit<RoomBooking, 'id'> & { id?: string }) => {
    setState((s) => {
      const saved: RoomBooking = booking.id
        ? { ...booking, id: booking.id }
        : { ...booking, id: uid('bk') };
      const nextBookings = booking.id
        ? s.bookings.map((b) => (b.id === booking.id ? saved : b))
        : [saved, ...s.bookings];

      const nextRooms = s.rooms.map((r) => {
        if (r.id !== saved.roomId) return r;
        if (saved.status === 'checked_in') {
          return {
            ...r,
            status: 'occupied' as FloorStatus,
            currentGuestName: saved.guestName,
            currentGuestPhone: saved.guestPhone,
            checkIn: saved.checkIn,
            checkOut: saved.checkOut,
            channel: saved.channel,
          };
        }
        if (saved.status === 'confirmed' && r.status === 'free') {
          return {
            ...r,
            status: 'reserved' as FloorStatus,
            currentGuestName: saved.guestName,
            currentGuestPhone: saved.guestPhone,
            checkIn: saved.checkIn,
            checkOut: saved.checkOut,
            channel: saved.channel,
          };
        }
        return r;
      });

      return { ...s, bookings: nextBookings, rooms: nextRooms };
    });
    pushToast(booking.id ? 'Booking updated.' : 'Booking added to calendar.', 'success');
  }, [pushToast]);

  const updateBookingStatus = useCallback((bookingId: string, status: RoomBooking['status']) => {
    setState((s) => {
      const booking = s.bookings.find((b) => b.id === bookingId);
      if (!booking) return s;
      const nextBookings = s.bookings.map((b) => (b.id === bookingId ? { ...b, status } : b));
      const nextRooms = s.rooms.map((r) => {
        if (r.id !== booking.roomId) return r;
        if (status === 'checked_in') {
          return {
            ...r,
            status: 'occupied' as FloorStatus,
            currentGuestName: booking.guestName,
            currentGuestPhone: booking.guestPhone,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            channel: booking.channel,
          };
        }
        if (status === 'checked_out' || status === 'cancelled') {
          return {
            ...r,
            status: 'free' as FloorStatus,
            currentGuestName: undefined,
            currentGuestPhone: undefined,
            checkIn: undefined,
            checkOut: undefined,
            channel: undefined,
            extras: status === 'checked_out' ? [] : r.extras,
          };
        }
        return r;
      });
      return { ...s, bookings: nextBookings, rooms: nextRooms };
    });
    pushToast(`Booking marked ${status.replace('_', ' ')}.`, 'success');
  }, [pushToast]);

  const deleteBooking = useCallback((bookingId: string) => {
    setState((s) => ({ ...s, bookings: s.bookings.filter((b) => b.id !== bookingId) }));
    pushToast('Booking removed.', 'info');
  }, [pushToast]);

  // Billing
  const settleTargetBill = useCallback((params: {
    targetType: Bill['targetType'];
    targetId: string;
    targetLabel: string;
    orderIds: string[];
    discount: number;
    paymentMethod: PaymentMethod;
    splitPayments?: SplitPaymentEntry[];
    customerName?: string;
    customerPhone?: string;
    includeRoomStay?: boolean;
  }): Bill => {
    let createdBill!: Bill;
    const now = Date.now();

    setState((s) => {
      const targetOrders = s.orders.filter((o) => params.orderIds.includes(o.id));
      const items: BillLineItem[] = [];
      let deliveryFee = 0;

      for (const o of targetOrders) {
        deliveryFee += o.deliveryFee;
        for (const it of o.items) {
          const addonLabel = it.addons.length ? ` (+${it.addons.map((a) => a.name).join(', ')})` : '';
          items.push({
            label: `${it.name}${addonLabel}`,
            qty: it.qty,
            unitPrice: it.lineTotal / it.qty,
            amount: it.lineTotal,
            kind: 'food',
          });
        }
      }

      let roomNights: number | undefined;
      if (params.includeRoomStay && params.targetType === 'room') {
        const room = s.rooms.find((r) => r.id === params.targetId);
        if (room && room.checkIn && room.checkOut) {
          roomNights = nightsBetween(room.checkIn, room.checkOut);
          items.unshift({
            label: `Room ${room.number} — ${room.type} (${roomNights} night${roomNights > 1 ? 's' : ''})`,
            qty: roomNights,
            unitPrice: room.nightlyRate,
            amount: roomNights * room.nightlyRate,
            kind: 'room',
          });
        }
        if (room && room.extras.length) {
          for (const ex of room.extras) {
            items.push({ label: ex.label, qty: 1, unitPrice: ex.amount, amount: ex.amount, kind: 'extra' });
          }
        }
      }

      const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
      const discount = Math.min(subtotal, Math.max(0, params.discount));
      const taxable = Math.max(0, subtotal - discount);
      const gstAmount = Math.round(((taxable * s.settings.gstRate) / 100) * 100) / 100;
      const cgst = Math.round((gstAmount / 2) * 100) / 100;
      const sgst = Math.round((gstAmount - cgst) * 100) / 100;
      const grandTotal = Math.round((taxable + gstAmount + deliveryFee) * 100) / 100;

      const settledBy = s.staff.find((st) => st.id === s.currentStaffId)?.name || 'Staff';
      const bill: Bill = {
        id: uid('bill'),
        invoiceNumber: generateInvoiceNumber(s.settings.invoicePrefix, s.invoiceSeq, now),
        targetType: params.targetType,
        targetLabel: params.targetLabel,
        orderIds: params.orderIds,
        items,
        subtotal,
        discount,
        deliveryFee,
        cgst,
        sgst,
        gstAmount,
        grandTotal,
        paymentMethod: params.paymentMethod,
        splitPayments: params.splitPayments,
        customerName: params.customerName || targetOrders[0]?.customerName,
        customerPhone: params.customerPhone || targetOrders[0]?.customerPhone,
        createdAt: now,
        settledBy,
        roomNights,
      };
      createdBill = bill;

      const nextOrders = s.orders.map((o) =>
        params.orderIds.includes(o.id)
          ? { ...o, status: 'paid' as OrderStatus, paymentMethod: params.paymentMethod, updatedAt: now }
          : o
      );

      const nextTables =
        params.targetType === 'table'
          ? s.tables.map((t) => (t.id === params.targetId ? { ...t, status: 'free' as FloorStatus } : t))
          : s.tables;

      const nextRooms =
        params.targetType === 'room' && params.includeRoomStay
          ? s.rooms.map((r) =>
              r.id === params.targetId
                ? {
                    ...r,
                    status: 'free' as FloorStatus,
                    currentGuestName: undefined,
                    currentGuestPhone: undefined,
                    checkIn: undefined,
                    checkOut: undefined,
                    channel: undefined,
                    extras: [],
                  }
                : r
            )
          : params.targetType === 'room'
            ? s.rooms.map((r) => (r.id === params.targetId ? { ...r, status: 'occupied' as FloorStatus } : r))
            : s.rooms;

      const nextBookings =
        params.targetType === 'room' && params.includeRoomStay
          ? s.bookings.map((b) =>
              b.roomId === params.targetId && b.status === 'checked_in'
                ? { ...b, status: 'checked_out' as const }
                : b
            )
          : s.bookings;

      const nextRequests = s.serviceRequests.map((sr) =>
        sr.targetType === params.targetType && sr.targetId === params.targetId
          ? { ...sr, resolved: true }
          : sr
      );

      return {
        ...s,
        orders: nextOrders,
        bills: [bill, ...s.bills],
        tables: nextTables,
        rooms: nextRooms,
        bookings: nextBookings,
        serviceRequests: nextRequests,
        invoiceSeq: s.invoiceSeq + 1,
      };
    });

    pushToast(`Invoice ${createdBill.invoiceNumber} settled.`, 'success');
    return createdBill;
  }, [pushToast]);

  const clearTableOrRoom = useCallback((targetType: 'table' | 'room', targetId: string) => {
    setState((s) => ({
      ...s,
      tables:
        targetType === 'table'
          ? s.tables.map((t) => (t.id === targetId ? { ...t, status: 'free', reservedName: undefined, reservedTime: undefined } : t))
          : s.tables,
      rooms:
        targetType === 'room'
          ? s.rooms.map((r) =>
              r.id === targetId
                ? {
                    ...r,
                    status: 'free',
                    currentGuestName: undefined,
                    currentGuestPhone: undefined,
                    checkIn: undefined,
                    checkOut: undefined,
                    channel: undefined,
                    extras: [],
                  }
                : r
            )
          : s.rooms,
      serviceRequests: s.serviceRequests.map((sr) =>
        sr.targetType === targetType && sr.targetId === targetId ? { ...sr, resolved: true } : sr
      ),
    }));
    pushToast(`${targetType === 'table' ? 'Table' : 'Room'} cleared and marked Free.`, 'success');
  }, [pushToast]);

  // Menu Editor
  const toggleDishStock = useCallback((dishId: string) => {
    setState((s) => ({
      ...s,
      dishes: s.dishes.map((d) => (d.id === dishId ? { ...d, inStock: !d.inStock } : d)),
    }));
    pushToast('Dish availability synced to QR menu & store.', 'info');
  }, [pushToast]);

  const saveDish = useCallback((dish: Omit<Dish, 'id'> & { id?: string }) => {
    setState((s) => {
      if (dish.id) {
        return { ...s, dishes: s.dishes.map((d) => (d.id === dish.id ? { ...dish, id: dish.id } : d)) };
      }
      return { ...s, dishes: [...s.dishes, { ...dish, id: uid('dish') }] };
    });
    pushToast(dish.id ? 'Dish updated.' : 'New dish added to menu.', 'success');
  }, [pushToast]);

  const deleteDish = useCallback((dishId: string) => {
    setState((s) => ({ ...s, dishes: s.dishes.filter((d) => d.id !== dishId) }));
    pushToast('Dish deleted from menu.', 'info');
  }, [pushToast]);

  const saveCategory = useCallback((cat: Omit<Category, 'id'> & { id?: string }) => {
    setState((s) => {
      if (cat.id) {
        return { ...s, categories: s.categories.map((c) => (c.id === cat.id ? { ...cat, id: cat.id } : c)) };
      }
      return { ...s, categories: [...s.categories, { ...cat, id: uid('cat') }] };
    });
    pushToast(cat.id ? 'Category updated.' : 'Category created.', 'success');
  }, [pushToast]);

  const deleteCategory = useCallback((catId: string) => {
    setState((s) => ({ ...s, categories: s.categories.filter((c) => c.id !== catId) }));
    pushToast('Category removed.', 'info');
  }, [pushToast]);

  // Inventory
  const adjustIngredientStock = useCallback((params: {
    ingredientId: string;
    type: 'stock_in' | 'wastage' | 'adjustment';
    qty: number;
    note: string;
  }) => {
    const now = Date.now();
    setState((s) => {
      const ing = s.ingredients.find((i) => i.id === params.ingredientId);
      if (!ing) return s;
      const delta = params.type === 'wastage' ? -Math.abs(params.qty) : params.type === 'stock_in' ? Math.abs(params.qty) : params.qty;
      const nextStock = Math.max(0, Math.round((ing.stock + delta) * 1000) / 1000);
      const staffName = s.staff.find((st) => st.id === s.currentStaffId)?.name || 'Staff';

      const nextIngredients = s.ingredients.map((i) => (i.id === ing.id ? { ...i, stock: nextStock } : i));
      const nextLogs = [
        {
          id: uid('sl'),
          ingredientId: ing.id,
          ingredientName: ing.name,
          type: params.type,
          qtyDelta: Math.round((nextStock - ing.stock) * 1000) / 1000,
          balanceAfter: nextStock,
          note: params.note || (params.type === 'stock_in' ? 'Manual restock' : 'Wastage recorded'),
          createdAt: now,
          staffName,
        },
        ...s.stockLogs,
      ].slice(0, 80);

      const nextDishes =
        s.settings.autoSoldOutOnZeroStock && nextStock === 0
          ? s.dishes.map((d) =>
              d.recipe.some((r) => r.ingredientId === ing.id) ? { ...d, inStock: false } : d
            )
          : s.dishes;

      return { ...s, ingredients: nextIngredients, stockLogs: nextLogs, dishes: nextDishes };
    });
    pushToast('Inventory stock updated.', 'success');
  }, [pushToast]);

  const saveIngredient = useCallback((ing: Omit<Ingredient, 'id'> & { id?: string }) => {
    setState((s) => {
      if (ing.id) {
        return { ...s, ingredients: s.ingredients.map((i) => (i.id === ing.id ? { ...ing, id: ing.id } : i)) };
      }
      return { ...s, ingredients: [...s.ingredients, { ...ing, id: uid('ing') }] };
    });
    pushToast(ing.id ? 'Ingredient updated.' : 'Ingredient added.', 'success');
  }, [pushToast]);

  // Settings & CRM
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
    pushToast('Settings saved.', 'success');
  }, [pushToast]);

  const updateCustomerNote = useCallback((customerId: string, note: string) => {
    setState((s) => ({
      ...s,
      customers: s.customers.map((c) => (c.id === customerId ? { ...c, note } : c)),
    }));
    pushToast('Guest note saved.', 'success');
  }, [pushToast]);

  const currentStaff = state.staff.find((st) => st.id === state.currentStaffId) ?? null;
  const pendingSyncCount = state.orders.filter((o) => o.pendingSync).length;
  const unresolvedRequestsCount = state.serviceRequests.filter((sr) => !sr.resolved).length;
  const lowStockCount = state.ingredients.filter((i) => i.stock <= i.lowStockThreshold).length;

  return React.createElement(
    StoreContext.Provider,
    {
      value: {
        state,
        toasts,
        dismissToast,
        pushToast,
        setActiveView,
        setActivePanelTab,
        setGuestTarget,
        toggleOfflineMode,
        toggleSound,
        toggleKdsDark,
        toggleCounterDark,
        resetDemoData,
        unlockWithPin,
        lockPanel,
        switchStaffDirect,
        saveStaff,
        deleteStaff,
        placeOrder,
        updateOrderStatus,
        moveOrderTable,
        reprintKot,
        assignRider,
        createServiceRequest,
        resolveServiceRequest,
        updateTableStatus,
        updateRoomStatus,
        addRoomExtra,
        removeRoomExtra,
        addOrUpdateBooking,
        updateBookingStatus,
        deleteBooking,
        settleTargetBill,
        clearTableOrRoom,
        toggleDishStock,
        saveDish,
        deleteDish,
        saveCategory,
        deleteCategory,
        adjustIngredientStock,
        saveIngredient,
        updateSettings,
        updateCustomerNote,
        currentStaff,
        pendingSyncCount,
        unresolvedRequestsCount,
        lowStockCount,
      },
    },
    children
  );
};

export function useAppStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useAppStore must be used within AppStoreProvider');
  return ctx;
}
