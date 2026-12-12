/** Display labels for breed attributes shared by the list, filters and detail screens. */
import type { CoatFilter, ScoredTraitKey, SizeBand } from './types';

export const TRAIT_LABELS: Readonly<Record<ScoredTraitKey, string>> = {
  energy: 'Energy',
  barking: 'Barking',
  drooling: 'Drooling',
  grooming: 'Grooming needs',
  shedding: 'Shedding',
  trainability: 'Trainability',
  good_with_dogs: 'Good with dogs',
  apartment_friendly: 'Apartment friendly',
  good_with_children: 'Good with children',
  good_with_strangers: 'Good with strangers',
};

export const EXERCISE_LABEL = 'Daily exercise';

export const SIZE_BAND_LABELS: Readonly<Record<SizeBand, string>> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  giant: 'Giant',
};

export const COAT_LABELS: Readonly<Record<CoatFilter, string>> = {
  short: 'Short coat',
  medium: 'Medium coat',
  long: 'Long coat',
  wire: 'Wire coat',
  hairless: 'Hairless',
};
