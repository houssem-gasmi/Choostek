const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export type AdminSummary = {
  customers: number;
  products: number;
  lowStockProducts: number;
};

// Request aggregate admin metrics; the browser sends its session cookie with the request.
export async function getAdminSummary(): Promise<AdminSummary> {
  const response = await fetch(`${API_URL}/admin/summary`, { credentials: 'include' });
  const result = await response.json() as { success: boolean; message: string; data?: AdminSummary };
  if (!response.ok || !result.success || !result.data) {
    throw new Error(result.message || 'Impossible de charger les statistiques administrateur.');
  }
  return result.data;
}
