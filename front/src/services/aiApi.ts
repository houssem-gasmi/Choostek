import { Product } from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export type PcProfile = {
  usage: string;
  priorities: string;
  budget: number | null;
};

export type PcAnalysis = {
  summary: string;
  strengths: string[];
  concerns: string[];
  recommendations: string[];
};

// Forward selected product IDs and the profile; the backend resolves trusted product data.
export async function analyzePcConfiguration(
  componentIds: string[],
  profile: PcProfile,
  signal: AbortSignal,
): Promise<PcAnalysis> {
  const response = await fetch(`${API_URL}/ai/pc-analysis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    signal,
    body: JSON.stringify({ componentIds, profile }),
  });
  const result = await response.json() as { success: boolean; message: string; data?: PcAnalysis };
  if (!response.ok || !result.success || !result.data) {
    throw new Error(result.message || 'Impossible de générer l’analyse Gemini.');
  }
  return result.data;
}

export type { Product };
