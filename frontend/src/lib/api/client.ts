import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { tokenStore } from '../../auth/tokenStore';
import type { ApiErrorBody, ApiSuccess } from '../../types/api';
import { env } from '../env';
import { refreshClient } from './refreshClient';

export const client = axios.create({
  baseURL: `${env.VITE_API_BASE_URL}/api/v1`,
  withCredentials: true,
  timeout: 10_000,
});

// Attach the in-memory access token to every request.
client.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

interface QueueEntry {
  resolve: (token: string) => void;
  reject: (reason: unknown) => void;
}

// Public endpoints never trigger refresh/redirect logic (they use refreshClient,
// this list is defence in depth if a request is ever routed through `client`).
const PUBLIC_AUTH_PATHS = [
  '/auth/setup-status',
  '/auth/register',
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/recover',
  '/auth/device-status',
];

function isPublicAuthPath(url: string | undefined): boolean {
  return url !== undefined && PUBLIC_AUTH_PATHS.some((path) => url.startsWith(path));
}

function redirectToLogin(): void {
  if (window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
}

let isRefreshing = false;
let refreshQueue: QueueEntry[] = [];

function flushQueue(error: unknown, token?: string): void {
  for (const entry of refreshQueue) {
    if (token) {
      entry.resolve(token);
    } else {
      entry.reject(error);
    }
  }
  refreshQueue = [];
}

// Single-flight refresh on 401 TOKEN_EXPIRED - no duplicate refresh calls.
client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as RetryableConfig | undefined;
    const apiCode = error.response?.data?.error?.code;
    const status = error.response?.status;
    const publicAuth = isPublicAuthPath(original?.url);

    const shouldRefresh =
      status === 401 &&
      apiCode === 'TOKEN_EXPIRED' &&
      original !== undefined &&
      !original._retry &&
      !publicAuth;

    if (shouldRefresh && original) {
      original._retry = true;

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return client(original);
        });
      }

      isRefreshing = true;
      try {
        const { data } = await refreshClient.post<ApiSuccess<{ accessToken: string }>>(
          '/auth/refresh',
        );
        const newToken = data.data.accessToken;
        tokenStore.set(newToken);
        flushQueue(undefined, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return await client(original);
      } catch (refreshError) {
        flushQueue(refreshError);
        tokenStore.clear();
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Non-recoverable 401 on a protected endpoint (e.g. revoked session or
    // revoked device): clear the in-memory token and return to sign in.
    if (status === 401 && !publicAuth && original && !original._retry) {
      tokenStore.clear();
      redirectToLogin();
    }

    return Promise.reject(error);
  },
);
