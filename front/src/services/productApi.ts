import { Product } from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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
