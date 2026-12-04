// Shared client-side shapes for catalogue items, cart lines, and the active PC build.
export type Category = 'CPU' | 'GPU' | 'Carte mère' | 'RAM' | 'Stockage' | 'Alimentation' | 'Boîtier';
export type Product = { id: string; name: string; brand: string; category: Category; price: number; stock: number; specs: string; image: string; wattage?: number; socket?: string; isDemo?: boolean; };
export type CartLine = { product: Product; quantity: number };
export type Build = Partial<Record<Category, Product>>;
export type OrderStatus = 'Pending' | 'Confirmed' | 'Preparing' | 'Shipped' | 'Delivered' | 'Cancelled';
export type Order = {
  id: string;
  orderNumber: string;
  customer: { firstName: string; lastName: string; email: string; phoneNumber: string };
  delivery: { address: string; city: string; postalCode: string };
  items: Array<{ productId: string; name: string; category: Category; price: number; quantity: number }>;
  subtotal: number;
  shipping: number;
  total: number;
  paymentMethod: 'CashOnDelivery';
  status: OrderStatus;
  createdAt?: string;
};
export type SupportReportStatus = 'New' | 'Contacted' | 'Resolved';
export type SupportReport = {
  id: string;
  name: string;
  email: string;
  phoneNumber: string;
  category: 'Product' | 'Order' | 'Account' | 'Other';
  subject: string;
  description: string;
  status: SupportReportStatus;
  createdAt?: string;
};
