/**
 * Search query and applied filter selections, shared by the list and the filter
 * modal. The modal edits a local draft and commits it with `setFilters`.
 * Kept in memory only: filters are transient UI state, not user data.
 */
import { create } from 'zustand';

import { EMPTY_FILTERS, type BreedFilters } from '@/features/breeds/utils/filter-breeds';

type FilterState = {
  readonly query: string;
  readonly filters: BreedFilters;
  setQuery(query: string): void;
  setFilters(filters: BreedFilters): void;
  resetAll(): void;
};

export const useFilterStore = create<FilterState>()((set) => ({
  query: '',
  filters: EMPTY_FILTERS,
  setQuery: (query) => set({ query }),
  setFilters: (filters) => set({ filters }),
  resetAll: () => set({ filters: EMPTY_FILTERS, query: '' }),
}));
