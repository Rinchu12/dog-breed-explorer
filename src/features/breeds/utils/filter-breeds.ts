import {
  FILTERABLE_TRAITS,
  type BreedSummary,
  type CoatFilter,
  type FilterableTrait,
  type SizeBand,
} from '../types';
import { normalizeSearchText } from './summary';

export type HypoallergenicOption = 'yes' | 'no';
export const HYPOALLERGENIC_OPTIONS: readonly HypoallergenicOption[] = ['yes', 'no'];
export const TRAIT_THRESHOLD_OPTIONS = [3, 4, 5] as const;

/**
 * Multi-select filters. Options within one category are OR-ed; categories are
 * AND-ed. An empty category (or `null` threshold) means "no constraint".
 */
export type BreedFilters = {
  readonly groupIds: readonly string[];
  readonly sizeBands: readonly SizeBand[];
  readonly coats: readonly CoatFilter[];
  readonly hypoallergenic: readonly HypoallergenicOption[];
  readonly traitMinimums: { readonly [K in FilterableTrait]: number | null };
  /** Name order for sections and breeds: `true` is A–Z, `false` is Z–A. */
  readonly sortInAsc: boolean;
};

export const EMPTY_FILTERS: BreedFilters = {
  groupIds: [],
  sizeBands: [],
  coats: [],
  hypoallergenic: [],
  traitMinimums: { good_with_children: null, good_with_dogs: null, good_with_strangers: null },
  sortInAsc: true,
};

export function countActiveFilters(filters: BreedFilters): number {
  const traitCount = FILTERABLE_TRAITS.filter((t) => filters.traitMinimums[t] !== null).length;
  return (
    filters.groupIds.length +
    filters.sizeBands.length +
    filters.coats.length +
    filters.hypoallergenic.length +
    traitCount
  );
}

export function toggleValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

/** Splits a query into normalized tokens; every token must match. */
export function tokenizeQuery(query: string): string[] {
  return normalizeSearchText(query).split(/\s+/).filter(Boolean);
}

export function matchesQuery(breed: BreedSummary, tokens: readonly string[]): boolean {
  return tokens.every((token) => breed.searchText.includes(token));
}

function matchesCoat(breed: BreedSummary, coats: readonly CoatFilter[]): boolean {
  return coats.some((coat) =>
    coat === 'wire' ? breed.isWireCoat : breed.coatLength === coat,
  );
}

export function matchesFilters(breed: BreedSummary, filters: BreedFilters): boolean {
  if (filters.groupIds.length > 0 && (!breed.groupId || !filters.groupIds.includes(breed.groupId))) {
    return false;
  }
  if (filters.sizeBands.length > 0 && (!breed.sizeBand || !filters.sizeBands.includes(breed.sizeBand))) {
    return false;
  }
  if (filters.coats.length > 0 && !matchesCoat(breed, filters.coats)) return false;
  if (filters.hypoallergenic.length > 0) {
    if (breed.hypoallergenic === null) return false;
    if (!filters.hypoallergenic.includes(breed.hypoallergenic ? 'yes' : 'no')) return false;
  }
  for (const trait of FILTERABLE_TRAITS) {
    const minimum = filters.traitMinimums[trait];
    if (minimum === null) continue;
    const score = breed.filterTraits[trait];
    if (score === null || score < minimum) return false;
  }
  return true;
}

export function filterBreeds(
  breeds: readonly BreedSummary[],
  query: string,
  filters: BreedFilters,
): BreedSummary[] {
  const tokens = tokenizeQuery(query);
  return breeds.filter((breed) => matchesQuery(breed, tokens) && matchesFilters(breed, filters));
}
