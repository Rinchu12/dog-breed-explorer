import type { BreedGroup, BreedSummary } from '../types';

export const UNGROUPED_SECTION_ID = '__ungrouped__';

export type BreedListItem =
  | {
      readonly kind: 'header';
      readonly key: string;
      readonly groupId: string;
      /** `null` for breeds whose group is unknown (label resolved in the UI). */
      readonly label: string | null;
      readonly count: number;
    }
  | { readonly kind: 'breed'; readonly key: string; readonly breed: BreedSummary };

export type BreedListModel = {
  readonly items: BreedListItem[];
  readonly stickyHeaderIndices: number[];
  readonly breedCount: number;
};

/**
 * Flattens breeds into `[header, row, row, header, …]` for a single virtualized
 * list (FlashList recycles headers and rows as separate item types). Sections
 * are ordered by group label; breeds with an unknown group go last.
 *
 * `breeds` must already be in A–Z name order. With `ascending` false, both the
 * sections and the breeds inside them are reversed (unknown group stays last).
 */
export function buildBreedListModel(
  breeds: readonly BreedSummary[],
  groupsById: Readonly<Record<string, BreedGroup>>,
  ascending = true,
): BreedListModel {
  const direction = ascending ? 1 : -1;
  const ordered = ascending ? breeds : [...breeds].reverse();
  const buckets = new Map<string, BreedSummary[]>();
  for (const breed of ordered) {
    const key = breed.groupId && groupsById[breed.groupId] ? breed.groupId : UNGROUPED_SECTION_ID;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(breed);
    else buckets.set(key, [breed]);
  }

  const sectionIds = [...buckets.keys()].sort((a, b) => {
    if (a === UNGROUPED_SECTION_ID) return 1;
    if (b === UNGROUPED_SECTION_ID) return -1;
    return direction * groupsById[a].label.localeCompare(groupsById[b].label);
  });

  const items: BreedListItem[] = [];
  const stickyHeaderIndices: number[] = [];
  for (const sectionId of sectionIds) {
    const sectionBreeds = buckets.get(sectionId) ?? [];
    stickyHeaderIndices.push(items.length);
    items.push({
      kind: 'header',
      key: `header:${sectionId}`,
      groupId: sectionId,
      label: sectionId === UNGROUPED_SECTION_ID ? null : groupsById[sectionId].label,
      count: sectionBreeds.length,
    });
    for (const breed of sectionBreeds) {
      items.push({ kind: 'breed', key: breed.id, breed });
    }
  }

  return { items, stickyHeaderIndices, breedCount: breeds.length };
}
