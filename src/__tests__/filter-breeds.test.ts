import {
  EMPTY_FILTERS,
  countActiveFilters,
  filterBreeds,
  toggleValue,
  type BreedFilters,
} from '@/features/breeds/utils/filter-breeds';
import { UNGROUPED_SECTION_ID, buildBreedListModel } from '@/features/breeds/utils/list-items';

import { GROUPS, summary } from './fixtures/breeds';

const groupsById = Object.fromEntries(GROUPS.map((g) => [g.id, g]));

const collie = summary({ name: 'Border Collie', groupId: 'group-herding', weight: [14, 20], otherNames: ['Scottish Sheepdog'] });
const chihuahua = summary({ name: 'Chihuahua', groupId: 'group-toy', weight: [1, 3], coatLength: 'long', goodWithChildren: 2 });
const poodle = summary({ name: 'Toy Poodle', groupId: 'group-toy', weight: [2, 4], hypoallergenic: true, coatLength: 'medium', coatType: 'curly', goodWithChildren: 5 });
const terrier = summary({ name: 'Wire Fox Terrier', groupId: 'group-unknown', weight: [7, 9], coatLength: 'short', coatType: 'wire' });
const lowchen = summary({ name: 'Löwchen', groupId: 'group-toy', weight: [4, 8] });
const all = [collie, chihuahua, poodle, terrier, lowchen];

function names(filters: Partial<BreedFilters>, query = '') {
  return filterBreeds(all, query, { ...EMPTY_FILTERS, ...filters }).map((b) => b.name);
}

describe('search', () => {
  it('matches name and other names, case-insensitively', () => {
    expect(names({}, 'collie')).toEqual(['Border Collie']);
    expect(names({}, 'SHEEPDOG')).toEqual(['Border Collie']);
  });

  it('requires every token and ignores diacritics', () => {
    expect(names({}, 'toy pood')).toEqual(['Toy Poodle']);
    expect(names({}, 'lowchen')).toEqual(['Löwchen']);
    expect(names({}, '   ')).toHaveLength(all.length);
  });
});

describe('filters', () => {
  it('ORs within a category and ANDs across categories', () => {
    expect(names({ groupIds: ['group-toy'] })).toEqual(['Chihuahua', 'Toy Poodle', 'Löwchen']);
    expect(names({ groupIds: ['group-toy'], sizeBands: ['small'] })).toEqual(['Chihuahua', 'Toy Poodle', 'Löwchen']);
    expect(names({ groupIds: ['group-toy', 'group-herding'], sizeBands: ['medium'] })).toEqual(['Border Collie']);
  });

  it('treats "wire" as a coat type alongside lengths', () => {
    expect(names({ coats: ['wire'] })).toEqual(['Wire Fox Terrier']);
    expect(names({ coats: ['long', 'wire'] })).toEqual(['Chihuahua', 'Wire Fox Terrier']);
  });

  it('filters hypoallergenic yes/no', () => {
    expect(names({ hypoallergenic: ['yes'] })).toEqual(['Toy Poodle']);
    expect(names({ hypoallergenic: ['yes', 'no'] })).toHaveLength(all.length);
  });

  it('applies trait thresholds', () => {
    expect(names({ traitMinimums: { ...EMPTY_FILTERS.traitMinimums, good_with_children: 5 } })).toEqual(['Toy Poodle']);
  });

  it('counts active filters and toggles values', () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(
      countActiveFilters({
        ...EMPTY_FILTERS,
        coats: ['wire', 'long'],
        traitMinimums: { ...EMPTY_FILTERS.traitMinimums, good_with_dogs: 3 },
      }),
    ).toBe(3);
    expect(toggleValue(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleValue(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('buildBreedListModel', () => {
  it('groups breeds under sticky headers ordered by label, unknown groups last', () => {
    const model = buildBreedListModel(all, groupsById);
    const headers = model.items.filter((i) => i.kind === 'header');
    expect(headers.map((h) => (h.kind === 'header' ? h.groupId : null))).toEqual([
      'group-herding',
      'group-toy',
      UNGROUPED_SECTION_ID,
    ]);
    expect(model.stickyHeaderIndices).toEqual([0, 2, 6]);
    expect(model.breedCount).toBe(all.length);
    expect(model.items[model.stickyHeaderIndices[1]]).toMatchObject({ label: 'Toy', count: 3 });
  });

  it('returns no items for an empty result', () => {
    expect(buildBreedListModel([], groupsById)).toEqual({ items: [], stickyHeaderIndices: [], breedCount: 0 });
  });
});
