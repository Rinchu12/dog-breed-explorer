/**
 * Minimal, fully typed translation layer.
 *
 * - `t('list.title')` for plain strings, `tp('list.resultCount', n)` for plurals.
 * - Keys are checked at compile time against the English resource.
 * - Plural selection uses `Intl.PluralRules` when the JS engine provides it and
 *   falls back to the English rule otherwise (Hermes builds may omit it).
 */
import en from './resources/en';

type PluralForms = {
  readonly zero?: string;
  readonly one?: string;
  readonly two?: string;
  readonly few?: string;
  readonly many?: string;
  readonly other: string;
};

type Resource = typeof en;

type StringPaths<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends { readonly other: string }
      ? never
      : `${K}.${StringPaths<T[K]>}`;
}[keyof T & string];

type PluralPaths<T> = {
  [K in keyof T & string]: T[K] extends string
    ? never
    : T[K] extends { readonly other: string }
      ? K
      : `${K}.${PluralPaths<T[K]>}`;
}[keyof T & string];

export type TranslationKey = StringPaths<Resource>;
export type PluralKey = PluralPaths<Resource>;
export type TranslationParams = Readonly<Record<string, string | number>>;

const locale = 'en';
const resource: Resource = en;

function lookup(path: string): unknown {
  let node: unknown = resource;
  for (const segment of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[segment];
  }
  return node;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

const pluralRules: Intl.PluralRules | null =
  typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function'
    ? new Intl.PluralRules(locale)
    : null;

export function pluralCategory(count: number): Intl.LDMLPluralRule {
  if (pluralRules) return pluralRules.select(count);
  return count === 1 ? 'one' : 'other';
}

function isPluralForms(value: unknown): value is PluralForms {
  return typeof value === 'object' && value !== null && typeof (value as PluralForms).other === 'string';
}

export function t(key: TranslationKey, params?: TranslationParams): string {
  const value = lookup(key);
  return typeof value === 'string' ? interpolate(value, params) : key;
}

export function tp(key: PluralKey, count: number, params?: TranslationParams): string {
  const value = lookup(key);
  if (!isPluralForms(value)) return key;
  const template = value[pluralCategory(count)] ?? value.other;
  return interpolate(template, { count, ...params });
}

/** Look up an optional entry whose key comes from data (e.g. kennel-club codes). */
export function tOptional(key: string): string | null {
  const value = lookup(key);
  return typeof value === 'string' ? value : null;
}

export const currentLocale = locale;
