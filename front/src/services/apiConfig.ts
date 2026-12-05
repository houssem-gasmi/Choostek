const DEFAULT_API_URL = 'http://localhost:5000/api';

export function normalizeApiBaseUrl(apiUrl?: string): string {
  const configuredUrl = (apiUrl?.trim() || DEFAULT_API_URL)
    .replace(/\/+$/, '')
    .replace(/(?:\/api)+$/i, '');

  return `${configuredUrl}/api`;
}

export const API_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);
