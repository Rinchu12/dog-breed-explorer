import { useMemo } from 'react';

import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useFilterStore } from '@/store/filter-store';

import { filterBreeds, type BreedFilters } from '../utils/filter-breeds';
import { buildBreedListModel, type BreedListModel } from '../utils/list-items';
import { useCatalogQuery } from './use-catalog-query';

export const SEARCH_DEBOUNCE_MS = 250;

/**
 * Derives the flattened, grouped list from the catalogue query (server state)
 * plus the current debounced search and filters (client state). Filtering 283
 * summaries takes about 1 ms and is memoized on its inputs.
 */
export function useBreedListModel(): BreedListModel {
  const { catalog } = useCatalogQuery();
  const query = useFilterStore((s) => s.query);
  const filters = useFilterStore((s) => s.filters);
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

  return useMemo(() => {
    const summaries = catalog.breedIds.map((id) => catalog.breedsById[id]);
    return buildBreedListModel(
      filterBreeds(summaries, debouncedQuery, filters),
      catalog.groupsById,
      filters.sortInAsc,
    );
  }, [catalog, debouncedQuery, filters]);
}

/** How many breeds the given (possibly not yet applied) filters would show with the current search. */
export function useFilteredBreedCount(filters: BreedFilters): number {
  const { catalog } = useCatalogQuery();
  const query = useFilterStore((s) => s.query);

  return useMemo(() => {
    const summaries = catalog.breedIds.map((id) => catalog.breedsById[id]);
    return filterBreeds(summaries, query, filters).length;
  }, [catalog, query, filters]);
}
