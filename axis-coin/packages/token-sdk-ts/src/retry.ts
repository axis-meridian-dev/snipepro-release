import pRetry, { Options as PRetryOptions } from "p-retry";

export interface RetryOptions {
  retries: number;
  factor?: number;
  minTimeout?: number;
  maxTimeout?: number;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const retryOptions: PRetryOptions = {
    retries: options.retries,
    factor: options.factor ?? 1.2,
    minTimeout: options.minTimeout ?? 250,
    maxTimeout: options.maxTimeout ?? 1500,
  };
  return pRetry(fn, retryOptions);
}
