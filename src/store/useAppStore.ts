import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInAnonymously,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  runTransaction,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  increment,
  enableNetwork,
  disableNetwork,
} from 'firebase/firestore';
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
import {
  db,
  auth,
  isFirebaseEnabled,
  firebaseInitError,
  firebaseProjectId,
  RESTAURANT_ID,
  logFirestoreError,
  isPermissionDeniedError,
} from '../lib/firebase';

const STORAGE_KEY = 'deccan_courtyard_hms_v1';
const UI_PREFS_KEY = 'deccan_courtyard_ui_prefs_v1';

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

export interface FirestoreSyncState {
  enabled: boolean;
  connected: boolean;
  syncing: boolean;
  seeding: boolean;
  permissionDenied: boolean;
  demoMode: boolean;
  error: string | null;
  projectId: string;
  restaurantId: string;
  menuItemsCount: number;
  hasFirestoreMenuItems: boolean;
}

export interface AuthState {
  loading: boolean;
  uid: string | null;
  email: string | null;
  isAnonymous: boolean;
  isStaffSignedIn: boolean;
  checkingStaff: boolean;
  isStaffVerified: boolean;
  staffAccessDenied: boolean;
  authError: string | null;
}

interface StoreContextValue {
  state: AppState;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;

  // Firebase status, auth & seeding
  firestore: FirestoreSyncState;
  authState: AuthState;
  signInStaff: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOutStaff: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  retryStaffCheck: () => void;
  seedDemoDataToFirestore: () => Promise<boolean>;
  retryFirestoreConnection: () => void;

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
  createServiceRequest: (
    type: ServiceRequest['type'],
    targetType: 'table' | 'room',
    targetId: string,
    targetLabel: string
  ) => void;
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

/** Recursively removes `undefined` fields so Firestore never rejects writes. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function normalizeDishFromFirestore(id: string, raw: Record<string, unknown>): Dish {
  const isAvail =
    typeof raw.isAvailable === 'boolean'
      ? raw.isAvailable
      : typeof raw.inStock === 'boolean'
        ? raw.inStock
        : true;
  return {
    ...(raw as unknown as Dish),
    id,
    inStock: isAvail,
    isAvailable: isAvail,
    autoSoldOut: typeof raw.autoSoldOut === 'boolean' ? raw.autoSoldOut : true,
    addons: Array.isArray(raw.addons) ? (raw.addons as Dish['addons']) : [],
    recipe: Array.isArray(raw.recipe) ? (raw.recipe as Dish['recipe']) : [],
  };
}

function restDocPath(...segments: string[]): string {
  return `restaurants/${RESTAURANT_ID}${segments.length ? `/${segments.join('/')}` : ''}`;
}

function formatAuthError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network unavailable. You can continue in Demo Mode while offline.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Authentication.';
    case 'auth/user-disabled':
      return 'This staff account has been disabled.';
    default:
      return error instanceof Error ? error.message : 'Unable to sign in.';
  }
}

function loadInitialLocalState(): AppState {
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

function loadUiPrefs(): Partial<AppState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(UI_PREFS_KEY);
    return raw ? (JSON.parse(raw) as Partial<AppState>) : {};
  } catch {
    return {};
  }
}

function createEmptyFirestoreState(): AppState {
  const seed = createSeedState();
  const prefs = loadUiPrefs();
  return {
    ...seed,
    categories: [],
    dishes: [],
    ingredients: [],
    stockLogs: [],
    tables: [],
    rooms: [],
    bookings: [],
    staff: [],
    orders: [],
    bills: [],
    serviceRequests: [],
    customers: [],
    invoiceSeq: 1,
    tokenSeq: 101,
    activeView: prefs.activeView ?? seed.activeView,
    activePanelTab: prefs.activePanelTab ?? seed.activePanelTab,
    guestTarget: prefs.guestTarget ?? seed.guestTarget,
    offlineMode: false,
    soundEnabled: prefs.soundEnabled ?? seed.soundEnabled,
    kdsDark: prefs.kdsDark ?? seed.kdsDark,
    counterDark: prefs.counterDark ?? seed.counterDark,
    currentStaffId: prefs.currentStaffId ?? null,
    pinLocked: false,
  };
}

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() =>
    isFirebaseEnabled ? createEmptyFirestoreState() : loadInitialLocalState()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [retryKey, setRetryKey] = useState(0);
  const [staffCheckKey, setStaffCheckKey] = useState(0);
  const [demoMode, setDemoMode] = useState(!isFirebaseEnabled);
  const firestoreBlockedRef = useRef(false);
  const demoModeRef = useRef(demoMode);
  demoModeRef.current = demoMode;
  const authUserRef = useRef<User | null>(null);
  const isStaffVerifiedRef = useRef(false);
  const anonAttemptedRef = useRef(false);

  const [firestoreMeta, setFirestoreMeta] = useState<{
    connected: boolean;
    syncing: boolean;
    seeding: boolean;
    permissionDenied: boolean;
    error: string | null;
    hasFirestoreMenuItems: boolean;
  }>({
    connected: isFirebaseEnabled,
    syncing: isFirebaseEnabled,
    seeding: false,
    permissionDenied: false,
    error: firebaseInitError,
    hasFirestoreMenuItems: false,
  });

  const [authState, setAuthState] = useState<AuthState>(() => ({
    loading: isFirebaseEnabled,
    uid: null,
    email: null,
    isAnonymous: false,
    isStaffSignedIn: false,
    checkingStaff: false,
    isStaffVerified: false,
    staffAccessDenied: false,
    authError: null,
  }));
  isStaffVerifiedRef.current = authState.isStaffVerified;

  const canUseRemote = useCallback(
    () => isFirebaseEnabled && Boolean(db) && !firestoreBlockedRef.current && !demoModeRef.current,
    []
  );

  const soundRef = useRef(state.soundEnabled);
  soundRef.current = state.soundEnabled;

  const stateRef = useRef(state);
  stateRef.current = state;

  // Persist local demo state when Firebase is disabled, in Demo Mode, or fell back on permission-denied
  useEffect(() => {
    try {
      if (!isFirebaseEnabled || demoMode || firestoreMeta.permissionDenied) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } else {
        window.localStorage.setItem(
          UI_PREFS_KEY,
          JSON.stringify({
            activeView: state.activeView,
            activePanelTab: state.activePanelTab,
            guestTarget: state.guestTarget,
            soundEnabled: state.soundEnabled,
            kdsDark: state.kdsDark,
            counterDark: state.counterDark,
            currentStaffId: state.currentStaffId,
          })
        );
      }
    } catch {
      // Storage quota fallback silently ignored
    }
  }, [state, demoMode, firestoreMeta.permissionDenied]);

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

  // Track browser online/offline state for Firestore sync banner clarity
  useEffect(() => {
    if (!isFirebaseEnabled) return;
    const onOnline = () => {
      setFirestoreMeta((m) => ({ ...m, connected: true }));
      setState((s) => ({ ...s, offlineMode: false }));
    };
    const onOffline = () => {
      setFirestoreMeta((m) => ({ ...m, connected: false }));
      setState((s) => ({ ...s, offlineMode: true }));
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Observe Firebase Auth state (staff email/password vs anonymous guest)
  useEffect(() => {
    if (!isFirebaseEnabled || !auth) {
      setAuthState({
        loading: false,
        uid: null,
        email: null,
        isAnonymous: false,
        isStaffSignedIn: false,
        checkingStaff: false,
        isStaffVerified: false,
        staffAccessDenied: false,
        authError: null,
      });
      return;
    }

    const unsub = onAuthStateChanged(auth, (user) => {
      authUserRef.current = user;
      if (!user) {
        anonAttemptedRef.current = false;
        isStaffVerifiedRef.current = false;
        setAuthState({
          loading: false,
          uid: null,
          email: null,
          isAnonymous: false,
          isStaffSignedIn: false,
          checkingStaff: false,
          isStaffVerified: false,
          staffAccessDenied: false,
          authError: null,
        });
        // Clear back-of-house operational records from memory on sign-out
        if (!demoModeRef.current && !firestoreBlockedRef.current) {
          setState((s) => ({
            ...s,
            rooms: [],
            bookings: [],
            orders: [],
            serviceRequests: [],
            ingredients: [],
            stockLogs: [],
            staff: [],
            customers: [],
            bills: [],
            currentStaffId: null,
          }));
        }
        return;
      }

      if (user.isAnonymous) {
        isStaffVerifiedRef.current = false;
        setAuthState({
          loading: false,
          uid: user.uid,
          email: null,
          isAnonymous: true,
          isStaffSignedIn: false,
          checkingStaff: false,
          isStaffVerified: false,
          staffAccessDenied: false,
          authError: null,
        });
        return;
      }

      // Signed in with email/password — verify matching doc in restaurants/{restId}/staff/{uid}
      setAuthState({
        loading: false,
        uid: user.uid,
        email: user.email,
        isAnonymous: false,
        isStaffSignedIn: true,
        checkingStaff: true,
        isStaffVerified: false,
        staffAccessDenied: false,
        authError: null,
      });
    });

    return () => unsub();
  }, []);

  // Silently sign in guests anonymously on Guest QR Menu and Online Store
  useEffect(() => {
    if (!isFirebaseEnabled || !auth || demoMode || authState.loading) return;
    const isGuestView = state.activeView === 'guest' || state.activeView === 'store';
    if (!isGuestView) return;
    if (authUserRef.current || authState.uid || anonAttemptedRef.current) return;

    anonAttemptedRef.current = true;
    signInAnonymously(auth).catch((err) => {
      anonAttemptedRef.current = false;
      console.warn('[Firebase Auth] Anonymous guest sign-in skipped:', err);
    });
  }, [state.activeView, demoMode, authState.loading, authState.uid]);

  // Helper to ensure guest orders/requests carry a real Firebase Auth UID
  const ensureGuestUid = useCallback(async (): Promise<string | undefined> => {
    if (auth?.currentUser?.uid) return auth.currentUser.uid;
    if (!isFirebaseEnabled || !auth || demoModeRef.current) return undefined;
    try {
      const cred = await signInAnonymously(auth);
      return cred.user.uid;
    } catch (err) {
      console.warn('[Firebase Auth] Could not obtain guest UID:', err);
      return undefined;
    }
  }, []);

  // Helper: fall back to local demo state cleanly when public catalog access is denied
  const tripLocalFallback = useCallback(
    (path: string, err: unknown) => {
      if (firestoreBlockedRef.current) return;
      firestoreBlockedRef.current = true;
      const msg =
        `Firestore denied access to restaurants/${RESTAURANT_ID} (${path}). ` +
        `Update your Firestore Security Rules in Firebase Console to publish the production rules in Settings.`;
      console.warn(`[Firestore Fallback] ${msg}`, err);

      const local = loadInitialLocalState();
      setState((prev) => ({
        ...local,
        activeView: prev.activeView,
        activePanelTab: prev.activePanelTab,
        guestTarget: prev.guestTarget,
        soundEnabled: prev.soundEnabled,
        kdsDark: prev.kdsDark,
        counterDark: prev.counterDark,
      }));

      setFirestoreMeta((m) => ({
        ...m,
        syncing: false,
        connected: false,
        permissionDenied: true,
        hasFirestoreMenuItems: false,
        error: msg,
      }));

      pushToast(
        'Firestore permissions denied — switched to local demo mode. See Settings for rules.',
        'warning'
      );
    },
    [pushToast]
  );

  // Effect A: Public read listeners (restaurants/{restId}, categories, menuItems, tables)
  useEffect(() => {
    if (!isFirebaseEnabled || !db || demoMode || firestoreBlockedRef.current) return;
    const firestoreDb = db;
    const restRef = doc(firestoreDb, 'restaurants', RESTAURANT_ID);
    const unsubs: (() => void)[] = [];
    let initialLoadedCount = 0;
    let tripped = false;
    const totalPublicListeners = 4;

    const markLoaded = () => {
      if (tripped) return;
      initialLoadedCount += 1;
      if (initialLoadedCount >= totalPublicListeners) {
        setFirestoreMeta((m) => ({
          ...m,
          syncing: false,
          connected: true,
          permissionDenied: false,
          error: null,
        }));
      }
    };

    const handlePublicErr = (path: string) => (err: Error) => {
      if (tripped) return;
      if (isPermissionDeniedError(err)) {
        tripped = true;
        unsubs.forEach((u) => {
          try {
            u();
          } catch {
            // ignore
          }
        });
        tripLocalFallback(path, err);
        return;
      }
      const msg = logFirestoreError(err, 'list', path);
      setFirestoreMeta((m) => ({ ...m, syncing: false, error: msg }));
    };

    unsubs.push(
      onSnapshot(
        restRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Record<string, unknown>;
            const invoiceObj = data.invoice as { nextSeq?: number } | undefined;
            setState((s) => ({
              ...s,
              settings: data.settings ? { ...s.settings, ...(data.settings as Partial<AppSettings>) } : s.settings,
              invoiceSeq: typeof invoiceObj?.nextSeq === 'number' ? invoiceObj.nextSeq : s.invoiceSeq,
              tokenSeq: typeof data.tokenSeq === 'number' ? data.tokenSeq : s.tokenSeq,
            }));
          }
          markLoaded();
        },
        handlePublicErr(restDocPath())
      )
    );

    const publicSubCol = <T,>(
      colName: string,
      apply: (items: T[]) => void,
      transform?: (id: string, data: Record<string, unknown>) => T
    ) => {
      const colRef = collection(firestoreDb, 'restaurants', RESTAURANT_ID, colName);
      unsubs.push(
        onSnapshot(
          colRef,
          (snap) => {
            const items = snap.docs.map((d) => {
              const raw = d.data() as Record<string, unknown>;
              return transform ? transform(d.id, raw) : ({ ...raw, id: d.id } as unknown as T);
            });
            apply(items);
            markLoaded();
          },
          handlePublicErr(restDocPath(colName))
        )
      );
    };

    publicSubCol<Category>('categories', (categories) =>
      setState((s) => ({ ...s, categories: [...categories].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)) }))
    );

    publicSubCol<Dish>(
      'menuItems',
      (dishes) => {
        setState((s) => ({ ...s, dishes }));
        setFirestoreMeta((m) => ({ ...m, hasFirestoreMenuItems: dishes.length > 0 }));
      },
      normalizeDishFromFirestore
    );

    publicSubCol<AppState['tables'][number]>('tables', (tables) =>
      setState((s) => ({ ...s, tables: [...tables].sort((a, b) => a.label.localeCompare(b.label)) }))
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [retryKey, demoMode, tripLocalFallback]);

  // Effect B: Guest orders listener — strictly scoped to resource.data.guestUid == auth.uid
  useEffect(() => {
    if (!isFirebaseEnabled || !db || demoMode || firestoreBlockedRef.current) return;
    if (!authState.isAnonymous || !authState.uid) return;

    const colRef = collection(db, 'restaurants', RESTAURANT_ID, 'orders');
    const q = query(colRef, where('guestUid', '==', authState.uid), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const orders = snap.docs
          .map((d) => ({ ...(d.data() as Order), id: d.id }))
          .sort((a, b) => b.createdAt - a.createdAt);
        setState((s) => ({ ...s, orders }));
      },
      (err) => {
        if (isPermissionDeniedError(err)) {
          console.warn('[Firestore Guest Orders] Permission denied for guest order query:', err.message);
          return;
        }
        logFirestoreError(err, 'list', restDocPath('orders'));
      }
    );

    return () => unsub();
  }, [retryKey, demoMode, authState.isAnonymous, authState.uid]);

  // Effect C: Verify signed-in staff user matches restaurants/{restId}/staff/{uid}
  useEffect(() => {
    if (!isFirebaseEnabled || !db || demoMode || firestoreBlockedRef.current) return;
    if (!authState.isStaffSignedIn || !authState.uid) return;

    const staffDocRef = doc(db, 'restaurants', RESTAURANT_ID, 'staff', authState.uid);
    setAuthState((prev) => ({ ...prev, checkingStaff: true, staffAccessDenied: false }));

    const unsub = onSnapshot(
      staffDocRef,
      (snap) => {
        const data = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
        const active = data ? data.active !== false : false;
        if (snap.exists() && active) {
          isStaffVerifiedRef.current = true;
          setAuthState((prev) => ({
            ...prev,
            checkingStaff: false,
            isStaffVerified: true,
            staffAccessDenied: false,
          }));
          setState((s) => ({ ...s, currentStaffId: snap.id }));
        } else {
          isStaffVerifiedRef.current = false;
          setAuthState((prev) => ({
            ...prev,
            checkingStaff: false,
            isStaffVerified: false,
            staffAccessDenied: true,
          }));
        }
      },
      (err) => {
        isStaffVerifiedRef.current = false;
        setAuthState((prev) => ({
          ...prev,
          checkingStaff: false,
          isStaffVerified: false,
          staffAccessDenied: true,
        }));
        if (!isPermissionDeniedError(err)) {
          logFirestoreError(err, 'get', restDocPath('staff', authState.uid!));
        }
      }
    );

    return () => unsub();
  }, [retryKey, staffCheckKey, demoMode, authState.isStaffSignedIn, authState.uid]);

  // Effect D: Staff-only operational listeners
  useEffect(() => {
    if (!isFirebaseEnabled || !db || demoMode || firestoreBlockedRef.current) return;
    if (!authState.isStaffVerified) return;

    const firestoreDb = db;
    const unsubs: (() => void)[] = [];

    const handleStaffErr = (path: string) => (err: Error) => {
      if (isPermissionDeniedError(err)) {
        console.warn(`[Firestore Staff] Access denied on ${path}:`, err.message);
        isStaffVerifiedRef.current = false;
        setAuthState((prev) => ({ ...prev, isStaffVerified: false, staffAccessDenied: true }));
        return;
      }
      logFirestoreError(err, 'list', path);
    };

    const staffSubCol = <T,>(
      colName: string,
      apply: (items: T[]) => void,
      options?: { orderField?: string; max?: number }
    ) => {
      const colRef = collection(firestoreDb, 'restaurants', RESTAURANT_ID, colName);
      const q =
        options?.orderField && options?.max
          ? query(colRef, orderBy(options.orderField, 'desc'), limit(options.max))
          : options?.max
            ? query(colRef, limit(options.max))
            : colRef;

      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const items = snap.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }) as unknown as T);
            apply(items);
          },
          handleStaffErr(restDocPath(colName))
        )
      );
    };

    staffSubCol<AppState['rooms'][number]>('rooms', (rooms) =>
      setState((s) => ({ ...s, rooms: [...rooms].sort((a, b) => a.number.localeCompare(b.number)) }))
    );

    staffSubCol<RoomBooking>('bookings', (bookings) => setState((s) => ({ ...s, bookings })));

    staffSubCol<Order>(
      'orders',
      (orders) => setState((s) => ({ ...s, orders })),
      { orderField: 'createdAt', max: 200 }
    );

    staffSubCol<ServiceRequest>(
      'serviceRequests',
      (serviceRequests) => setState((s) => ({ ...s, serviceRequests })),
      { orderField: 'createdAt', max: 100 }
    );

    staffSubCol<Ingredient>('ingredients', (ingredients) =>
      setState((s) => ({ ...s, ingredients: [...ingredients].sort((a, b) => a.name.localeCompare(b.name)) }))
    );

    staffSubCol<AppState['stockLogs'][number]>(
      'stockLogs',
      (stockLogs) => setState((s) => ({ ...s, stockLogs })),
      { orderField: 'createdAt', max: 100 }
    );

    staffSubCol<StaffMember>('staff', (staff) =>
      setState((s) => {
        const hasCurrent = staff.some((st) => st.id === s.currentStaffId);
        const selfMatch = authState.uid ? staff.find((st) => st.id === authState.uid) : undefined;
        return {
          ...s,
          staff,
          currentStaffId: selfMatch?.id ?? (hasCurrent ? s.currentStaffId : (staff[0]?.id ?? null)),
        };
      })
    );

    staffSubCol<AppState['customers'][number]>('customers', (customers) =>
      setState((s) => ({ ...s, customers: [...customers].sort((a, b) => b.lastVisit - a.lastVisit) }))
    );

    staffSubCol<Bill>(
      'bills',
      (bills) => setState((s) => ({ ...s, bills })),
      { orderField: 'createdAt', max: 200 }
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [retryKey, demoMode, authState.isStaffVerified, authState.uid]);

  // Auth Actions
  const signInStaff = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!isFirebaseEnabled || !auth) {
        return { ok: false, error: 'Firebase Authentication is not configured.' };
      }
      setAuthState((prev) => ({ ...prev, authError: null }));
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        setDemoMode(false);
        demoModeRef.current = false;
        firestoreBlockedRef.current = false;
        setRetryKey((k) => k + 1);
        pushToast('Signed in successfully.', 'success');
        return { ok: true };
      } catch (err) {
        const message = formatAuthError(err);
        setAuthState((prev) => ({ ...prev, authError: message }));
        return { ok: false, error: message };
      }
    },
    [pushToast]
  );

  const signOutStaff = useCallback(async () => {
    if (!auth) return;
    try {
      await firebaseSignOut(auth);
      pushToast('Signed out.', 'info');
    } catch (err) {
      pushToast(formatAuthError(err), 'error');
    }
  }, [pushToast]);

  const enterDemoMode = useCallback(() => {
    setDemoMode(true);
    demoModeRef.current = true;
    const local = loadInitialLocalState();
    setState((prev) => ({
      ...local,
      activeView: prev.activeView,
      activePanelTab: prev.activePanelTab,
      guestTarget: prev.guestTarget,
      soundEnabled: prev.soundEnabled,
      kdsDark: prev.kdsDark,
      counterDark: prev.counterDark,
    }));
    pushToast('Continuing in local Demo Mode.', 'info');
  }, [pushToast]);

  const exitDemoMode = useCallback(() => {
    if (!isFirebaseEnabled || !db) {
      pushToast('Firebase is not configured. Staying in Demo Mode.', 'warning');
      return;
    }
    firestoreBlockedRef.current = false;
    setDemoMode(false);
    demoModeRef.current = false;
    setState(createEmptyFirestoreState());
    setFirestoreMeta((m) => ({
      ...m,
      syncing: true,
      connected: true,
      permissionDenied: false,
      error: null,
      hasFirestoreMenuItems: false,
    }));
    setRetryKey((k) => k + 1);
    pushToast('Reconnecting to live Firestore…', 'info');
  }, [pushToast]);

  const retryStaffCheck = useCallback(() => {
    setStaffCheckKey((k) => k + 1);
    pushToast('Rechecking staff access…', 'info');
  }, [pushToast]);

  const retryFirestoreConnection = useCallback(() => {
    if (!isFirebaseEnabled || !db) {
      pushToast('Firebase is not configured. Running in local demo mode.', 'info');
      return;
    }
    firestoreBlockedRef.current = false;
    setDemoMode(false);
    demoModeRef.current = false;
    setState(createEmptyFirestoreState());
    setFirestoreMeta((m) => ({
      ...m,
      syncing: true,
      connected: true,
      permissionDenied: false,
      error: null,
      hasFirestoreMenuItems: false,
    }));
    setRetryKey((k) => k + 1);
    setStaffCheckKey((k) => k + 1);
    pushToast('Retrying Firestore connection…', 'info');
  }, [pushToast]);

  // One-click Demo Data Seeder to Firestore
  const seedDemoDataToFirestore = useCallback(async (): Promise<boolean> => {
    if (!isFirebaseEnabled || !db) {
      pushToast('Firebase is not configured. Running in local demo mode.', 'warning');
      return false;
    }

    setFirestoreMeta((m) => ({ ...m, seeding: true, error: null }));
    try {
      // Guard: refuse to overwrite if menuItems is already non-empty
      const menuCheck = await getDocs(
        query(collection(db, 'restaurants', RESTAURANT_ID, 'menuItems'), limit(1))
      );
      if (!menuCheck.empty) {
        setFirestoreMeta((m) => ({ ...m, seeding: false, hasFirestoreMenuItems: true }));
        pushToast('Firestore already contains menuItems. Seeding skipped.', 'info');
        return false;
      }

      const seed = createSeedState();
      const batch = writeBatch(db);
      const restRef = doc(db, 'restaurants', RESTAURANT_ID);

      batch.set(
        restRef,
        stripUndefined({
          active: true,
          settings: seed.settings,
          invoice: { nextSeq: seed.invoiceSeq },
          tokenSeq: seed.tokenSeq,
          seededAt: Date.now(),
        }),
        { merge: true }
      );

      const writeCol = <T extends { id: string }>(colName: string, docs: T[], mapFn?: (d: T) => Record<string, unknown>) => {
        for (const item of docs) {
          const ref = doc(db!, 'restaurants', RESTAURANT_ID, colName, item.id);
          const payload = mapFn ? mapFn(item) : (item as unknown as Record<string, unknown>);
          batch.set(ref, stripUndefined(payload));
        }
      };

      writeCol('categories', seed.categories);
      writeCol('menuItems', seed.dishes, (d) => ({
        ...d,
        isAvailable: d.inStock,
        autoSoldOut: d.autoSoldOut ?? true,
      }));
      writeCol('tables', seed.tables);
      writeCol('rooms', seed.rooms);
      writeCol('bookings', seed.bookings);
      writeCol('orders', seed.orders);
      writeCol('serviceRequests', seed.serviceRequests);
      writeCol('ingredients', seed.ingredients);
      writeCol('stockLogs', seed.stockLogs);
      writeCol('staff', seed.staff);
      writeCol('customers', seed.customers);
      writeCol('bills', seed.bills);

      await batch.commit();
      setFirestoreMeta((m) => ({ ...m, seeding: false, hasFirestoreMenuItems: true }));
      pushToast(`Seeded demo restaurant into restaurants/${RESTAURANT_ID}.`, 'success');
      return true;
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        firestoreBlockedRef.current = true;
        const msg = `Permission denied for restaurants/${RESTAURANT_ID}. Update Firestore Security Rules in Firebase Console, then click Retry Connection.`;
        setFirestoreMeta((m) => ({
          ...m,
          seeding: false,
          connected: false,
          permissionDenied: true,
          error: msg,
        }));
        pushToast(msg, 'warning');
        return false;
      }
      const msg = logFirestoreError(err, 'write', restDocPath('seed'));
      setFirestoreMeta((m) => ({ ...m, seeding: false, error: msg }));
      pushToast(`Seed failed: ${msg}`, 'error');
      return false;
    }
  }, [pushToast]);

  // Navigation & UI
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
    const currentlyOffline = stateRef.current.offlineMode;
    const nextOffline = !currentlyOffline;

    if (canUseRemote() && db) {
      if (nextOffline) {
        disableNetwork(db).catch((err) => logFirestoreError(err, 'write', 'network:disable'));
        setFirestoreMeta((m) => ({ ...m, connected: false }));
        setState((s) => ({ ...s, offlineMode: true }));
        pushToast('Offline mode active. Writes queue locally in IndexedDB.', 'warning');
      } else {
        enableNetwork(db).catch((err) => logFirestoreError(err, 'write', 'network:enable'));
        setFirestoreMeta((m) => ({ ...m, connected: true }));
        setState((s) => ({
          ...s,
          offlineMode: false,
          orders: s.orders.map((o) => (o.pendingSync ? { ...o, pendingSync: false } : o)),
        }));
        pushToast('Back online. Firestore is auto-syncing queued changes.', 'success');
      }
      return;
    }

    setState((s) => {
      if (!nextOffline) {
        const pending = s.orders.filter((o) => o.pendingSync).length;
        if (pending > 0) {
          setTimeout(
            () => pushToast(`Synced ${pending} offline order${pending > 1 ? 's' : ''} successfully.`, 'success'),
            50
          );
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
    if (canUseRemote()) {
      pushToast('Reset Demo Data only applies to local mode. Clear collections in Firebase Console to re-seed.', 'info');
      return;
    }
    const fresh = createSeedState();
    setState(fresh);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    pushToast('Demo data restored to initial state.', 'success');
  }, [pushToast]);

  // Staff / PIN
  const unlockWithPin = useCallback(
    (pin: string): StaffMember | null => {
      const found = stateRef.current.staff.find((st) => st.active && st.pin === pin);
      if (found) {
        setState((s) => ({ ...s, currentStaffId: found.id, pinLocked: false }));
        pushToast(`Signed in as ${found.name} (${found.role}).`, 'success');
        return found;
      }
      return null;
    },
    [pushToast]
  );

  const lockPanel = useCallback(() => {
    setState((s) => ({ ...s, pinLocked: true }));
  }, []);

  const switchStaffDirect = useCallback(
    (staffId: string) => {
      const found = stateRef.current.staff.find((st) => st.id === staffId);
      if (!found) return;
      setState((s) => ({ ...s, currentStaffId: found.id, pinLocked: false }));
      pushToast(`Switched active staff to ${found.name} (${found.role}).`, 'info');
    },
    [pushToast]
  );

  const saveStaff = useCallback(
    (member: Omit<StaffMember, 'id'> & { id?: string }) => {
      const id = member.id || uid('st');
      const saved: StaffMember = { ...member, id };

      if (canUseRemote() && db) {
        setDoc(doc(db, 'restaurants', RESTAURANT_ID, 'staff', id), stripUndefined(saved), { merge: true }).catch(
          (err) => {
            logFirestoreError(err, 'write', restDocPath('staff', id));
            pushToast('Failed to save staff to Firestore.', 'error');
          }
        );
      } else {
        setState((s) => ({
          ...s,
          staff: member.id ? s.staff.map((st) => (st.id === id ? saved : st)) : [...s.staff, saved],
        }));
      }
      pushToast(member.id ? 'Staff member updated.' : 'Staff member added.', 'success');
    },
    [pushToast]
  );

  const deleteStaff = useCallback(
    (staffId: string) => {
      if (canUseRemote() && db) {
        deleteDoc(doc(db, 'restaurants', RESTAURANT_ID, 'staff', staffId)).catch((err) => {
          logFirestoreError(err, 'delete', restDocPath('staff', staffId));
          pushToast('Failed to delete staff member.', 'error');
        });
      } else {
        setState((s) => ({
          ...s,
          staff: s.staff.filter((st) => st.id !== staffId),
          currentStaffId: s.currentStaffId === staffId ? (s.staff[0]?.id ?? null) : s.currentStaffId,
        }));
      }
      pushToast('Staff member removed.', 'info');
    },
    [pushToast]
  );

  // Orders & atomic Firestore Transaction (invoice.nextSeq + recipe deduction + autoSoldOut)
  const placeOrder = useCallback(
    (input: PlaceOrderInput): Order => {
      const now = Date.now();
      const s = stateRef.current;

      const subtotal = input.cartItems.reduce((sum, item) => sum + item.unitTotal * item.qty, 0);
      const discount = Math.min(subtotal, Math.max(0, input.discount ?? 0));
      const deliveryFee = input.deliveryFee ?? 0;
      const taxable = Math.max(0, subtotal - discount);
      const gstAmount = Math.round(((taxable * s.settings.gstRate) / 100) * 100) / 100;
      const grandTotal = Math.round((taxable + gstAmount + deliveryFee) * 100) / 100;

      const orderId = uid('ord');
      const tokenNumber = s.tokenSeq;
      const orderNumber = `ORD-${300 + tokenNumber}`;
      const staffName = s.staff.find((st) => st.id === s.currentStaffId)?.name || 'Kitchen Auto';

      const currentUid = auth?.currentUser?.uid || undefined;

      const newOrder: Order = {
        id: orderId,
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
        inventoryDeducted: isStaffVerifiedRef.current || !canUseRemote(),
        guestUid: currentUid,
      };

      if (canUseRemote() && db) {
        const firestoreDb = db;
        const orderRef = doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'orders', orderId);

        // Guest flow: create only the guest-owned 'new' order doc (staff rules protect inventory & counters)
        if (!isStaffVerifiedRef.current) {
          void (async () => {
            try {
              const resolvedUid = currentUid || (await ensureGuestUid());
              if (!resolvedUid) {
                pushToast('Could not verify guest session. Please reconnect and retry.', 'warning');
                return;
              }
              const guestToken = 100 + (now % 900);
              const guestOrder: Order = {
                ...newOrder,
                guestUid: resolvedUid,
                tokenNumber: guestToken,
                orderNumber: `ORD-${300 + guestToken}`,
                status: 'new',
                inventoryDeducted: false,
                pendingSync: false,
              };
              await setDoc(orderRef, stripUndefined(guestOrder));
            } catch (err) {
              logFirestoreError(err, 'create', restDocPath('orders', orderId));
              pushToast('Could not submit order to kitchen. Please check connection.', 'warning');
            }
          })();

          if (soundRef.current) playOrderBuzzer();
          return newOrder;
        }

        const restRef = doc(firestoreDb, 'restaurants', RESTAURANT_ID);

        // Compute ingredient demand per ingredientId from dishes
        const dishIds = Array.from(new Set(newOrder.items.map((it) => it.dishId)));
        const demandByIng = new Map<string, { qty: number; reasons: string[] }>();
        for (const item of newOrder.items) {
          const dish = s.dishes.find((d) => d.id === item.dishId);
          if (!dish || !dish.recipe.length) continue;
          for (const r of dish.recipe) {
            const amt = r.qtyPerUnit * item.qty;
            const prev = demandByIng.get(r.ingredientId) || { qty: 0, reasons: [] };
            demandByIng.set(r.ingredientId, {
              qty: prev.qty + amt,
              reasons: [...prev.reasons, `${item.qty}× ${item.name}`],
            });
          }
        }
        const neededIngIds = Array.from(demandByIng.keys());

        // Atomic Firestore transaction (all reads before all writes)
        runTransaction(firestoreDb, async (tx) => {
          const restSnap = await tx.get(restRef);
          const restData = restSnap.exists() ? (restSnap.data() as Record<string, unknown>) : {};
          const invoiceObj = restData.invoice as { nextSeq?: number } | undefined;
          const nextInvoiceSeq = typeof invoiceObj?.nextSeq === 'number' ? invoiceObj.nextSeq : s.invoiceSeq;
          const txToken = typeof restData.tokenSeq === 'number' ? restData.tokenSeq : s.tokenSeq;

          // Read all linked menuItems and ingredients before performing writes
          const ingSnaps = await Promise.all(
            neededIngIds.map((ingId) =>
              tx.get(doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'ingredients', ingId))
            )
          );
          const dishSnaps = await Promise.all(
            dishIds.map((dId) =>
              tx.get(doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'menuItems', dId))
            )
          );

          // Also find any other dishes in state linked to depleted ingredients
          const extraLinkedDishIds = s.dishes
            .filter((d) => !dishIds.includes(d.id) && d.recipe.some((r) => demandByIng.has(r.ingredientId)))
            .map((d) => d.id);
          const extraDishSnaps = await Promise.all(
            extraLinkedDishIds.map((dId) =>
              tx.get(doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'menuItems', dId))
            )
          );

          const existingCustomer =
            input.customerPhone && input.customerPhone.replace(/\D/g, '').length >= 8
              ? s.customers.find((c) => c.phone === input.customerPhone!.trim())
              : undefined;

          // --- WRITES ---
          const txOrderNumber = `ORD-${300 + txToken}`;
          const finalOrder: Order = {
            ...newOrder,
            tokenNumber: txToken,
            orderNumber: txOrderNumber,
            pendingSync: false,
          };

          tx.set(orderRef, stripUndefined(finalOrder));
          tx.set(
            restRef,
            stripUndefined({
              invoice: { nextSeq: nextInvoiceSeq + 1 },
              tokenSeq: txToken + 1,
            }),
            { merge: true }
          );

          const depletedIngIds = new Set<string>();
          ingSnaps.forEach((snap, idx) => {
            if (!snap.exists()) return;
            const ingId = neededIngIds[idx];
            const ingData = snap.data() as Ingredient;
            const demand = demandByIng.get(ingId)!;
            const nextStock = Math.max(0, Math.round((Number(ingData.stock || 0) - demand.qty) * 1000) / 1000);
            if (nextStock <= 0) {
              depletedIngIds.add(ingId);
            }
            tx.update(snap.ref, { stock: nextStock });

            const logId = uid('sl');
            const logRef = doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'stockLogs', logId);
            tx.set(
              logRef,
              stripUndefined({
                id: logId,
                ingredientId: ingId,
                ingredientName: ingData.name || ingId,
                type: 'order_deduction',
                qtyDelta: -Math.round(demand.qty * 1000) / 1000,
                balanceAfter: nextStock,
                note: `${txOrderNumber} (${demand.reasons.join(', ')})`,
                createdAt: now,
                staffName,
              })
            );
          });

          // Auto mark linked menuItems unavailable when ingredient <= 0 and dish.autoSoldOut is true
          if (depletedIngIds.size > 0) {
            [...dishSnaps, ...extraDishSnaps].forEach((snap) => {
              if (!snap.exists()) return;
              const raw = snap.data() as Record<string, unknown>;
              const autoSoldOut = typeof raw.autoSoldOut === 'boolean' ? raw.autoSoldOut : true;
              const recipe = Array.isArray(raw.recipe) ? (raw.recipe as Dish['recipe']) : [];
              if (autoSoldOut && recipe.some((r) => depletedIngIds.has(r.ingredientId))) {
                tx.update(snap.ref, { isAvailable: false, inStock: false });
              }
            });
          }

          if (input.targetType === 'table') {
            tx.update(doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'tables', input.targetId), {
              status: 'new_order',
            });
          } else if (input.targetType === 'room') {
            tx.update(doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'rooms', input.targetId), {
              status: 'new_order',
            });
          }

          if (input.customerPhone && input.customerPhone.replace(/\D/g, '').length >= 8) {
            const cleanPhone = input.customerPhone.trim();
            const custId = existingCustomer?.id || `cust_${cleanPhone.replace(/\D/g, '')}`;
            const custRef = doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'customers', custId);
            if (existingCustomer) {
              tx.update(custRef, {
                name: input.customerName?.trim() || existingCustomer.name,
                visits: increment(1),
                totalSpend: increment(grandTotal),
                lastVisit: now,
              });
            } else {
              tx.set(
                custRef,
                stripUndefined({
                  id: custId,
                  name: input.customerName?.trim() || 'Guest',
                  phone: cleanPhone,
                  visits: 1,
                  totalSpend: grandTotal,
                  lastVisit: now,
                })
              );
            }
          }
        }).catch((err) => {
          logFirestoreError(err, 'transaction', restDocPath('orders', orderId));
          pushToast('Order saved locally; Firestore transaction will retry when online.', 'warning');
        });

        if (soundRef.current) playOrderBuzzer();
        return newOrder;
      }

      // Local demo mode fallback (no VITE_FIREBASE_API_KEY)
      setState((prev) => {
        const nextIngredients = prev.ingredients.map((ing) => ({ ...ing }));
        const newLogs = [...prev.stockLogs];
        const depletedIngredientIds = new Set<string>();

        for (const item of newOrder.items) {
          const dish = prev.dishes.find((d) => d.id === item.dishId);
          if (!dish || !dish.recipe.length) continue;
          for (const r of dish.recipe) {
            const ing = nextIngredients.find((i) => i.id === r.ingredientId);
            if (!ing) continue;
            const deduction = r.qtyPerUnit * item.qty;
            const next = Math.max(0, Math.round((ing.stock - deduction) * 1000) / 1000);
            ing.stock = next;
            if (next <= 0) depletedIngredientIds.add(ing.id);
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

        const nextDishes =
          prev.settings.autoSoldOutOnZeroStock && depletedIngredientIds.size > 0
            ? prev.dishes.map((d) =>
                (d.autoSoldOut ?? true) && d.recipe.some((r) => depletedIngredientIds.has(r.ingredientId))
                  ? { ...d, inStock: false, isAvailable: false }
                  : d
              )
            : prev.dishes;

        const nextTables =
          input.targetType === 'table'
            ? prev.tables.map((t) => (t.id === input.targetId ? { ...t, status: 'new_order' as FloorStatus } : t))
            : prev.tables;
        const nextRooms =
          input.targetType === 'room'
            ? prev.rooms.map((r) => (r.id === input.targetId ? { ...r, status: 'new_order' as FloorStatus } : r))
            : prev.rooms;

        const nextCustomers = [...prev.customers];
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
          ...prev,
          orders: [newOrder, ...prev.orders],
          ingredients: nextIngredients,
          stockLogs: newLogs.slice(0, 80),
          dishes: nextDishes,
          tables: nextTables,
          rooms: nextRooms,
          customers: nextCustomers,
          tokenSeq: prev.tokenSeq + 1,
          invoiceSeq: prev.invoiceSeq + 1,
        };
      });

      if (soundRef.current) playOrderBuzzer();
      return newOrder;
    },
    [pushToast]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      const now = Date.now();
      const s = stateRef.current;
      const targetOrder = s.orders.find((o) => o.id === orderId);
      if (!targetOrder) return;

      const nextOrders = s.orders.map((o) =>
        o.id === orderId
          ? { ...o, status, updatedAt: now, readyAt: status === 'ready' ? now : o.readyAt }
          : o
      );

      let derivedStatus: FloorStatus | null = null;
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
          const table = s.tables.find((t) => t.id === targetOrder.targetId);
          derivedStatus = table?.status === 'bill_requested' && siblings.length > 0 ? 'bill_requested' : derived;
        } else {
          const room = s.rooms.find((r) => r.id === targetOrder.targetId);
          derivedStatus =
            room?.status === 'bill_requested' && siblings.length > 0
              ? 'bill_requested'
              : siblings.length > 0
                ? derived
                : room?.currentGuestName
                  ? 'occupied'
                  : 'free';
        }
      }

      if (canUseRemote() && db) {
        const batch = writeBatch(db);
        const orderPatch: Record<string, unknown> = { status, updatedAt: now };
        if (status === 'ready') orderPatch.readyAt = now;
        batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'orders', orderId), orderPatch);

        if (derivedStatus && targetOrder.targetType === 'table') {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'tables', targetOrder.targetId), {
            status: derivedStatus,
          });
        } else if (derivedStatus && targetOrder.targetType === 'room') {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', targetOrder.targetId), {
            status: derivedStatus,
          });
        }
        batch.commit().catch((err) => logFirestoreError(err, 'update', restDocPath('orders', orderId)));
      } else {
        setState((prev) => ({
          ...prev,
          orders: nextOrders,
          tables:
            derivedStatus && targetOrder.targetType === 'table'
              ? prev.tables.map((t) => (t.id === targetOrder.targetId ? { ...t, status: derivedStatus! } : t))
              : prev.tables,
          rooms:
            derivedStatus && targetOrder.targetType === 'room'
              ? prev.rooms.map((r) => (r.id === targetOrder.targetId ? { ...r, status: derivedStatus! } : r))
              : prev.rooms,
        }));
      }

      if (status === 'ready' && soundRef.current) playReadyDing();
      pushToast(`Order moved to ${status.replace(/_/g, ' ')}.`, 'success');
    },
    [pushToast]
  );

  const moveOrderTable = useCallback(
    (orderId: string, newTableId: string) => {
      const s = stateRef.current;
      const order = s.orders.find((o) => o.id === orderId);
      const destTable = s.tables.find((t) => t.id === newTableId);
      if (!order || !destTable) return;
      const oldTableId = order.targetType === 'table' ? order.targetId : null;

      if (canUseRemote() && db) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'orders', orderId), {
          source: 'Table',
          targetType: 'table',
          targetId: destTable.id,
          targetLabel: `Table ${destTable.label}`,
          updatedAt: Date.now(),
        });
        batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'tables', destTable.id), {
          status: 'occupied',
        });
        if (oldTableId) {
          const remaining = s.orders.some(
            (o) =>
              o.id !== orderId &&
              o.targetType === 'table' &&
              o.targetId === oldTableId &&
              o.status !== 'paid' &&
              o.status !== 'cancelled'
          );
          if (!remaining) {
            batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'tables', oldTableId), { status: 'free' });
          }
        }
        batch.commit().catch((err) => logFirestoreError(err, 'update', restDocPath('orders', orderId)));
      } else {
        setState((prev) => {
          const nextOrders = prev.orders.map((o) =>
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
          const nextTables = prev.tables.map((t) => {
            if (t.id === destTable.id) return { ...t, status: 'occupied' as FloorStatus };
            if (oldTableId && t.id === oldTableId) {
              const remaining = nextOrders.some(
                (o) =>
                  o.targetType === 'table' &&
                  o.targetId === oldTableId &&
                  o.status !== 'paid' &&
                  o.status !== 'cancelled'
              );
              return remaining ? t : { ...t, status: 'free' as FloorStatus };
            }
            return t;
          });
          return { ...prev, orders: nextOrders, tables: nextTables };
        });
      }
      pushToast('Order moved to new table.', 'success');
    },
    [pushToast]
  );

  const reprintKot = useCallback(
    (orderId: string) => {
      if (canUseRemote() && db) {
        updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'orders', orderId), {
          kotReprintCount: increment(1),
        }).catch((err) => logFirestoreError(err, 'update', restDocPath('orders', orderId)));
      } else {
        setState((s) => ({
          ...s,
          orders: s.orders.map((o) =>
            o.id === orderId ? { ...o, kotReprintCount: o.kotReprintCount + 1 } : o
          ),
        }));
      }
      pushToast('KOT sent to kitchen printer.', 'info');
    },
    [pushToast]
  );

  const assignRider = useCallback(
    (orderId: string, riderId: string) => {
      if (canUseRemote() && db) {
        updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'orders', orderId), {
          assignedRiderId: riderId,
        }).catch((err) => logFirestoreError(err, 'update', restDocPath('orders', orderId)));
      } else {
        setState((s) => ({
          ...s,
          orders: s.orders.map((o) => (o.id === orderId ? { ...o, assignedRiderId: riderId } : o)),
        }));
      }
      pushToast('Rider assigned to delivery.', 'info');
    },
    [pushToast]
  );

  // Service requests
  const createServiceRequest = useCallback(
    (type: ServiceRequest['type'], targetType: 'table' | 'room', targetId: string, targetLabel: string) => {
      const currentUid = auth?.currentUser?.uid || undefined;
      const sr: ServiceRequest = {
        id: uid('sr'),
        type,
        targetType,
        targetId,
        targetLabel,
        createdAt: Date.now(),
        resolved: false,
        guestUid: currentUid,
      };

      if (canUseRemote() && db) {
        const firestoreDb = db;
        if (isStaffVerifiedRef.current) {
          const batch = writeBatch(firestoreDb);
          batch.set(doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'serviceRequests', sr.id), stripUndefined(sr));
          if (type === 'bill') {
            batch.update(
              doc(firestoreDb, 'restaurants', RESTAURANT_ID, targetType === 'table' ? 'tables' : 'rooms', targetId),
              { status: 'bill_requested' }
            );
          }
          batch.commit().catch((err) => logFirestoreError(err, 'create', restDocPath('serviceRequests', sr.id)));
        } else {
          // Guest flow: create only the unresolved serviceRequest doc (staff updates table/room status)
          void (async () => {
            try {
              const resolvedUid = currentUid || (await ensureGuestUid());
              if (!resolvedUid) {
                pushToast('Could not verify guest session. Please reconnect and retry.', 'warning');
                return;
              }
              await setDoc(
                doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'serviceRequests', sr.id),
                stripUndefined({ ...sr, guestUid: resolvedUid, resolved: false })
              );
            } catch (err) {
              logFirestoreError(err, 'create', restDocPath('serviceRequests', sr.id));
              pushToast('Could not send request. Please try again.', 'warning');
            }
          })();
        }
      } else {
        setState((s) => ({
          ...s,
          serviceRequests: [sr, ...s.serviceRequests],
          tables:
            type === 'bill' && targetType === 'table'
              ? s.tables.map((t) => (t.id === targetId ? { ...t, status: 'bill_requested' } : t))
              : s.tables,
          rooms:
            type === 'bill' && targetType === 'room'
              ? s.rooms.map((r) => (r.id === targetId ? { ...r, status: 'bill_requested' } : r))
              : s.rooms,
        }));
      }

      if (soundRef.current) playServiceChime();
      const labelMap = { water: 'Water', waiter: 'Waiter assistance', bill: 'Bill request' };
      pushToast(`${labelMap[type]} alert sent to staff for ${targetLabel}.`, 'success');
    },
    [pushToast, ensureGuestUid]
  );

  const resolveServiceRequest = useCallback(
    (id: string) => {
      if (canUseRemote() && db) {
        updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'serviceRequests', id), { resolved: true }).catch((err) =>
          logFirestoreError(err, 'update', restDocPath('serviceRequests', id))
        );
      } else {
        setState((s) => ({
          ...s,
          serviceRequests: s.serviceRequests.map((sr) => (sr.id === id ? { ...sr, resolved: true } : sr)),
        }));
      }
      pushToast('Request marked resolved.', 'success');
    },
    [pushToast]
  );

  // Floor & Rooms
  const updateTableStatus = useCallback(
    (tableId: string, status: FloorStatus, reservedName?: string, reservedTime?: string) => {
      if (canUseRemote() && db) {
        updateDoc(
          doc(db, 'restaurants', RESTAURANT_ID, 'tables', tableId),
          stripUndefined({
            status,
            reservedName: status === 'reserved' ? reservedName || '' : '',
            reservedTime: status === 'reserved' ? reservedTime || '' : '',
          })
        ).catch((err) => logFirestoreError(err, 'update', restDocPath('tables', tableId)));
      } else {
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
      }
    },
    []
  );

  const updateRoomStatus = useCallback((roomId: string, status: FloorStatus) => {
    if (canUseRemote() && db) {
      updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', roomId), { status }).catch((err) =>
        logFirestoreError(err, 'update', restDocPath('rooms', roomId))
      );
    } else {
      setState((s) => ({
        ...s,
        rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, status } : r)),
      }));
    }
  }, []);

  const addRoomExtra = useCallback(
    (roomId: string, label: string, amount: number) => {
      const extra: RoomExtra = { id: uid('ex'), label, amount, createdAt: Date.now() };
      const room = stateRef.current.rooms.find((r) => r.id === roomId);
      if (canUseRemote() && db && room) {
        updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', roomId), {
          extras: stripUndefined([...room.extras, extra]),
        }).catch((err) => logFirestoreError(err, 'update', restDocPath('rooms', roomId)));
      } else {
        setState((s) => ({
          ...s,
          rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, extras: [...r.extras, extra] } : r)),
        }));
      }
      pushToast(`Added "${label}" to room bill.`, 'success');
    },
    [pushToast]
  );

  const removeRoomExtra = useCallback((roomId: string, extraId: string) => {
    const room = stateRef.current.rooms.find((r) => r.id === roomId);
    if (canUseRemote() && db && room) {
      updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', roomId), {
        extras: stripUndefined(room.extras.filter((e) => e.id !== extraId)),
      }).catch((err) => logFirestoreError(err, 'update', restDocPath('rooms', roomId)));
    } else {
      setState((s) => ({
        ...s,
        rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, extras: r.extras.filter((e) => e.id !== extraId) } : r)),
      }));
    }
  }, []);

  const addOrUpdateBooking = useCallback(
    (booking: Omit<RoomBooking, 'id'> & { id?: string }) => {
      const saved: RoomBooking = booking.id ? { ...booking, id: booking.id } : { ...booking, id: uid('bk') };
      const room = stateRef.current.rooms.find((r) => r.id === saved.roomId);

      if (canUseRemote() && db) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'restaurants', RESTAURANT_ID, 'bookings', saved.id), stripUndefined(saved));
        if (room && (saved.status === 'checked_in' || (saved.status === 'confirmed' && room.status === 'free'))) {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', saved.roomId), {
            status: saved.status === 'checked_in' ? 'occupied' : 'reserved',
            currentGuestName: saved.guestName,
            currentGuestPhone: saved.guestPhone,
            checkIn: saved.checkIn,
            checkOut: saved.checkOut,
            channel: saved.channel,
          });
        }
        batch.commit().catch((err) => logFirestoreError(err, 'write', restDocPath('bookings', saved.id)));
      } else {
        setState((s) => {
          const nextBookings = booking.id
            ? s.bookings.map((b) => (b.id === booking.id ? saved : b))
            : [saved, ...s.bookings];
          const nextRooms = s.rooms.map((r) => {
            if (r.id !== saved.roomId) return r;
            if (saved.status === 'checked_in' || (saved.status === 'confirmed' && r.status === 'free')) {
              return {
                ...r,
                status: (saved.status === 'checked_in' ? 'occupied' : 'reserved') as FloorStatus,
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
      }
      pushToast(booking.id ? 'Booking updated.' : 'Booking added to calendar.', 'success');
    },
    [pushToast]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, status: RoomBooking['status']) => {
      const booking = stateRef.current.bookings.find((b) => b.id === bookingId);
      if (!booking) return;

      if (canUseRemote() && db) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'bookings', bookingId), { status });
        if (status === 'checked_in') {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', booking.roomId), {
            status: 'occupied',
            currentGuestName: booking.guestName,
            currentGuestPhone: booking.guestPhone,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            channel: booking.channel,
          });
        } else if (status === 'checked_out' || status === 'cancelled') {
          const patch: Record<string, unknown> = {
            status: 'free',
            currentGuestName: null,
            currentGuestPhone: null,
            checkIn: null,
            checkOut: null,
            channel: null,
          };
          if (status === 'checked_out') patch.extras = [];
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', booking.roomId), patch);
        }
        batch.commit().catch((err) => logFirestoreError(err, 'update', restDocPath('bookings', bookingId)));
      } else {
        setState((s) => {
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
      }
      pushToast(`Booking marked ${status.replace('_', ' ')}.`, 'success');
    },
    [pushToast]
  );

  const deleteBooking = useCallback(
    (bookingId: string) => {
      if (canUseRemote() && db) {
        deleteDoc(doc(db, 'restaurants', RESTAURANT_ID, 'bookings', bookingId)).catch((err) =>
          logFirestoreError(err, 'delete', restDocPath('bookings', bookingId))
        );
      } else {
        setState((s) => ({ ...s, bookings: s.bookings.filter((b) => b.id !== bookingId) }));
      }
      pushToast('Booking removed.', 'info');
    },
    [pushToast]
  );

  // Billing
  const settleTargetBill = useCallback(
    (params: {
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
      const now = Date.now();
      const s = stateRef.current;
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

      if (canUseRemote() && db) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'restaurants', RESTAURANT_ID, 'bills', bill.id), stripUndefined(bill));
        batch.set(
          doc(db, 'restaurants', RESTAURANT_ID),
          { invoice: { nextSeq: increment(1) } },
          { merge: true }
        );
        for (const oid of params.orderIds) {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'orders', oid), {
            status: 'paid',
            paymentMethod: params.paymentMethod,
            updatedAt: now,
          });
        }
        if (params.targetType === 'table') {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'tables', params.targetId), { status: 'free' });
        } else if (params.targetType === 'room' && params.includeRoomStay) {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', params.targetId), {
            status: 'free',
            currentGuestName: null,
            currentGuestPhone: null,
            checkIn: null,
            checkOut: null,
            channel: null,
            extras: [],
          });
          s.bookings
            .filter((b) => b.roomId === params.targetId && b.status === 'checked_in')
            .forEach((b) => {
              batch.update(doc(db!, 'restaurants', RESTAURANT_ID, 'bookings', b.id), { status: 'checked_out' });
            });
        } else if (params.targetType === 'room') {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', params.targetId), { status: 'occupied' });
        }
        s.serviceRequests
          .filter((sr) => !sr.resolved && sr.targetType === params.targetType && sr.targetId === params.targetId)
          .forEach((sr) => {
            batch.update(doc(db!, 'restaurants', RESTAURANT_ID, 'serviceRequests', sr.id), { resolved: true });
          });

        batch.commit().catch((err) => logFirestoreError(err, 'write', restDocPath('bills', bill.id)));
      } else {
        setState((prev) => ({
          ...prev,
          orders: prev.orders.map((o) =>
            params.orderIds.includes(o.id)
              ? { ...o, status: 'paid' as OrderStatus, paymentMethod: params.paymentMethod, updatedAt: now }
              : o
          ),
          bills: [bill, ...prev.bills],
          tables:
            params.targetType === 'table'
              ? prev.tables.map((t) => (t.id === params.targetId ? { ...t, status: 'free' as FloorStatus } : t))
              : prev.tables,
          rooms:
            params.targetType === 'room' && params.includeRoomStay
              ? prev.rooms.map((r) =>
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
                ? prev.rooms.map((r) => (r.id === params.targetId ? { ...r, status: 'occupied' as FloorStatus } : r))
                : prev.rooms,
          bookings:
            params.targetType === 'room' && params.includeRoomStay
              ? prev.bookings.map((b) =>
                  b.roomId === params.targetId && b.status === 'checked_in'
                    ? { ...b, status: 'checked_out' as const }
                    : b
                )
              : prev.bookings,
          serviceRequests: prev.serviceRequests.map((sr) =>
            sr.targetType === params.targetType && sr.targetId === params.targetId
              ? { ...sr, resolved: true }
              : sr
          ),
          invoiceSeq: prev.invoiceSeq + 1,
        }));
      }

      pushToast(`Invoice ${bill.invoiceNumber} settled.`, 'success');
      return bill;
    },
    [pushToast]
  );

  const clearTableOrRoom = useCallback(
    (targetType: 'table' | 'room', targetId: string) => {
      if (canUseRemote() && db) {
        const batch = writeBatch(db);
        if (targetType === 'table') {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'tables', targetId), {
            status: 'free',
            reservedName: null,
            reservedTime: null,
          });
        } else {
          batch.update(doc(db, 'restaurants', RESTAURANT_ID, 'rooms', targetId), {
            status: 'free',
            currentGuestName: null,
            currentGuestPhone: null,
            checkIn: null,
            checkOut: null,
            channel: null,
            extras: [],
          });
        }
        stateRef.current.serviceRequests
          .filter((sr) => !sr.resolved && sr.targetType === targetType && sr.targetId === targetId)
          .forEach((sr) => {
            batch.update(doc(db!, 'restaurants', RESTAURANT_ID, 'serviceRequests', sr.id), { resolved: true });
          });
        batch.commit().catch((err) => logFirestoreError(err, 'update', restDocPath(targetType, targetId)));
      } else {
        setState((s) => ({
          ...s,
          tables:
            targetType === 'table'
              ? s.tables.map((t) =>
                  t.id === targetId ? { ...t, status: 'free', reservedName: undefined, reservedTime: undefined } : t
                )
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
      }
      pushToast(`${targetType === 'table' ? 'Table' : 'Room'} cleared and marked Free.`, 'success');
    },
    [pushToast]
  );

  // Menu Editor (synced to menuItems/{itemId} with isAvailable & inStock)
  const toggleDishStock = useCallback(
    (dishId: string) => {
      const dish = stateRef.current.dishes.find((d) => d.id === dishId);
      if (!dish) return;
      const nextAvail = !dish.inStock;
      if (canUseRemote() && db) {
        updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'menuItems', dishId), {
          inStock: nextAvail,
          isAvailable: nextAvail,
        }).catch((err) => logFirestoreError(err, 'update', restDocPath('menuItems', dishId)));
      } else {
        setState((s) => ({
          ...s,
          dishes: s.dishes.map((d) =>
            d.id === dishId ? { ...d, inStock: nextAvail, isAvailable: nextAvail } : d
          ),
        }));
      }
      pushToast('Dish availability synced to QR menu & store.', 'info');
    },
    [pushToast]
  );

  const saveDish = useCallback(
    (dish: Omit<Dish, 'id'> & { id?: string }) => {
      const id = dish.id || uid('dish');
      const saved: Dish = {
        ...dish,
        id,
        isAvailable: dish.inStock,
        autoSoldOut: dish.autoSoldOut ?? true,
      };
      if (canUseRemote() && db) {
        setDoc(doc(db, 'restaurants', RESTAURANT_ID, 'menuItems', id), stripUndefined(saved), { merge: true }).catch(
          (err) => {
            logFirestoreError(err, 'write', restDocPath('menuItems', id));
            pushToast('Failed to save dish to Firestore.', 'error');
          }
        );
      } else {
        setState((s) => ({
          ...s,
          dishes: dish.id ? s.dishes.map((d) => (d.id === id ? saved : d)) : [...s.dishes, saved],
        }));
      }
      pushToast(dish.id ? 'Dish updated.' : 'New dish added to menu.', 'success');
    },
    [pushToast]
  );

  const deleteDish = useCallback(
    (dishId: string) => {
      if (canUseRemote() && db) {
        deleteDoc(doc(db, 'restaurants', RESTAURANT_ID, 'menuItems', dishId)).catch((err) =>
          logFirestoreError(err, 'delete', restDocPath('menuItems', dishId))
        );
      } else {
        setState((s) => ({ ...s, dishes: s.dishes.filter((d) => d.id !== dishId) }));
      }
      pushToast('Dish deleted from menu.', 'info');
    },
    [pushToast]
  );

  const saveCategory = useCallback(
    (cat: Omit<Category, 'id'> & { id?: string }) => {
      const id = cat.id || uid('cat');
      const saved: Category = { ...cat, id };
      if (canUseRemote() && db) {
        setDoc(doc(db, 'restaurants', RESTAURANT_ID, 'categories', id), stripUndefined(saved), { merge: true }).catch(
          (err) => logFirestoreError(err, 'write', restDocPath('categories', id))
        );
      } else {
        setState((s) => ({
          ...s,
          categories: cat.id ? s.categories.map((c) => (c.id === id ? saved : c)) : [...s.categories, saved],
        }));
      }
      pushToast(cat.id ? 'Category updated.' : 'Category created.', 'success');
    },
    [pushToast]
  );

  const deleteCategory = useCallback(
    (catId: string) => {
      if (canUseRemote() && db) {
        deleteDoc(doc(db, 'restaurants', RESTAURANT_ID, 'categories', catId)).catch((err) =>
          logFirestoreError(err, 'delete', restDocPath('categories', catId))
        );
      } else {
        setState((s) => ({ ...s, categories: s.categories.filter((c) => c.id !== catId) }));
      }
      pushToast('Category removed.', 'info');
    },
    [pushToast]
  );

  // Inventory (atomic transaction when connected to Firestore)
  const adjustIngredientStock = useCallback(
    (params: { ingredientId: string; type: 'stock_in' | 'wastage' | 'adjustment'; qty: number; note: string }) => {
      const now = Date.now();
      const s = stateRef.current;
      const ing = s.ingredients.find((i) => i.id === params.ingredientId);
      if (!ing) return;
      const delta =
        params.type === 'wastage'
          ? -Math.abs(params.qty)
          : params.type === 'stock_in'
            ? Math.abs(params.qty)
            : params.qty;
      const staffName = s.staff.find((st) => st.id === s.currentStaffId)?.name || 'Staff';

      if (canUseRemote() && db) {
        const firestoreDb = db;
        const ingRef = doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'ingredients', ing.id);
        const linkedDishIds = s.dishes
          .filter((d) => d.recipe.some((r) => r.ingredientId === ing.id))
          .map((d) => d.id);

        runTransaction(firestoreDb, async (tx) => {
          const ingSnap = await tx.get(ingRef);
          if (!ingSnap.exists()) return;
          const dishSnaps = await Promise.all(
            linkedDishIds.map((id) => tx.get(doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'menuItems', id)))
          );
          const currentStock = Number((ingSnap.data() as Ingredient).stock || 0);
          const nextStock = Math.max(0, Math.round((currentStock + delta) * 1000) / 1000);

          tx.update(ingRef, { stock: nextStock });
          const logId = uid('sl');
          tx.set(
            doc(firestoreDb, 'restaurants', RESTAURANT_ID, 'stockLogs', logId),
            stripUndefined({
              id: logId,
              ingredientId: ing.id,
              ingredientName: ing.name,
              type: params.type,
              qtyDelta: Math.round((nextStock - currentStock) * 1000) / 1000,
              balanceAfter: nextStock,
              note: params.note || (params.type === 'stock_in' ? 'Manual restock' : 'Wastage recorded'),
              createdAt: now,
              staffName,
            })
          );

          if (nextStock <= 0) {
            dishSnaps.forEach((ds) => {
              if (!ds.exists()) return;
              const raw = ds.data() as Record<string, unknown>;
              const autoSoldOut = typeof raw.autoSoldOut === 'boolean' ? raw.autoSoldOut : true;
              if (autoSoldOut) {
                tx.update(ds.ref, { isAvailable: false, inStock: false });
              }
            });
          }
        }).catch((err) => logFirestoreError(err, 'transaction', restDocPath('ingredients', ing.id)));
      } else {
        setState((prev) => {
          const curr = prev.ingredients.find((i) => i.id === params.ingredientId);
          if (!curr) return prev;
          const nextStock = Math.max(0, Math.round((curr.stock + delta) * 1000) / 1000);
          const nextIngredients = prev.ingredients.map((i) => (i.id === curr.id ? { ...i, stock: nextStock } : i));
          const nextLogs = [
            {
              id: uid('sl'),
              ingredientId: curr.id,
              ingredientName: curr.name,
              type: params.type,
              qtyDelta: Math.round((nextStock - curr.stock) * 1000) / 1000,
              balanceAfter: nextStock,
              note: params.note || (params.type === 'stock_in' ? 'Manual restock' : 'Wastage recorded'),
              createdAt: now,
              staffName,
            },
            ...prev.stockLogs,
          ].slice(0, 80);

          const nextDishes =
            prev.settings.autoSoldOutOnZeroStock && nextStock <= 0
              ? prev.dishes.map((d) =>
                  (d.autoSoldOut ?? true) && d.recipe.some((r) => r.ingredientId === curr.id)
                    ? { ...d, inStock: false, isAvailable: false }
                    : d
                )
              : prev.dishes;

          return { ...prev, ingredients: nextIngredients, stockLogs: nextLogs, dishes: nextDishes };
        });
      }
      pushToast('Inventory stock updated.', 'success');
    },
    [pushToast]
  );

  const saveIngredient = useCallback(
    (ing: Omit<Ingredient, 'id'> & { id?: string }) => {
      const id = ing.id || uid('ing');
      const saved: Ingredient = { ...ing, id };
      if (canUseRemote() && db) {
        setDoc(doc(db, 'restaurants', RESTAURANT_ID, 'ingredients', id), stripUndefined(saved), { merge: true }).catch(
          (err) => logFirestoreError(err, 'write', restDocPath('ingredients', id))
        );
      } else {
        setState((s) => ({
          ...s,
          ingredients: ing.id ? s.ingredients.map((i) => (i.id === id ? saved : i)) : [...s.ingredients, saved],
        }));
      }
      pushToast(ing.id ? 'Ingredient updated.' : 'Ingredient added.', 'success');
    },
    [pushToast]
  );

  // Settings & CRM
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      if (canUseRemote() && db) {
        const merged = { ...stateRef.current.settings, ...patch };
        setDoc(
          doc(db, 'restaurants', RESTAURANT_ID),
          stripUndefined({ settings: merged }),
          { merge: true }
        ).catch((err) => logFirestoreError(err, 'write', restDocPath('settings')));
      }
      setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
      pushToast('Settings saved.', 'success');
    },
    [pushToast]
  );

  const updateCustomerNote = useCallback(
    (customerId: string, note: string) => {
      if (canUseRemote() && db) {
        updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'customers', customerId), { note }).catch((err) =>
          logFirestoreError(err, 'update', restDocPath('customers', customerId))
        );
      } else {
        setState((s) => ({
          ...s,
          customers: s.customers.map((c) => (c.id === customerId ? { ...c, note } : c)),
        }));
      }
      pushToast('Guest note saved.', 'success');
    },
    [pushToast]
  );

  const currentStaff = state.staff.find((st) => st.id === state.currentStaffId) ?? null;
  const pendingSyncCount = state.orders.filter((o) => o.pendingSync).length;
  const unresolvedRequestsCount = state.serviceRequests.filter((sr) => !sr.resolved).length;
  const lowStockCount = state.ingredients.filter((i) => i.stock <= i.lowStockThreshold).length;

  const firestore: FirestoreSyncState = {
    enabled: isFirebaseEnabled,
    connected: firestoreMeta.connected,
    syncing: firestoreMeta.syncing,
    seeding: firestoreMeta.seeding,
    permissionDenied: firestoreMeta.permissionDenied,
    demoMode,
    error: firestoreMeta.error,
    projectId: firebaseProjectId,
    restaurantId: RESTAURANT_ID,
    menuItemsCount: state.dishes.length,
    hasFirestoreMenuItems: firestoreMeta.hasFirestoreMenuItems,
  };

  return React.createElement(
    StoreContext.Provider,
    {
      value: {
        state,
        toasts,
        dismissToast,
        pushToast,
        firestore,
        authState,
        signInStaff,
        signOutStaff,
        enterDemoMode,
        exitDemoMode,
        retryStaffCheck,
        seedDemoDataToFirestore,
        retryFirestoreConnection,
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
