/**
 * Runtime validation + normalization of Dog API v2 (JSON:API) responses.
 *
 * The source data is messy in practice (observed against the live API):
 * - missing values are sent as empty objects (`traits: {}`, `coat: {}`, `male_height: {}`)
 * - temperament tags mix casing ("Alert" and "alert")
 * - image attribution authors can be empty strings
 * - coat length includes `hairless`; "wire" is a coat *type*
 * Records without an id or name are dropped and counted, never crash the sync.
 */
import {
  COAT_LENGTHS,
  type BreedDetail,
  type BreedGroup,
  type BreedImage,
  type Range,
  type ScoredTraitKey,
  type TraitScores,
} from '@/features/breeds/types';
import { deriveGroupLabel } from '@/features/breeds/utils/summary';
import {
  isOneOf,
  isRecord,
  isSafeHttpUrl,
  readArray,
  readBoolean,
  readNumber,
  readRecord,
  readString,
  readStringArray,
} from '@/utils/guards';

export type Pagination = {
  readonly current: number | null;
  readonly last: number | null;
  readonly records: number | null;
};

/** A parsed breed plus the raw resource it came from (persisted for re-validation). */
export type BreedRecord = {
  readonly detail: BreedDetail;
  readonly raw: unknown;
};

export type BreedPageResult = {
  readonly records: BreedRecord[];
  readonly invalidCount: number;
  readonly pagination: Pagination;
};

export class InvalidResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidResponseError';
  }
}

function parseRange(source: unknown, key: string): Range | null {
  const range = readRecord(source, key);
  const min = readNumber(range, 'min');
  const max = readNumber(range, 'max');
  if (min === null && max === null) return null;
  const low = min ?? max ?? 0;
  const high = max ?? min ?? 0;
  // Guard against inverted ranges in the source data.
  return low <= high ? { min: low, max: high } : { min: high, max: low };
}

function parseTraitScore(traits: unknown, key: ScoredTraitKey): number | null {
  const value = readNumber(traits, key);
  if (value === null) return null;
  return Math.min(5, Math.max(0, Math.round(value)));
}

function normalizeTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map((tag) => tag.toLowerCase()))];
}

function parseImage(raw: unknown): BreedImage | null {
  const id = readString(raw, 'id');
  const thumb = readString(raw, 'thumb');
  const medium = readString(raw, 'medium') ?? readString(raw, 'url');
  const large = readString(raw, 'large') ?? medium;
  if (!id || !isSafeHttpUrl(thumb) || !isSafeHttpUrl(medium) || !isSafeHttpUrl(large)) return null;
  const attribution = readRecord(raw, 'attribution');
  const licenseUrl = readString(attribution, 'license_url');
  const sourceUrl = readString(attribution, 'source_url');
  return {
    id,
    thumb,
    medium,
    large,
    attribution: {
      author: readString(attribution, 'author'),
      license: readString(attribution, 'license'),
      licenseUrl: isSafeHttpUrl(licenseUrl) ? licenseUrl : null,
      source: readString(attribution, 'source'),
      sourceUrl: isSafeHttpUrl(sourceUrl) ? sourceUrl : null,
    },
  };
}

export function parseBreedResource(raw: unknown): BreedDetail | null {
  const id = readString(raw, 'id');
  const attributes = readRecord(raw, 'attributes');
  const name = readString(attributes, 'name');
  if (!id || !name) return null;

  const traitsRaw = readRecord(attributes, 'traits');
  const score = (key: ScoredTraitKey) => parseTraitScore(traitsRaw, key);
  const traits: TraitScores = {
    energy: score('energy'),
    barking: score('barking'),
    drooling: score('drooling'),
    grooming: score('grooming'),
    shedding: score('shedding'),
    trainability: score('trainability'),
    good_with_dogs: score('good_with_dogs'),
    apartment_friendly: score('apartment_friendly'),
    good_with_children: score('good_with_children'),
    good_with_strangers: score('good_with_strangers'),
  };

  const coat = readRecord(attributes, 'coat');
  const coatLength = readString(coat, 'length')?.toLowerCase();
  const origin = readRecord(attributes, 'origin');
  const groupData = readRecord(readRecord(readRecord(raw, 'relationships'), 'group'), 'data');

  const images: BreedImage[] = [];
  const seenImageIds = new Set<string>();
  for (const item of readArray(attributes, 'images')) {
    const image = parseImage(item);
    if (image && !seenImageIds.has(image.id)) {
      seenImageIds.add(image.id);
      images.push(image);
    }
  }

  const exercise = readNumber(traitsRaw, 'exercise_minutes');

  return {
    id,
    name,
    groupId: readString(groupData, 'id'),
    description: readString(attributes, 'description'),
    lifeSpan: parseRange(attributes, 'life'),
    weightKg: {
      male: parseRange(attributes, 'male_weight'),
      female: parseRange(attributes, 'female_weight'),
    },
    heightCm: {
      male: parseRange(attributes, 'male_height'),
      female: parseRange(attributes, 'female_height'),
    },
    origin: {
      era: readString(origin, 'era'),
      region: readString(origin, 'region'),
      country: readString(origin, 'country'),
    },
    coat: {
      type: readString(coat, 'type')?.toLowerCase() ?? null,
      length: isOneOf(COAT_LENGTHS, coatLength) ? coatLength : null,
      colors: normalizeTags(readStringArray(coat, 'colors')),
    },
    hypoallergenic: readBoolean(attributes, 'hypoallergenic'),
    traits,
    exerciseMinutes: exercise !== null && exercise >= 0 ? exercise : null,
    temperament: normalizeTags(readStringArray(traitsRaw, 'temperament')),
    otherNames: [...new Set(readStringArray(attributes, 'other_names'))],
    recognizedBy: [...new Set(readStringArray(attributes, 'recognized_by').map((c) => c.toUpperCase()))],
    images,
  };
}

function parsePagination(body: unknown): Pagination {
  const pagination = readRecord(readRecord(body, 'meta'), 'pagination');
  return {
    current: readNumber(pagination, 'current'),
    last: readNumber(pagination, 'last'),
    records: readNumber(pagination, 'records'),
  };
}

export function parseBreedPage(body: unknown): BreedPageResult {
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw new InvalidResponseError('Breed page is missing a data array');
  }
  const records: BreedRecord[] = [];
  let invalidCount = 0;
  for (const item of body.data) {
    const detail = parseBreedResource(item);
    if (detail) records.push({ detail, raw: item });
    else invalidCount += 1;
  }
  return { records, invalidCount, pagination: parsePagination(body) };
}

export function parseSingleBreed(body: unknown): BreedRecord {
  const raw = readRecord(body, 'data');
  const detail = parseBreedResource(raw);
  if (!detail) throw new InvalidResponseError('Breed response is missing required fields');
  return { detail, raw };
}

export function parseGroups(body: unknown): BreedGroup[] {
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw new InvalidResponseError('Groups response is missing a data array');
  }
  const groups: BreedGroup[] = [];
  for (const item of body.data) {
    const id = readString(item, 'id');
    const name = readString(readRecord(item, 'attributes'), 'name');
    if (id && name) groups.push({ id, name, label: deriveGroupLabel(name) });
  }
  return groups;
}
