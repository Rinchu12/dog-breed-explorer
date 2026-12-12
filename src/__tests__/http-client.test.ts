import { HttpError, createHttpClient } from '@/services/api/http-client';
import { computeBackoffDelay } from '@/utils/backoff';

type Responder = () => Promise<Response>;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function setup(responders: Responder[]) {
  const calls: string[] = [];
  const delays: number[] = [];
  const fetchImpl = jest.fn(async (input: RequestInfo | URL) => {
    calls.push(String(input));
    const next = responders.shift();
    if (!next) throw new Error('unexpected request');
    return next();
  }) as unknown as typeof fetch;
  const client = createHttpClient({
    baseUrl: 'https://api.test/v2',
    timeoutMs: 1_000,
    retries: 3,
    baseDelayMs: 100,
    maxDelayMs: 1_000,
    fetchImpl,
    sleepImpl: async (ms) => {
      delays.push(ms);
    },
    random: () => 0.5,
  });
  return { client, calls, delays };
}

describe('computeBackoffDelay', () => {
  it('grows exponentially with equal jitter and respects the cap', () => {
    const options = { baseDelayMs: 100, maxDelayMs: 1_000 };
    expect(computeBackoffDelay(0, { ...options, random: () => 0 })).toBe(50);
    expect(computeBackoffDelay(0, { ...options, random: () => 0.999 })).toBe(100);
    expect(computeBackoffDelay(3, { ...options, random: () => 0 })).toBe(400);
    expect(computeBackoffDelay(10, { ...options, random: () => 0.999 })).toBe(1_000);
  });
});

describe('createHttpClient', () => {
  it('returns parsed JSON from the base URL', async () => {
    const { client, calls } = setup([async () => jsonResponse({ ok: true })]);
    await expect(client.getJson('/groups')).resolves.toEqual({ ok: true });
    expect(calls).toEqual(['https://api.test/v2/groups']);
  });

  it('retries 5xx and network errors with exponential backoff, then succeeds', async () => {
    const { client, delays } = setup([
      async () => jsonResponse({}, 503),
      async () => {
        throw new TypeError('Network request failed');
      },
      async () => jsonResponse({ ok: true }),
    ]);
    await expect(client.getJson('/breeds')).resolves.toEqual({ ok: true });
    // random = 0.5 → 75% of the capped exponential delay.
    expect(delays).toEqual([75, 150]);
  });

  it('gives up after the retry budget and reports the error kind', async () => {
    const { client, calls } = setup(Array.from({ length: 4 }, () => async () => jsonResponse({}, 500)));
    await expect(client.getJson('/breeds')).rejects.toMatchObject({ kind: 'server', status: 500 });
    expect(calls).toHaveLength(4);
  });

  it('does not retry client errors', async () => {
    const { client, calls } = setup([async () => jsonResponse({}, 404)]);
    const error = await client.getJson('/breeds/x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).kind).toBe('client');
    expect(calls).toHaveLength(1);
  });

  it('honours Retry-After on 429 within the max delay', async () => {
    const { client, delays } = setup([
      async () => jsonResponse({}, 429, { 'Retry-After': '30' }),
      async () => jsonResponse({ ok: true }),
    ]);
    await client.getJson('/breeds');
    expect(delays).toEqual([1_000]);
  });

  it('treats malformed JSON as a non-retryable invalid response', async () => {
    const { client, calls } = setup([async () => new Response('<html>', { status: 200 })]);
    await expect(client.getJson('/breeds')).rejects.toMatchObject({ kind: 'invalid' });
    expect(calls).toHaveLength(1);
  });

  it('stops immediately when the caller aborts', async () => {
    const { client, calls } = setup([]);
    const controller = new AbortController();
    controller.abort();
    await expect(client.getJson('/breeds', { signal: controller.signal })).rejects.toMatchObject({
      kind: 'aborted',
    });
    expect(calls).toHaveLength(0);
  });
});
