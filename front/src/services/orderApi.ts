import { Order } from '../types';
import { API_URL } from './apiConfig';

export type CheckoutPayload = {
  items: Array<{ productId: string; quantity: number }>;
  delivery: { address: string; city: string; postalCode: string; phoneNumber: string };
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { ...init, credentials: 'include' });
  const result = await response.json() as { success: boolean; message: string; data?: T };
  if (!response.ok || !result.success || result.data === undefined) {
    throw new Error(result.message || 'Impossible de traiter la commande.');
  }
  return result.data;
}

export function createOrder(payload: CheckoutPayload) {
  return request<Order>('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function getMyOrders() {
  return request<Order[]>('/orders/mine');
}

export function getOrder(orderId: string) {
  return request<Order>(`/orders/${encodeURIComponent(orderId)}`);
}
