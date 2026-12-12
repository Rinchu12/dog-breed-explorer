/**
 * Centralized HTTP client: base URL, JSON headers, per-request timeout,
 * cancellation, and retry with exponential backoff for idempotent GETs.
 */
import { computeBackoffDelay, isAbortError, sleep } from '@/utils/backoff';
import { safeJsonParse } from '@/utils/guards';

export type HttpErrorKind = 'timeout' | 'network' | 'server' | 'client' | 'invalid' | 'aborted';

export class HttpError extends Error {
  readonly kind: HttpErrorKind;
  readonly status: number | null;

  constructor(kind: HttpErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = 'HttpError';
    this.kind = kind;
    this.status = status;
  }

  get retryable(): boolean {
    return this.kind === 'timeout' || this.kind === 'network' || this.kind === 'server';
  }
}

export type RequestOptions = {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  /** Number of retries after the first attempt. */
  readonly retries?: number;
};

export type HttpClient = {
  getJson(path: string, options?: RequestOptions): Promise<unknown>;
};

export type HttpClientConfig = {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly retries?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly fetchImpl?: typeof fetch;
  readonly sleepImpl?: (ms: number, signal?: AbortSignal) => Promise<void>;
  readonly random?: () => number;
};

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

export function createHttpClient(config: HttpClientConfig): HttpClient {
  const fetchImpl = config.fetchImpl ?? fetch;
  const sleepImpl = config.sleepImpl ?? sleep;
  const defaultRetries = config.retries ?? 3;
  const baseDelayMs = config.baseDelayMs ?? 500;
  const maxDelayMs = config.maxDelayMs ?? 8_000;

  async function attempt(
    url: string,
    timeoutMs: number,
    outerSignal: AbortSignal | undefined,
  ): Promise<{ body: unknown } | { error: HttpError; retryAfterMs: number | null }> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const forwardAbort = () => controller.abort();
    outerSignal?.addEventListener('abort', forwardAbort, { once: true });

    try {
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) {
        const kind = RETRYABLE_STATUS.has(response.status) ? 'server' : 'client';
        return {
          error: new HttpError(kind, `Request failed with status ${response.status}`, response.status),
          retryAfterMs: parseRetryAfterMs(response.headers.get('Retry-After')),
        };
      }
      const text = await response.text();
      const body = safeJsonParse(text);
      if (body === undefined) {
        return { error: new HttpError('invalid', 'Response was not valid JSON'), retryAfterMs: null };
      }
      return { body };
    } catch (error) {
      if (outerSignal?.aborted) throw new HttpError('aborted', 'Request was cancelled');
      if (timedOut) return { error: new HttpError('timeout', 'Request timed out'), retryAfterMs: null };
      if (isAbortError(error)) throw new HttpError('aborted', 'Request was cancelled');
      return { error: new HttpError('network', 'Network request failed'), retryAfterMs: null };
    } finally {
      clearTimeout(timer);
      outerSignal?.removeEventListener('abort', forwardAbort);
    }
  }

  return {
    async getJson(path, options = {}) {
      const url = `${config.baseUrl}${path}`;
      const retries = options.retries ?? defaultRetries;
      const timeoutMs = options.timeoutMs ?? config.timeoutMs;

      for (let attemptIndex = 0; ; attemptIndex += 1) {
        if (options.signal?.aborted) throw new HttpError('aborted', 'Request was cancelled');
        const result = await attempt(url, timeoutMs, options.signal);
        if ('body' in result) return result.body;

        const { error, retryAfterMs } = result;
        if (!error.retryable || attemptIndex >= retries) throw error;

        const backoff = computeBackoffDelay(attemptIndex, {
          baseDelayMs,
          maxDelayMs,
          random: config.random,
        });
        const delay = retryAfterMs !== null ? Math.min(maxDelayMs, Math.max(backoff, retryAfterMs)) : backoff;
        try {
          await sleepImpl(delay, options.signal);
        } catch {
          throw new HttpError('aborted', 'Request was cancelled');
        }
      }
    },
  };
}
