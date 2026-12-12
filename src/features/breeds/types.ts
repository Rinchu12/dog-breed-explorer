/**
 * Domain model for breeds and groups. These types describe *normalized* data:
 * the API's empty objects, missing fields and inconsistent casing are resolved
 * by the parsers before anything reaches this shape.
 */

export type Range = { readonly min: number; readonly max: number };

export const SIZE_BANDS = ['small', 'medium', 'large', 'giant'] as const;
export type SizeBand = (typeof SIZE_BANDS)[number];

/** Coat lengths reported by the API (`hairless` is a real API value). */
export const COAT_LENGTHS = ['short', 'medium', 'long', 'hairless'] as const;
export type CoatLength = (typeof COAT_LENGTHS)[number];

/**
 * Coat filter options. `wire` is a coat *type* in the API, not a length, but users
 * think of it alongside lengths, so the filter combines both dimensions.
 */
export const COAT_FILTERS = ['short', 'medium', 'long', 'wire', 'hairless'] as const;
export type CoatFilter = (typeof COAT_FILTERS)[number];

/** The ten 1–5 scored traits. `exercise_minutes` is separate because it is in minutes. */
export const SCORED_TRAIT_KEYS = [
  'energy',
  'barking',
  'drooling',
  'grooming',
  'shedding',
  'trainability',
  'good_with_dogs',
  'apartment_friendly',
  'good_with_children',
  'good_with_strangers',
] as const;
export type ScoredTraitKey = (typeof SCORED_TRAIT_KEYS)[number];
export type TraitScores = { readonly [K in ScoredTraitKey]: number | null };

export const FILTERABLE_TRAITS = [
  'good_with_children',
  'good_with_dogs',
  'good_with_strangers',
] as const satisfies readonly ScoredTraitKey[];
export type FilterableTrait = (typeof FILTERABLE_TRAITS)[number];

export const TRAIT_SCORE_MAX = 5;

export type ImageAttribution = {
  readonly author: string | null;
  readonly license: string | null;
  readonly licenseUrl: string | null;
  readonly source: string | null;
  readonly sourceUrl: string | null;
};

export type BreedImage = {
  readonly id: string;
  readonly thumb: string;
  readonly medium: string;
  readonly large: string;
  readonly attribution: ImageAttribution;
};

export type Origin = {
  readonly era: string | null;
  readonly region: string | null;
  readonly country: string | null;
};

export type SexRanges = { readonly male: Range | null; readonly female: Range | null };

/** Full breed record — used only by the detail screen. */
export type BreedDetail = {
  readonly id: string;
  readonly name: string;
  readonly groupId: string | null;
  readonly description: string | null;
  readonly lifeSpan: Range | null;
  readonly weightKg: SexRanges;
  readonly heightCm: SexRanges;
  readonly origin: Origin;
  readonly coat: {
    readonly type: string | null;
    readonly length: CoatLength | null;
    readonly colors: readonly string[];
  };
  readonly hypoallergenic: boolean | null;
  readonly traits: TraitScores;
  readonly exerciseMinutes: number | null;
  /** Lower-cased and de-duplicated. */
  readonly temperament: readonly string[];
  readonly otherNames: readonly string[];
  readonly recognizedBy: readonly string[];
  readonly images: readonly BreedImage[];
};

/**
 * Slim projection rendered by list rows and used by search/filters.
 * Keeping heavy nested data (description, images[], sources) out of this type is
 * the main lever for list performance — see docs/DECISIONS.md.
 */
export type BreedSummary = {
  readonly id: string;
  readonly name: string;
  readonly groupId: string | null;
  readonly otherNames: readonly string[];
  /** Pre-normalized haystack for search (lower-case, diacritics removed). */
  readonly searchText: string;
  readonly sizeBand: SizeBand | null;
  readonly coatLength: CoatLength | null;
  readonly isWireCoat: boolean;
  readonly hypoallergenic: boolean | null;
  readonly lifeSpan: Range | null;
  readonly filterTraits: { readonly [K in FilterableTrait]: number | null };
  readonly thumbUrl: string | null;
};

export type BreedGroup = {
  readonly id: string;
  /** Raw API name, e.g. "Herding Group". */
  readonly name: string;
  /** Display label with the redundant suffix removed, e.g. "Herding". */
  readonly label: string;
};
