type CurrentUser = {
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  phoneNumber?: string;
  country?: string;
  pcUsage?: string;
  pcPriorities?: string;
  pcBudget?: number | null;
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// A 401 means the visitor is signed out; other unsuccessful responses are real errors.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const response = await fetch(`${API_URL}/user/me`, { credentials: 'include' });
  if (response.status === 401) return null;
  const result = await response.json() as { success: boolean; message: string; data?: CurrentUser };
  if (!response.ok || !result.success || !result.data) throw new Error(result.message || 'Session expirée.');
  return result.data;
}

export type { CurrentUser };
