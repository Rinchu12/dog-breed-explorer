import {
  InvalidResponseError,
  parseBreedPage,
  parseBreedResource,
  parseGroups,
  parseSingleBreed,
} from '@/services/api/parsers';

import { breedPage, rawBreed } from './fixtures/breeds';

describe('parseBreedResource', () => {
  it('normalizes a well-formed breed', () => {
    const detail = parseBreedResource(rawBreed({ name: '  Border Collie ', otherNames: ['Scottish Sheepdog'] }));
    expect(detail).not.toBeNull();
    expect(detail?.name).toBe('Border Collie');
    expect(detail?.groupId).toBe('group-herding');
    expect(detail?.lifeSpan).toEqual({ min: 10, max: 12 });
    expect(detail?.traits.energy).toBe(4);
    expect(detail?.exerciseMinutes).toBe(60);
    expect(detail?.otherNames).toEqual(['Scottish Sheepdog']);
  });

  it('lower-cases and de-duplicates temperament tags and colours', () => {
    const detail = parseBreedResource(rawBreed());
    expect(detail?.temperament).toEqual(['alert', 'loyal']);
    expect(detail?.coat.colors).toEqual(['black', 'tan']);
  });

  it('upper-cases kennel club codes', () => {
    expect(parseBreedResource(rawBreed())?.recognizedBy).toEqual(['AKC', 'FCI']);
  });

  it('turns the API’s empty objects into nulls instead of crashing', () => {
    // Shape observed live for "Bavarian Mountain Scent Hound".
    const raw = rawBreed();
    const attributes = raw.attributes as Record<string, unknown>;
    attributes.traits = {};
    attributes.coat = {};
    attributes.male_height = {};
    attributes.female_height = {};
    attributes.origin = { country: 'Germany' };

    const detail = parseBreedResource(raw);
    expect(detail).not.toBeNull();
    expect(detail?.traits.energy).toBeNull();
    expect(detail?.exerciseMinutes).toBeNull();
    expect(detail?.temperament).toEqual([]);
    expect(detail?.coat).toEqual({ type: null, length: null, colors: [] });
    expect(detail?.heightCm).toEqual({ male: null, female: null });
    expect(detail?.origin).toEqual({ era: null, region: null, country: 'Germany' });
  });

  it('keeps attribution but nulls empty authors and unsafe URLs', () => {
    const image = parseBreedResource(rawBreed())?.images[0];
    expect(image?.attribution.author).toBeNull();
    expect(image?.attribution.license).toBe('CC BY-SA 4.0');
    expect(image?.attribution.licenseUrl).toBe('https://creativecommons.org/licenses/by-sa/4.0');
    expect(image?.attribution.sourceUrl).toBeNull();
  });

  it('accepts the hairless coat length and rejects unknown ones', () => {
    expect(parseBreedResource(rawBreed({ coatLength: 'Hairless' }))?.coat.length).toBe('hairless');
    expect(parseBreedResource(rawBreed({ coatLength: 'fluffy' }))?.coat.length).toBeNull();
  });

  it('swaps inverted ranges and clamps trait scores', () => {
    const raw = rawBreed();
    const attributes = raw.attributes as Record<string, Record<string, unknown>>;
    attributes.life = { min: 15, max: 12 };
    attributes.traits.energy = 9;
    const detail = parseBreedResource(raw);
    expect(detail?.lifeSpan).toEqual({ min: 12, max: 15 });
    expect(detail?.traits.energy).toBe(5);
  });

  it('rejects records without an id or name', () => {
    expect(parseBreedResource({ attributes: { name: 'No id' } })).toBeNull();
    expect(parseBreedResource({ id: 'x', attributes: { name: '   ' } })).toBeNull();
    expect(parseBreedResource('not an object')).toBeNull();
    expect(parseBreedResource(null)).toBeNull();
  });
});

describe('parseBreedPage', () => {
  it('counts and skips invalid records while keeping raw resources', () => {
    const good = rawBreed();
    const page = parseBreedPage(breedPage([good, { id: 1 }, null], { current: 1, last: 6, records: 283 }));
    expect(page.records).toHaveLength(1);
    expect(page.records[0].raw).toBe(good);
    expect(page.invalidCount).toBe(2);
    expect(page.pagination).toEqual({ current: 1, last: 6, records: 283 });
  });

  it('throws on a body without a data array', () => {
    expect(() => parseBreedPage({ errors: [] })).toThrow(InvalidResponseError);
  });
});

describe('parseSingleBreed', () => {
  it('unwraps the JSON:API data envelope', () => {
    const raw = rawBreed({ name: 'Akita' });
    expect(parseSingleBreed({ data: raw }).detail.name).toBe('Akita');
  });

  it('throws when the breed is invalid', () => {
    expect(() => parseSingleBreed({ data: {} })).toThrow(InvalidResponseError);
  });
});

describe('parseGroups', () => {
  it('derives short labels from group names', () => {
    const groups = parseGroups({
      data: [
        { id: 'a', attributes: { name: 'Herding Group' } },
        { id: 'b', attributes: { name: 'Miscellaneous Class' } },
        { id: 'c', attributes: { name: 'Foundation Stock Service' } },
        { id: 'd', attributes: {} },
      ],
    });
    expect(groups.map((g) => g.label)).toEqual(['Herding', 'Miscellaneous', 'Foundation Stock Service']);
  });
});
