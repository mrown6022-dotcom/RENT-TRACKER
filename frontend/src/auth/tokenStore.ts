/**
 * Access token lives in memory only - never localStorage or sessionStorage.
 * The refresh token lives in an HttpOnly cookie managed by the backend.
 */
let accessToken: string | null = null;

export const tokenStore = {
  get: (): string | null => accessToken,
  set: (token: string): void => {
    accessToken = token;
  },
  clear: (): void => {
    accessToken = null;
  },
};
