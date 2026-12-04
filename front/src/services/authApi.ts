type AuthPayload = {
  email: string;
  password: string;
};

type RegistrationPayload = AuthPayload & {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  country: string;
  confirmPassword: string;
};

type LoginOtpPayload = {
  email: string;
  challengeId: string;
  code: string;
};

type SignupOtpPayload = LoginOtpPayload;

type AuthResponse = {
  success: boolean;
  message: string;
  data?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
    requiresOtp?: boolean;
    challengeId?: string;
    expiresInSeconds?: number;
  };
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Send credential requests with cookies enabled so the backend can set the HTTP-only session.
async function request(path: string, payload: AuthPayload | RegistrationPayload | LoginOtpPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const result = await response.json() as AuthResponse;
  if (!response.ok || !result.success) throw new Error(result.message || 'Une erreur est survenue.');
  return result;
}

export function login(payload: AuthPayload) {
  return request('/user/login', payload);
}

export function verifyLoginOtp(payload: LoginOtpPayload) {
  return request('/user/login/verify-otp', payload);
}

export function verifySignupOtp(payload: SignupOtpPayload) {
  return request('/user/register/verify-email', payload);
}

export function register(payload: RegistrationPayload) {
  return request('/user/register', payload);
}

export async function logout() {
  const response = await fetch(`${API_URL}/user/logout`, {
    method: 'POST',
    credentials: 'include',
  });
  const result = await response.json() as { success: boolean; message: string };
  if (!response.ok || !result.success) throw new Error(result.message || 'Impossible de fermer la session.');
}

// The authentication API sends the reset link by email; the token is consumed only by the reset form.
export async function requestPasswordReset(email: string) {
  return request('/user/forget-password/getLink', { email, password: '' });
}

export async function resetPassword(token: string, password: string, confirmPassword: string) {
  const response = await fetch(`${API_URL}/user/reset-password?resetToken=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ password, confirmPassword }),
  });
  const result = await response.json() as AuthResponse;
  if (!response.ok || !result.success) throw new Error(result.message || 'Impossible de modifier le mot de passe.');
  return result;
}
