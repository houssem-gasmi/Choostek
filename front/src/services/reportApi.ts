import { SupportReport, SupportReportStatus } from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export type ReportPayload = Omit<SupportReport, 'id' | 'status' | 'createdAt'>;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { ...init, credentials: 'include' });
  const result = await response.json() as { success: boolean; message: string; data?: T };
  if (!response.ok || !result.success || result.data === undefined) {
    throw new Error(result.message || 'Impossible de traiter le signalement.');
  }
  return result.data;
}

export function submitReport(payload: ReportPayload) {
  return request<SupportReport>('/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function getReports() {
  return request<SupportReport[]>('/reports');
}

export function updateReportStatus(reportId: string, status: SupportReportStatus) {
  return request<SupportReport>(`/reports/${encodeURIComponent(reportId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}
