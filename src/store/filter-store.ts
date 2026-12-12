/**
 * Search query and filter selections, shared by the list and the filter sheet.
 * Kept in memory only: filters are transient UI state, not user data.
 */
import { create } from 'zustand';

import type { CoatFilter, FilterableTrait, SizeBand } from '@/features/breeds/types';
import {
  EMPTY_FILTERS,
  toggleValue,
  type BreedFilters,
  type HypoallergenicOption,
} from '@/features/breeds/utils/filter-breeds';

type FilterState = {
  readonly query: string;
  readonly filters: BreedFilters;
  setQuery(query: string): void;
  toggleGroup(groupId: string): void;
  toggleSizeBand(band: SizeBand): void;
  toggleCoat(coat: CoatFilter): void;
  toggleHypoallergenic(option: HypoallergenicOption): void;
  setTraitMinimum(trait: FilterableTrait, minimum: number | null): void;
  resetFilters(): void;
  resetAll(): void;
};

export const useFilterStore = create<FilterState>()((set) => ({
  query: '',
  filters: EMPTY_FILTERS,
  setQuery: (query) => set({ query }),
  toggleGroup: (groupId) =>
    set((s) => ({ filters: { ...s.filters, groupIds: toggleValue(s.filters.groupIds, groupId) } })),
  toggleSizeBand: (band) =>
    set((s) => ({ filters: { ...s.filters, sizeBands: toggleValue(s.filters.sizeBands, band) } })),
  toggleCoat: (coat) =>
    set((s) => ({ filters: { ...s.filters, coats: toggleValue(s.filters.coats, coat) } })),
  toggleHypoallergenic: (option) =>
    set((s) => ({
      filters: { ...s.filters, hypoallergenic: toggleValue(s.filters.hypoallergenic, option) },
    })),
  setTraitMinimum: (trait, minimum) =>
    set((s) => ({
      filters: {
        ...s.filters,
        traitMinimums: { ...s.filters.traitMinimums, [trait]: minimum },
      },
    })),
  resetFilters: () => set({ filters: EMPTY_FILTERS }),
  resetAll: () => set({ filters: EMPTY_FILTERS, query: '' }),
}));
