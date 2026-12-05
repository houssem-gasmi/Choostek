import { API_URL } from './apiConfig';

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

let pendingSessionRequest: Promise<CurrentUser | null> | null = null;

async function fetchCurrentUser(): Promise<CurrentUser | null> {
  const response = await fetch(`${API_URL}/user/me`, { credentials: 'include' });
  if (response.status === 401) return null;

  let result: { success: boolean; message: string; data?: CurrentUser };
  try {
    result = await response.json() as typeof result;
  } catch {
    throw new Error(response.ok
      ? 'The session endpoint returned an invalid response.'
      : `The session request failed with status ${response.status}.`);
  }

  if (!response.ok || !result.success || !result.data) throw new Error(result.message || 'Session expirée.');
  return result.data;
}

// A 401 means the visitor is signed out; other unsuccessful responses are real errors.
export function getCurrentUser(options: { force?: boolean } = {}): Promise<CurrentUser | null> {
  if (options.force) return fetchCurrentUser();
  if (pendingSessionRequest) return pendingSessionRequest;

  const request = fetchCurrentUser();
  pendingSessionRequest = request;
  request.then(
    () => { if (pendingSessionRequest === request) pendingSessionRequest = null; },
    () => { if (pendingSessionRequest === request) pendingSessionRequest = null; },
  );
  return request;
}

export type { CurrentUser };
