import { Product } from '../types';
import { API_URL } from './apiConfig';

type ProductsResponse = {
  success: boolean;
  message: string;
  data?: Product[];
};

// Load the catalogue once for the shared app state; failures are surfaced to the caller.
export async function getProducts(): Promise<Product[]> {
  const response = await fetch(`${API_URL}/products`);
  const result = await response.json() as ProductsResponse;
  if (!response.ok || !result.success || !result.data) {
    throw new Error(result.message || 'Impossible de charger le catalogue.');
  }
  return result.data;
}

export type { Product };
