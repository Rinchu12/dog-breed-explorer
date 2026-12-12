/**
 * Centralized HTTP client: base URL, JSON headers, per-request timeout,
 * cancellation, retry with exponential backoff (GETs only by default),
 * sharing of identical in-flight GETs, and dev-only request logging.
 */
import { computeBackoffDelay, isAbortError, sleep } from '@/utils/backoff';
import { isRecord, safeJsonParse } from '@/utils/guards';

export type HttpErrorKind = 'timeout' | 'network' | 'server' | 'client' | 'invalid' | 'aborted';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export class HttpError extends Error {
  readonly kind: HttpErrorKind;
  readonly status: number | null;
  /** Parsed JSON body of a failed response, when there was one. Never show it to users. */
  readonly details: unknown;

  constructor(kind: HttpErrorKind, message: string, status: number | null = null, details: unknown = null) {
    super(message);
    this.name = 'HttpError';
    this.kind = kind;
    this.status = status;
    this.details = details;
  }

  get retryable(): boolean {
    return this.kind === 'timeout' || this.kind === 'network' || this.kind === 'server';
  }
}

export type RequestOptions = {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  /** Number of retries after the first attempt. Defaults to the client's setting for GET, 0 otherwise. */
  readonly retries?: number;
  readonly headers?: Readonly<Record<string, string>>;
};

export type HttpClient = {
  get(path: string, options?: RequestOptions): Promise<unknown>;
  post(path: string, body?: unknown, options?: RequestOptions): Promise<unknown>;
  put(path: string, body?: unknown, options?: RequestOptions): Promise<unknown>;
  patch(path: string, body?: unknown, options?: RequestOptions): Promise<unknown>;
  delete(path: string, options?: RequestOptions): Promise<unknown>;
};

export type HttpClientConfig = {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  /** Default retry count for GET requests. */
  readonly retries?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  /** Retrying while known to be offline can only fail again. */
  readonly isOnline?: () => boolean;
  readonly log?: (message: string) => void;
  readonly fetchImpl?: typeof fetch;
  readonly sleepImpl?: (ms: number, signal?: AbortSignal) => Promise<void>;
  readonly random?: () => number;
};

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'secret',
  'clientsecret',
  'otp',
  'code',
]);

/** Redacts sensitive fields so request bodies can be logged safely. */
export function redactBody(body: unknown): unknown {
  if (Array.isArray(body)) return body.map(redactBody);
  if (!isRecord(body)) return body;
  return Object.fromEntries(
    Object.entries(body).map(([key, value]) => [
      key,
      SENSITIVE_KEYS.has(key.toLowerCase()) ? '[redacted]' : redactBody(value),
    ]),
  );
}

function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

function devLog(message: string): void {
  if (__DEV__) console.log(message);
}

type AttemptResult = { body: unknown } | { error: HttpError; retryAfterMs: number | null };

type RequestSpec = {
  readonly method: HttpMethod;
  readonly path: string;
  readonly body?: unknown;
  readonly options: RequestOptions;
};

export function createHttpClient(config: HttpClientConfig): HttpClient {
  const fetchImpl = config.fetchImpl ?? fetch;
  const sleepImpl = config.sleepImpl ?? sleep;
  const isOnline = config.isOnline ?? (() => true);
  const log = config.log ?? devLog;
  const defaultGetRetries = config.retries ?? 3;
  const baseDelayMs = config.baseDelayMs ?? 500;
  const maxDelayMs = config.maxDelayMs ?? 8_000;
  const inflightGets = new Map<string, Promise<unknown>>();

  async function attempt(url: string, spec: RequestSpec, timeoutMs: number): Promise<AttemptResult> {
    const { method, body, options } = spec;
    const outerSignal = options.signal;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const forwardAbort = () => controller.abort();
    outerSignal?.addEventListener('abort', forwardAbort, { once: true });

    const hasBody = body !== undefined;
    log(`API request: ${method} ${url}`);
    if (hasBody) log(`API request body: ${JSON.stringify(redactBody(body))}`);

    try {
      const response = await fetchImpl(url, {
        method,
        headers: {
          Accept: 'application/json',
          ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
          ...options.headers,
        },
        body: hasBody ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      log(`API response: ${method} ${url} -> ${response.status}`);

      if (response.status === 204) return { body: null };
      const text = await response.text();

      if (!response.ok) {
        const kind = RETRYABLE_STATUS.has(response.status) ? 'server' : 'client';
        return {
          error: new HttpError(
            kind,
            `Request failed with status ${response.status}`,
            response.status,
            text ? (safeJsonParse(text) ?? null) : null,
          ),
          retryAfterMs: parseRetryAfterMs(response.headers.get('Retry-After')),
        };
      }

      // Writes may legitimately answer 200 with an empty body; reads must return JSON.
      if (text === '' && method !== 'GET') return { body: null };
      const parsed = safeJsonParse(text);
      if (parsed === undefined) {
        return { error: new HttpError('invalid', 'Response was not valid JSON'), retryAfterMs: null };
      }
      return { body: parsed };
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

  async function request(spec: RequestSpec): Promise<unknown> {
    const { method, options } = spec;
    const url = `${config.baseUrl}${spec.path}`;
    // Writes are not idempotent in general: never retry them unless the caller opts in.
    const retries = options.retries ?? (method === 'GET' ? defaultGetRetries : 0);
    const timeoutMs = options.timeoutMs ?? config.timeoutMs;

    try {
      for (let attemptIndex = 0; ; attemptIndex += 1) {
        if (options.signal?.aborted) throw new HttpError('aborted', 'Request was cancelled');
        const result = await attempt(url, spec, timeoutMs);
        if ('body' in result) return result.body;

        const { error, retryAfterMs } = result;
        if (!error.retryable || attemptIndex >= retries || !isOnline()) throw error;

        const backoff = computeBackoffDelay(attemptIndex, {
          baseDelayMs,
          maxDelayMs,
          random: config.random,
        });
        const delay =
          retryAfterMs !== null ? Math.min(maxDelayMs, Math.max(backoff, retryAfterMs)) : backoff;
        try {
          await sleepImpl(delay, options.signal);
        } catch {
          throw new HttpError('aborted', 'Request was cancelled');
        }
      }
    } finally {
      // Reads still in flight may predate this write's effect; later identical
      // GETs must fetch fresh instead of joining them.
      if (method !== 'GET') inflightGets.clear();
    }
  }

  function hasCustomOptions(options: RequestOptions): boolean {
    return Object.values(options).some((value) => value !== undefined);
  }

  return {
    get(path, options = {}) {
      // Identical concurrent GETs share one request. Calls with a signal or other
      // options are left alone: one caller cancelling must not cancel the others.
      if (hasCustomOptions(options)) return request({ method: 'GET', path, options });
      const pending = inflightGets.get(path);
      if (pending) return pending;
      const shared = request({ method: 'GET', path, options }).finally(() => {
        // A write may have cleared this entry and a newer request taken the key.
        if (inflightGets.get(path) === shared) inflightGets.delete(path);
      });
      inflightGets.set(path, shared);
      return shared;
    },
    post: (path, body, options = {}) => request({ method: 'POST', path, body, options }),
    put: (path, body, options = {}) => request({ method: 'PUT', path, body, options }),
    patch: (path, body, options = {}) => request({ method: 'PATCH', path, body, options }),
    delete: (path, options = {}) => request({ method: 'DELETE', path, options }),
  };
}
