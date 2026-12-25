export type AppView = 'guest' | 'store' | 'panel' | 'kds' | 'counter' | 'rider';

export type PanelTab =
  | 'orders'
  | 'floor'
  | 'billing'
  | 'menu'
  | 'inventory'
  | 'rooms'
  | 'staff'
  | 'reports'
  | 'settings';

export type Language = 'en' | 'te';

export type KitchenStation = 'Kitchen' | 'Tandoor' | 'Drinks' | 'Desserts';

export type OrderSource = 'Table' | 'Room' | 'Counter' | 'Online' | 'Delivery' | 'Swiggy' | 'Zomato';

export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'out_for_delivery'
  | 'delivered'
  | 'paid'
  | 'cancelled';

export type FloorStatus =
  | 'free'
  | 'occupied'
  | 'new_order'
  | 'food_ready'
  | 'bill_requested'
  | 'reserved';

export type PaymentMethod = 'Cash' | 'Card' | 'UPI' | 'Online' | 'COD';

export type StaffRole = 'Owner' | 'Manager' | 'Cashier' | 'Waiter' | 'Chef' | 'Reception' | 'Rider';

export type BookingChannel = 'Direct' | 'Airbnb' | 'Booking.com' | 'Agoda' | 'MakeMyTrip';

export interface DishAddon {
  id: string;
  name: string;
  nameTe?: string;
  price: number;
}

export interface RecipeItem {
  ingredientId: string;
  qtyPerUnit: number;
}

export interface Category {
  id: string;
  name: string;
  nameTe: string;
  sortOrder: number;
}

export interface Dish {
  id: string;
  categoryId: string;
  name: string;
  nameTe: string;
  description: string;
  descriptionTe: string;
  price: number;
  isVeg: boolean;
  station: KitchenStation;
  prepTimeMin: number;
  spiceLevel: 0 | 1 | 2 | 3;
  imageUrl: string;
  addons: DishAddon[];
  inStock: boolean;
  /** Mirrored with `inStock` when persisted to Firestore `menuItems/{itemId}` */
  isAvailable?: boolean;
  /** Automatically mark dish unavailable when any linked ingredient hits <= 0 */
  autoSoldOut?: boolean;
  isBestseller?: boolean;
  recipe: RecipeItem[];
}

export interface Ingredient {
  id: string;
  name: string;
  unit: 'kg' | 'L' | 'pcs' | 'g' | 'ml';
  stock: number;
  lowStockThreshold: number;
  costPerUnit: number;
}

export type StockLogType = 'stock_in' | 'wastage' | 'order_deduction' | 'adjustment';

export interface StockLog {
  id: string;
  ingredientId: string;
  ingredientName: string;
  type: StockLogType;
  qtyDelta: number;
  balanceAfter: number;
  note: string;
  createdAt: number;
  staffName: string;
}

export interface OrderItem {
  id: string;
  dishId: string;
  name: string;
  nameTe?: string;
  station: KitchenStation;
  isVeg: boolean;
  unitPrice: number;
  qty: number;
  addons: DishAddon[];
  note: string;
  lineTotal: number;
  ready?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  tokenNumber: number;
  source: OrderSource;
  targetType: 'table' | 'room' | 'counter' | 'online' | 'delivery' | 'platform';
  targetId: string;
  targetLabel: string;
  items: OrderItem[];
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  gstRate: number;
  gstAmount: number;
  grandTotal: number;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
  assignedRiderId?: string;
  createdAt: number;
  updatedAt: number;
  readyAt?: number;
  kotReprintCount: number;
  pendingSync?: boolean;
  inventoryDeducted?: boolean;
  externalRef?: string;
  /** Firebase Auth UID of the guest or staff member who created the order */
  guestUid?: string;
}

export interface RestaurantTable {
  id: string;
  label: string;
  capacity: number;
  section: string;
  status: FloorStatus;
  assignedWaiterId?: string;
  reservedName?: string;
  reservedTime?: string;
}

