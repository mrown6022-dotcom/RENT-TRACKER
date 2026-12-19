import axios from 'axios';
import type { ApiErrorBody } from '../../types/api';

export interface NormalizedApiError {
  code?: string;
  message: string;
  fields?: Record<string, string[]>;
}

/** Converts any thrown value into a safe, user-facing error description. */
export function getApiError(error: unknown): NormalizedApiError {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const apiError = error.response?.data?.error;
    if (apiError?.message) {
      return {
        code: apiError.code,
        message: apiError.message,
        fields: apiError.fields,
      };
    }
    if (error.code === 'ECONNABORTED') {
      return { message: 'The request timed out. Please try again.' };
    }
    if (!error.response) {
      return {
        message: 'Cannot reach the ROMA API. Check your connection and try again.',
      };
    }
    return { message: 'The server could not complete the request. Please try again.' };
  }
  return { message: 'Something went wrong. Please try again.' };
}

export function getErrorMessage(error: unknown): string {
  return getApiError(error).message;
}
