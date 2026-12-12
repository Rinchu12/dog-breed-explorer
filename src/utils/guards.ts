/**
 * Small, composable readers for untrusted `unknown` values (API responses and
 * persisted JSON). They never throw; invalid input becomes `null` or `[]`.
 */

export type UnknownRecord = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readRecord(source: unknown, key: string): UnknownRecord | null {
  if (!isRecord(source)) return null;
  const value = source[key];
  return isRecord(value) ? value : null;
}

/** Trimmed, non-empty string or `null`. */
export function readString(source: unknown, key: string): string | null {
  if (!isRecord(source)) return null;
  const value = source[key];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function readNumber(source: unknown, key: string): number | null {
  if (!isRecord(source)) return null;
  const value = source[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function readBoolean(source: unknown, key: string): boolean | null {
  if (!isRecord(source)) return null;
  const value = source[key];
  return typeof value === 'boolean' ? value : null;
}

/** Array of trimmed, non-empty strings; drops anything else. */
export function readStringArray(source: unknown, key: string): string[] {
  if (!isRecord(source)) return [];
  const value = source[key];
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim().length > 0) result.push(item.trim());
  }
  return result;
}

export function readArray(source: unknown, key: string): readonly unknown[] {
  if (!isRecord(source)) return [];
  const value = source[key];
  return Array.isArray(value) ? value : [];
}

export function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value);
}

/** Parses JSON without throwing. */
export function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** Only http(s) URLs are allowed to be opened or loaded from data. */
export function isSafeHttpUrl(value: string | null): value is string {
  return value !== null && /^https?:\/\/[^\s]+$/i.test(value);
}
