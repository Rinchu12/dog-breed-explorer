/**
 * Builders for API-shaped fixtures. Shapes mirror real Dog API v2 responses,
 * including the messy cases observed live (empty objects, mixed casing).
 */
import type { BreedGroup, BreedSummary } from '@/features/breeds/types';
import { toBreedSummary } from '@/features/breeds/utils/summary';
import { parseBreedResource } from '@/services/api/parsers';

let counter = 0;

export function fakeUuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

export type RawBreedOptions = {
  id?: string;
  name?: string;
  groupId?: string;
  weight?: [number, number];
  hypoallergenic?: boolean;
  coatLength?: string;
  coatType?: string;
  goodWithChildren?: number;
  otherNames?: string[];
};

export function rawBreed(options: RawBreedOptions = {}): Record<string, unknown> {
  counter += 1;
  const id = options.id ?? fakeUuid(counter);
  const [wMin, wMax] = options.weight ?? [20, 30];
  return {
    id,
    type: 'breed',
    attributes: {
      name: options.name ?? `Breed ${counter}`,
      description: 'A good dog.',
      life: { min: 10, max: 12 },
      male_weight: { min: wMin, max: wMax },
      female_weight: { min: wMin, max: wMax },
      hypoallergenic: options.hypoallergenic ?? false,
      male_height: { min: 50, max: 60 },
      female_height: { min: 48, max: 58 },
      origin: { era: '19th century', region: 'Yorkshire', country: 'England' },
      coat: {
        type: options.coatType ?? 'double',
        colors: ['black', 'Tan'],
        length: options.coatLength ?? 'short',
      },
      traits: {
        energy: 4,
        barking: 3,
        drooling: 1,
        grooming: 2,
        shedding: 3,
        temperament: ['Alert', 'alert', 'Loyal'],
        trainability: 4,
        good_with_dogs: 3,
        exercise_minutes: 60,
        apartment_friendly: 2,
        good_with_children: options.goodWithChildren ?? 4,
        good_with_strangers: 3,
      },
      other_names: options.otherNames ?? [],
      recognized_by: ['AKC', 'fci'],
      sources: [],
      images: [
        {
          id: `img-${id}`,
          url: 'https://images.dogapi.dog/original',
          thumb: `https://images.dogapi.dog/thumb-${id}`,
          medium: `https://images.dogapi.dog/medium-${id}`,
          large: `https://images.dogapi.dog/large-${id}`,
          attribution: {
            author: '',
            license: 'CC BY-SA 4.0',
            license_url: 'https://creativecommons.org/licenses/by-sa/4.0',
            source: 'wikimedia_commons',
            source_url: 'javascript:alert(1)',
          },
        },
      ],
    },
    relationships: { group: { data: { id: options.groupId ?? 'group-herding', type: 'group' } } },
  };
}

export function summary(options: RawBreedOptions = {}): BreedSummary {
  const detail = parseBreedResource(rawBreed(options));
  if (!detail) throw new Error('fixture failed to parse');
  return toBreedSummary(detail);
}

export const GROUPS: BreedGroup[] = [
  { id: 'group-herding', name: 'Herding Group', label: 'Herding' },
  { id: 'group-toy', name: 'Toy Group', label: 'Toy' },
  { id: 'group-misc', name: 'Miscellaneous Class', label: 'Miscellaneous' },
];

export function breedPage(
  breeds: unknown[],
  pagination: { current: number; last?: number; records: number },
): Record<string, unknown> {
  return { data: breeds, meta: { pagination }, links: {} };
}
