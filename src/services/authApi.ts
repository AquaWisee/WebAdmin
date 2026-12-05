import { ProblemDetails, TokenResponse } from '../types/auth';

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
      'Too many login attempts. Please wait a minute and try again.',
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
