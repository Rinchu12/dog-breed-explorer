import type { BreedDetail, BreedSummary, Range, SexRanges, SizeBand } from '../types';

/** Upper bounds (exclusive) of each band, by average adult weight in kg. */
export const SIZE_BAND_WEIGHT_LIMITS_KG = { small: 10, medium: 25, large: 45 } as const;
/** Fallback when weight is missing, by average shoulder height in cm. */
export const SIZE_BAND_HEIGHT_LIMITS_CM = { small: 35, medium: 50, large: 65 } as const;

function midpoint(range: Range): number {
  return (range.min + range.max) / 2;
}

function averageMidpoint(ranges: SexRanges): number | null {
  const values = [ranges.male, ranges.female].filter((r): r is Range => r !== null).map(midpoint);
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function bandFor(value: number, limits: { small: number; medium: number; large: number }): SizeBand {
  if (value < limits.small) return 'small';
  if (value < limits.medium) return 'medium';
  if (value < limits.large) return 'large';
  return 'giant';
}

/**
 * Size bucket from the average of male and female weight midpoints; falls back to
 * height for breeds without weight data. Returns `null` when neither is known.
 */
export function deriveSizeBand(weightKg: SexRanges, heightCm: SexRanges): SizeBand | null {
  const weight = averageMidpoint(weightKg);
  if (weight !== null) return bandFor(weight, SIZE_BAND_WEIGHT_LIMITS_KG);
  const height = averageMidpoint(heightCm);
  if (height !== null) return bandFor(height, SIZE_BAND_HEIGHT_LIMITS_CM);
  return null;
}

/** Lower-case and strip diacritics so "Löwchen" matches "lowchen". */
export function normalizeSearchText(value: string): string {
  const lower = value.toLowerCase();
  const decomposed = typeof lower.normalize === 'function' ? lower.normalize('NFD') : lower;
  return decomposed.replace(/[̀-ͯ]/g, '').trim();
}

/** "Herding Group" → "Herding", "Miscellaneous Class" → "Miscellaneous". */
export function deriveGroupLabel(name: string): string {
  const stripped = name.replace(/\s+(group|class)$/i, '').trim();
  return stripped.length > 0 ? stripped : name;
}

export function toBreedSummary(detail: BreedDetail): BreedSummary {
  return {
    id: detail.id,
    name: detail.name,
    groupId: detail.groupId,
    otherNames: detail.otherNames,
    searchText: normalizeSearchText([detail.name, ...detail.otherNames].join('\n')),
    sizeBand: deriveSizeBand(detail.weightKg, detail.heightCm),
    coatLength: detail.coat.length,
    isWireCoat: detail.coat.type?.toLowerCase() === 'wire',
    hypoallergenic: detail.hypoallergenic,
    lifeSpan: detail.lifeSpan,
    filterTraits: {
      good_with_children: detail.traits.good_with_children,
      good_with_dogs: detail.traits.good_with_dogs,
      good_with_strangers: detail.traits.good_with_strangers,
    },
    thumbUrl: detail.images[0]?.thumb ?? null,
  };
}
