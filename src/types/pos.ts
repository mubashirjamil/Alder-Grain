export type ActiveTab = 'register' | 'kitchen' | 'bookings' | 'inventory' | 'report';

export type MenuCategory = 'Small Plates' | 'Mains' | 'Wood-Fired' | 'Drinks' | 'Desserts';

export type IllustrationKind =
  | 'flatbread'
  | 'clams'
  | 'chicken'
  | 'risotto'
  | 'wine'
  | 'espresso';

export interface MenuItem {
  id: string;
  name: string;
  shortDesc: string;
  category: MenuCategory;
  price: number;
  imageUrl?: string;
  illustration?: IllustrationKind;
  happyHourEligible: boolean;
  available: boolean;
  trackStock: boolean;
  stockCount: number;
  lowStockThreshold: number;
  prepMinutes: number;
  dietary?: string;
}

export interface OrderItem {
  lineId: string;
  menuItemId: string;
  name: string;
  category: MenuCategory;
  unitPrice: number;
  quantity: number;
  happyHourEligible: boolean;
  note?: string;
}

export type OrderType = 'Dine-In' | 'Bar' | 'Takeout';

export type PaymentMethod = 'Card' | 'Cash' | 'Split';

export type ManualDiscountType = 'none' | 'percent' | 'fixed';

export interface DraftOrder {
  orderType: OrderType;
  tableLabel: string;
  guestName: string;
  covers: number;
  orderNote: string;
  items: OrderItem[];
  happyHourApplied: boolean;
  manualDiscountType: ManualDiscountType;
  manualDiscountValue: number;
  linkedTicketId?: string;
}

export interface CompletedOrder {
  id: string;
  ticketNumber: number;
  dateKey: string; // YYYY-MM-DD
  createdAt: string; // ISO string
  paidAt: string; // ISO string
  orderType: OrderType;
  tableLabel: string;
  guestName: string;
  covers: number;
  items: OrderItem[];
  happyHourApplied: boolean;
  happyHourRate: number;
  happyHourDiscount: number;
  manualDiscountLabel?: string;
  manualDiscount: number;
  subtotal: number;
  discountTotal: number;
  netSales: number;
  taxRate: number;
  taxAmount: number;
  tipAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  cashTendered?: number;
  changeDue?: number;
  note?: string;
}

export type TicketStatus = 'new' | 'preparing' | 'ready' | 'completed';

export interface KitchenTicket {
  id: string;
  ticketNumber: number;
  orderType: OrderType;
  tableLabel: string;
  guestName: string;
  covers: number;
  items: OrderItem[];
  orderNote?: string;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  isPaid: boolean;
}

export type ReservationStatus = 'confirmed' | 'seated' | 'completed' | 'no-show' | 'cancelled';

export interface Reservation {
  id: string;
  guestName: string;
  partySize: number;
  dateKey: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  phone: string;
  tableLabel: string;
  notes?: string;
  status: ReservationStatus;
  createdAt: string;
}

export type WaitlistStatus = 'waiting' | 'notified' | 'seated' | 'removed';

export interface WaitlistEntry {
  id: string;
  guestName: string;
  partySize: number;
  phone: string;
  quotedMinutes: number;
  seatingPreference: 'Any' | 'Dining Room' | 'Bar' | 'Patio';
  notes?: string;
  status: WaitlistStatus;
  joinedAt: string;
  notifiedAt?: string;
  seatedAt?: string;
}

export interface ArchivedReport {
  id: string;
  dateKey: string;
  closedAt: string;
  orderCount: number;
  grossSales: number;
  discounts: number;
  netSales: number;
  tax: number;
  tips: number;
  totalCollected: number;
  openingFloat: number;
  expectedDrawerCash: number;
}

export interface PosSettings {
  restaurantName: string;
  address: string;
  taxRate: number; // e.g., 0.085
  happyHourRate: number; // e.g., 0.2
  happyHourLabel: string; // e.g., "4:00 PM – 6:00 PM"
  openingFloat: number;
}

export interface PosState {
  version: number;
  nextTicketNumber: number;
  settings: PosSettings;
  menu: MenuItem[];
  draftOrder: DraftOrder;
  tickets: KitchenTicket[];
  orders: CompletedOrder[];
  reservations: Reservation[];
  waitlist: WaitlistEntry[];
  archivedReports: ArchivedReport[];
}
