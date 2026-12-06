import { isWebStaffRole, ProblemDetails, TokenResponse } from '../types/auth';

const DEFAULT_API_URL = 'http://localhost:5080';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL
).replace(/\/+$/, '');

export class ApiRequestError extends Error {
  readonly code?: string;
  readonly status?: number;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

async function parseError(response: Response): Promise<ApiRequestError> {
  if (response.status === 429) {
    return new ApiRequestError(
      'Too many requests. Please wait a minute and try again.',
      429,
      'RATE_LIMITED'
    );
  }

  try {
    const body = (await response.json()) as ProblemDetails;
    const firstFieldError = body.errors
      ? Object.values(body.errors).flat()[0]
      : undefined;
    const message =
      firstFieldError ||
      body.detail ||
      body.title ||
      `Request failed (${response.status}).`;
    return new ApiRequestError(message, response.status, body.code);
  } catch {
    return new ApiRequestError(
      `Request failed (${response.status}).`,
      response.status
    );
  }
}

export async function loginWithPassword(
  email: string,
  password: string
): Promise<TokenResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    });
  } catch {
    throw new ApiRequestError(
      `Unable to reach the AQUAWISE server (${API_BASE_URL}). Check that the backend is running.`
    );
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  return (await response.json()) as TokenResponse;
}

export async function refreshAuthSession(
  refreshToken: string
): Promise<TokenResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  const next = (await response.json()) as TokenResponse;
  if (!isWebStaffRole(next.user.role)) {
    throw new ApiRequestError('Access restricted to web staff.', 403, 'FORBIDDEN');
  }
  return next;
}

export async function logoutSession(refreshToken: string): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    // Best-effort revocation; local session is still cleared.
  }
}

export interface AuthContext {
  session: TokenResponse;
  onSessionRefreshed: (next: TokenResponse) => void;
  onSessionExpired: () => void;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
}

export async function apiRequest<T>(
  path: string,
  auth: AuthContext,
  options: ApiRequestOptions = {}
): Promise<T> {
  const method = options.method ?? 'GET';
  const hasBody = options.body !== undefined;
  const serializedBody = hasBody ? JSON.stringify(options.body) : undefined;

  const execute = (token: string) =>
    fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      },
      body: serializedBody,
    });

  let response: Response;
  try {
    response = await execute(auth.session.accessToken);
  } catch {
    throw new ApiRequestError(
      `Unable to reach the AQUAWISE server (${API_BASE_URL}).`
    );
  }

  if (response.status === 401 && auth.session.refreshToken) {
    try {
      const refreshed = await refreshAuthSession(auth.session.refreshToken);
      auth.onSessionRefreshed(refreshed);
      response = await execute(refreshed.accessToken);
    } catch {
      auth.onSessionExpired();
      throw new ApiRequestError('Session expired. Please sign in again.', 401);
    }
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export function apiGet<T>(path: string, auth: AuthContext): Promise<T> {
  return apiRequest<T>(path, auth, { method: 'GET' });
}
