import { deriveGroupLabel, deriveSizeBand, normalizeSearchText } from '@/features/breeds/utils/summary';
import { parseBreedId } from '@/features/breeds/utils/breed-id';

const range = (min: number, max: number) => ({ min, max });
const none = { male: null, female: null };

describe('deriveSizeBand', () => {
  it.each([
    [range(4, 6), 'small'],
    [range(9, 12), 'medium'],
    [range(25, 30), 'large'],
    [range(54, 77), 'giant'],
  ] as const)('buckets average weight %o as %s', (weight, band) => {
    expect(deriveSizeBand({ male: weight, female: weight }, none)).toBe(band);
  });

  it('averages male and female midpoints', () => {
    // male 22.5, female 27.5 → 25 → large (boundary is inclusive of the upper band)
    expect(deriveSizeBand({ male: range(20, 25), female: range(25, 30) }, none)).toBe('large');
  });

  it('falls back to height when weight is missing, else null', () => {
    expect(deriveSizeBand(none, { male: range(70, 80), female: null })).toBe('giant');
    expect(deriveSizeBand(none, none)).toBeNull();
  });
});

describe('text helpers', () => {
  it('normalizes search text', () => {
    expect(normalizeSearchText('  Löwchen ')).toBe('lowchen');
  });

  it('derives group labels', () => {
    expect(deriveGroupLabel('Non-Sporting Group')).toBe('Non-Sporting');
    expect(deriveGroupLabel('Group')).toBe('Group');
  });
});

describe('parseBreedId', () => {
  it('accepts UUIDs and rejects anything else from route params', () => {
    expect(parseBreedId('036FEED0-da8a-42c9-ab9a-57449b530b13')).toBe('036feed0-da8a-42c9-ab9a-57449b530b13');
    expect(parseBreedId('../etc/passwd')).toBeNull();
    expect(parseBreedId(['036feed0-da8a-42c9-ab9a-57449b530b13'])).toBeNull();
    expect(parseBreedId(undefined)).toBeNull();
  });
});
