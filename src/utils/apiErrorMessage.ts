import { isAxiosError } from 'axios';

export const apiErrorMessage = (error: unknown, fallback: string) => {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message ?? error.response?.data?.error;
    if (typeof message === 'string') return message;
  }
  return error instanceof Error ? error.message : fallback;
};
