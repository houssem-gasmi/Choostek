import { Order, OrderStatus, Product } from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export type AdminSummary = {
  customers: number;
  products: number;
  lowStockProducts: number;
  orders: number;
  pendingOrders: number;
  orderValue: number;
  openReports: number;
};

export type ProductInput = Omit<Product, 'id' | 'isDemo'> & { productId: string };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { ...init, credentials: 'include' });
  const result = await response.json() as { success: boolean; message: string; data?: T };
  if (!response.ok || !result.success || result.data === undefined) {
    throw new Error(result.message || 'Impossible de traiter la demande administrateur.');
  }
  return result.data;
}

export function getAdminSummary() {
  return request<AdminSummary>('/admin/summary');
}

export function createProduct(product: ProductInput) {
  return request<Product>('/admin/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product),
  });
}

export function updateProduct(productId: string, product: Partial<Omit<ProductInput, 'productId'>>) {
  return request<Product>(`/admin/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product),
  });
}

export async function deleteProduct(productId: string) {
  await request<null>(`/admin/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
}

export function getAdminOrders() {
  return request<Order[]>('/admin/orders');
}

export function updateOrderStatus(orderId: string, status: OrderStatus) {
  return request<Order>(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}