export interface RoomExtra {
  id: string;
  label: string;
  amount: number;
  createdAt: number;
}

export interface HotelRoom {
  id: string;
  number: string;
  type: 'Deluxe' | 'Courtyard Suite' | 'Royal Suite';
  floor: number;
  nightlyRate: number;
  maxGuests: number;
  status: FloorStatus;
  currentGuestName?: string;
  currentGuestPhone?: string;
  checkIn?: string;
  checkOut?: string;
  channel?: BookingChannel;
  extras: RoomExtra[];
}

export interface RoomBooking {
  id: string;
  roomId: string;
  guestName: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  channel: BookingChannel;
  status: 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';
  nightlyRate: number;
  notes?: string;
}

export interface StaffPermissions {
  canDiscount: boolean;
  canVoidOrder: boolean;
  canEditMenu: boolean;
  canManageInventory: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canManageRooms: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  phone: string;
  pin: string;
  active: boolean;
  assignedTableIds: string[];
  permissions: StaffPermissions;
}

export interface SplitPaymentEntry {
  method: PaymentMethod;
  amount: number;
}

export interface BillLineItem {
  label: string;
  qty: number;
  unitPrice: number;
  amount: number;
  kind: 'food' | 'room' | 'extra';
}

export interface Bill {
  id: string;
  invoiceNumber: string;
  targetType: 'table' | 'room' | 'counter' | 'online' | 'delivery' | 'platform';
  targetLabel: string;
  orderIds: string[];
  items: BillLineItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  cgst: number;
  sgst: number;
  gstAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  splitPayments?: SplitPaymentEntry[];
  customerName?: string;
  customerPhone?: string;
  createdAt: number;
  settledBy: string;
  roomNights?: number;
}

export interface ServiceRequest {
  id: string;
  type: 'water' | 'waiter' | 'bill';
  targetType: 'table' | 'room';
  targetId: string;
  targetLabel: string;
  createdAt: number;
  resolved: boolean;
  /** Firebase Auth UID of the guest or staff member who created the request */
  guestUid?: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  visits: number;
  totalSpend: number;
  lastVisit: number;
  note?: string;
}

export interface AppSettings {
  businessName: string;
  subtitle: string;
  address: string;
  phone: string;
  email: string;
  gstin: string;
  fssai: string;
  sacCode: string;
  upiId: string;
  invoicePrefix: string;
  gstRate: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  minOnlineOrder: number;
  isOpen: boolean;
  requireCustomerName: boolean;
  requireCustomerPhone: boolean;
  autoSoldOutOnZeroStock: boolean;
  thermalWidth: 58 | 80;
  thankYouMessage: string;
  googleReviewUrl: string;
}

export interface AppState {
  version: number;
  settings: AppSettings;
  categories: Category[];
  dishes: Dish[];
  ingredients: Ingredient[];
  stockLogs: StockLog[];
  tables: RestaurantTable[];
  rooms: HotelRoom[];
  bookings: RoomBooking[];
  staff: StaffMember[];
  orders: Order[];
  bills: Bill[];
  serviceRequests: ServiceRequest[];
  customers: CustomerRecord[];
  invoiceSeq: number;
  tokenSeq: number;
  activeView: AppView;
  activePanelTab: PanelTab;
  guestTarget: { type: 'table' | 'room'; id: string };
  offlineMode: boolean;
  soundEnabled: boolean;
  kdsDark: boolean;
  counterDark: boolean;
  currentStaffId: string | null;
  pinLocked: boolean;
}

export interface CartItem {
  key: string;
  dishId: string;
  name: string;
  nameTe: string;
  station: KitchenStation;
  isVeg: boolean;
  imageUrl: string;
  basePrice: number;
  addons: DishAddon[];
  qty: number;
  note: string;
  unitTotal: number;
}
