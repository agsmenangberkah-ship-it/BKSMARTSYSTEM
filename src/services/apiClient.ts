import { ENV } from '../config/env';
import { ApiRequestError, type ApiErrorResponse, type ApiSuccessResponse } from '../types/api';

let inMemoryAccessToken: string | null = null;
let inMemoryCsrfToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function setAuthTokens(accessToken: string | null, csrfToken: string | null): void {
  inMemoryAccessToken = accessToken;
  inMemoryCsrfToken = csrfToken;
}

export function clearAuthTokens(): void {
  inMemoryAccessToken = null;
  inMemoryCsrfToken = null;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  skipAuthRefresh?: boolean;
  headers?: Record<string, string>;
}

async function attemptTokenRefresh(): Promise<boolean> {
  if (!inMemoryCsrfToken) {
    return false;
  }
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${ENV.apiBaseUrl}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'X-CSRF-Token': inMemoryCsrfToken ?? '',
        },
      });
      if (!response.ok) {
        clearAuthTokens();
        return false;
      }
      const json = (await response.json()) as ApiSuccessResponse<{
        access_token: string;
        csrf_token: string;
      }>;
      if (json.success && json.data?.access_token) {
        setAuthTokens(json.data.access_token, json.data.csrf_token);
        return true;
      }
      clearAuthTokens();
      return false;
    } catch {
      clearAuthTokens();
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<ApiSuccessResponse<T>> {
  const { method = 'GET', body, skipAuthRefresh = false, headers = {} } = options;
  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${ENV.apiBaseUrl}${normalizedPath}`;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }
  if (inMemoryAccessToken) {
    requestHeaders.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiRequestError(
      'Tidak dapat terhubung ke server API. Periksa koneksi jaringan atau status layanan API.',
      0
    );
  }

  if (response.status === 401 && !skipAuthRefresh && inMemoryCsrfToken) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      return apiRequest<T>(endpoint, { ...options, skipAuthRefresh: true });
    }
    onUnauthorizedCallback?.();
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiRequestError(
      'Respons server tidak dalam format JSON yang diharapkan.',
      response.status
    );
  }

  const payload = (await response.json()) as ApiSuccessResponse<T> | ApiErrorResponse;
  if (!response.ok || !payload.success) {
    const errPayload = payload as ApiErrorResponse;
    throw new ApiRequestError(
      errPayload.message || 'Terjadi kesalahan saat memproses permintaan.',
      response.status,
      errPayload.errors ?? {}
    );
  }

  return payload;
}
