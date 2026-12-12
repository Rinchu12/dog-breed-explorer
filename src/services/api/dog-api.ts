/**
 * Dog API v2 endpoints, including assembling the paginated breed list into a
 * single de-duplicated dataset.
 */
import type { BreedGroup } from '@/features/breeds/types';

import { HttpError, type HttpClient } from './http-client';
import {
  parseBreedPage,
  parseGroups,
  parseSingleBreed,
  type BreedPageResult,
  type BreedRecord,
} from './parsers';

/** The API defaults to 30 per page; 48 gives the documented 6 pages for 283 breeds. */
export const BREEDS_PAGE_SIZE = 48;
/** Defensive cap in case the server reports a nonsensical page count. */
const MAX_PAGES = 50;
const DEFAULT_PAGE_CONCURRENCY = 3;

export type PageProgress = {
  readonly page: number;
  readonly totalPages: number;
  readonly records: readonly BreedRecord[];
};

export type FetchAllBreedsResult = {
  /** Merged, de-duplicated breeds in API order. */
  readonly records: BreedRecord[];
  readonly totalPages: number;
  readonly failedPages: number[];
  readonly invalidCount: number;
  readonly expectedRecords: number | null;
  /** True only when every page loaded and the record count adds up. */
  readonly complete: boolean;
};

export type FetchAllBreedsOptions = {
  readonly signal?: AbortSignal;
  readonly concurrency?: number;
  readonly onPage?: (progress: PageProgress) => void;
};

export type DogApi = {
  fetchGroups(signal?: AbortSignal): Promise<BreedGroup[]>;
  fetchBreed(id: string, signal?: AbortSignal): Promise<BreedRecord>;
  fetchBreedPage(page: number, signal?: AbortSignal): Promise<BreedPageResult>;
  fetchAllBreeds(options?: FetchAllBreedsOptions): Promise<FetchAllBreedsResult>;
};

export function breedsPagePath(page: number): string {
  return `/breeds?page[number]=${page}&page[size]=${BREEDS_PAGE_SIZE}`;
}

function resolveTotalPages(page: BreedPageResult): number {
  const { last, records } = page.pagination;
  const fromRecords = records !== null ? Math.ceil(records / BREEDS_PAGE_SIZE) : null;
  const total = last ?? fromRecords ?? 1;
  return Math.min(MAX_PAGES, Math.max(1, Math.floor(total)));
}

/** Runs `task` for every item with at most `limit` in flight. */
async function runPool<T>(items: readonly T[], limit: number, task: (item: T) => Promise<void>) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor];
      cursor += 1;
      await task(item);
    }
  });
  await Promise.all(workers);
}

export function createDogApi(http: Pick<HttpClient, 'get'>): DogApi {
  const fetchBreedPage = async (page: number, signal?: AbortSignal) =>
    parseBreedPage(await http.get(breedsPagePath(page), { signal }));

  return {
    async fetchGroups(signal) {
      return parseGroups(await http.get('/groups', { signal }));
    },

    async fetchBreed(id, signal) {
      return parseSingleBreed(await http.get(`/breeds/${encodeURIComponent(id)}`, { signal }));
    },

    fetchBreedPage,

    async fetchAllBreeds(options = {}) {
      const { signal, onPage } = options;
      // Page 1 tells us how many pages exist; if it fails there is nothing to merge.
      const first = await fetchBreedPage(1, signal);
      const totalPages = resolveTotalPages(first);
      onPage?.({ page: 1, totalPages, records: first.records });

      const pages = new Map<number, BreedPageResult>([[1, first]]);
      const failedPages: number[] = [];
      const remaining = Array.from({ length: totalPages - 1 }, (_, index) => index + 2);

      await runPool(remaining, options.concurrency ?? DEFAULT_PAGE_CONCURRENCY, async (page) => {
        try {
          const result = await fetchBreedPage(page, signal);
          pages.set(page, result);
          onPage?.({ page, totalPages, records: result.records });
        } catch (error) {
          if (error instanceof HttpError && error.kind === 'aborted') throw error;
          failedPages.push(page);
        }
      });

      // Merge in page order; de-duplicate by id because offset pagination can
      // repeat a record if the dataset shifts between page requests.
      const merged = new Map<string, BreedRecord>();
      let invalidCount = 0;
      for (let page = 1; page <= totalPages; page += 1) {
        const result = pages.get(page);
        if (!result) continue;
        invalidCount += result.invalidCount;
        for (const record of result.records) {
          if (!merged.has(record.detail.id)) merged.set(record.detail.id, record);
        }
      }

      const expectedRecords = first.pagination.records;
      const countsMatch =
        expectedRecords === null || merged.size + invalidCount >= expectedRecords;

      return {
        records: [...merged.values()],
        totalPages,
        failedPages: failedPages.sort((a, b) => a - b),
        invalidCount,
        expectedRecords,
        complete: failedPages.length === 0 && countsMatch,
      };
    },
  };
}
