import { useState } from "react";

import { useFilterStore } from "@/store/filter-store";

import type { CoatFilter, FilterableTrait, SizeBand } from "../types";
import {
  EMPTY_FILTERS,
  toggleValue,
  type BreedFilters,
  type HypoallergenicOption,
} from "../utils/filter-breeds";

export type FilterDraft = {
  readonly draft: BreedFilters;
  toggleGroup(groupId: string): void;
  toggleSizeBand(band: SizeBand): void;
  toggleCoat(coat: CoatFilter): void;
  toggleHypoallergenic(option: HypoallergenicOption): void;
  setTraitMinimum(trait: FilterableTrait, minimum: number | null): void;
  toggleSort: (asc: boolean) => void;
  reset(): void;
  /** Writes the draft to the shared filter store, which re-filters the list. */
  apply(): void;
};

/**
 * Local, uncommitted copy of the filters for the filter modal. The list only
 * changes when `apply()` is called; closing the modal without it discards edits.
 */
export function useFilterDraft(): FilterDraft {
  const [draft, setDraft] = useState<BreedFilters>(
    () => useFilterStore.getState().filters,
  );
  const setFilters = useFilterStore((s) => s.setFilters);

  return {
    draft,
    toggleGroup: (groupId) =>
      setDraft((d) => ({ ...d, groupIds: toggleValue(d.groupIds, groupId) })),
    toggleSizeBand: (band) =>
      setDraft((d) => ({ ...d, sizeBands: toggleValue(d.sizeBands, band) })),
    toggleCoat: (coat) =>
      setDraft((d) => ({ ...d, coats: toggleValue(d.coats, coat) })),
    toggleHypoallergenic: (option) =>
      setDraft((d) => ({
        ...d,
        hypoallergenic: toggleValue(d.hypoallergenic, option),
      })),
    setTraitMinimum: (trait, minimum) =>
      setDraft((d) => ({
        ...d,
        traitMinimums: { ...d.traitMinimums, [trait]: minimum },
      })),
    toggleSort: (option) => setDraft((d) => ({ ...d, sortInAsc: option })),
    reset: () => setDraft(EMPTY_FILTERS),
    apply: () => setFilters(draft),
  };
}
