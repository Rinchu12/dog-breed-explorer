import { BREEDS_PAGE_SIZE, breedsPagePath, createDogApi } from '@/services/api/dog-api';
import { HttpError, type HttpClient } from '@/services/api/http-client';

import { breedPage, rawBreed } from './fixtures/breeds';

const TOTAL_RECORDS = 283;
const TOTAL_PAGES = Math.ceil(TOTAL_RECORDS / BREEDS_PAGE_SIZE);

function pageOfBreeds(page: number) {
  const start = (page - 1) * BREEDS_PAGE_SIZE;
  const size = Math.min(BREEDS_PAGE_SIZE, TOTAL_RECORDS - start);
  return Array.from({ length: size }, (_, i) => rawBreed({ name: `Breed ${start + i}` }));
}

function fakeHttp(handler: (path: string) => unknown): Pick<HttpClient, 'get'> & { paths: string[] } {
  const paths: string[] = [];
  return {
    paths,
    async get(path) {
      paths.push(path);
      const result = handler(path);
      if (result instanceof Error) throw result;
      return result;
    },
  };
}

function pageNumber(path: string): number {
  const match = /page\[number\]=(\d+)/.exec(path);
  return match ? Number(match[1]) : NaN;
}

describe('fetchAllBreeds', () => {
  const pages = Array.from({ length: TOTAL_PAGES }, (_, i) => pageOfBreeds(i + 1));

  it('requests 48 per page, fetches all 6 pages and merges 283 breeds in order', async () => {
    const http = fakeHttp((path) => {
      const n = pageNumber(path);
      return breedPage(pages[n - 1], { current: n, last: TOTAL_PAGES, records: TOTAL_RECORDS });
    });
    const progress: number[] = [];
    const result = await createDogApi(http).fetchAllBreeds({ onPage: (p) => progress.push(p.page) });

    expect(TOTAL_PAGES).toBe(6);
    expect(http.paths).toContain(breedsPagePath(1));
    expect(http.paths.every((p) => p.includes(`page[size]=${BREEDS_PAGE_SIZE}`))).toBe(true);
    expect(http.paths).toHaveLength(6);
    expect(result.records).toHaveLength(TOTAL_RECORDS);
    expect(result.records[0].detail.name).toBe('Breed 0');
    expect(result.records[TOTAL_RECORDS - 1].detail.name).toBe(`Breed ${TOTAL_RECORDS - 1}`);
    expect(result.complete).toBe(true);
    expect(progress.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('de-duplicates breeds repeated across pages (offset pagination drift)', async () => {
    const http = fakeHttp((path) => {
      const n = pageNumber(path);
      // Page 2 repeats the last record of page 1.
      const data = n === 2 ? [pages[0][BREEDS_PAGE_SIZE - 1], ...pages[1]] : pages[n - 1];
      return breedPage(data, { current: n, last: TOTAL_PAGES, records: TOTAL_RECORDS });
    });
    const result = await createDogApi(http).fetchAllBreeds();
    expect(result.records).toHaveLength(TOTAL_RECORDS);
    expect(new Set(result.records.map((r) => r.detail.id)).size).toBe(TOTAL_RECORDS);
  });

  it('reports failed pages as a partial result instead of throwing', async () => {
    const http = fakeHttp((path) => {
      const n = pageNumber(path);
      if (n === 3 || n === 5) return new HttpError('server', 'boom', 503);
      return breedPage(pages[n - 1], { current: n, last: TOTAL_PAGES, records: TOTAL_RECORDS });
    });
    const result = await createDogApi(http).fetchAllBreeds();
    expect(result.complete).toBe(false);
    expect(result.failedPages).toEqual([3, 5]);
    expect(result.records).toHaveLength(TOTAL_RECORDS - 2 * BREEDS_PAGE_SIZE);
  });

  it('throws when the first page fails (page count unknown)', async () => {
    const http = fakeHttp(() => new HttpError('network', 'offline'));
    await expect(createDogApi(http).fetchAllBreeds()).rejects.toMatchObject({ kind: 'network' });
  });

  it('falls back to the record count when the last page is not reported', async () => {
    const http = fakeHttp((path) => {
      const n = pageNumber(path);
      return breedPage(pages[n - 1], { current: n, records: TOTAL_RECORDS });
    });
    const result = await createDogApi(http).fetchAllBreeds();
    expect(result.totalPages).toBe(6);
    expect(result.complete).toBe(true);
  });

  it('marks the result incomplete when fewer records arrive than announced', async () => {
    const http = fakeHttp((path) => {
      const n = pageNumber(path);
      const data = n === 6 ? pages[5].slice(1) : pages[n - 1];
      return breedPage(data, { current: n, last: TOTAL_PAGES, records: TOTAL_RECORDS });
    });
    const result = await createDogApi(http).fetchAllBreeds();
    expect(result.failedPages).toEqual([]);
    expect(result.complete).toBe(false);
  });
});

describe('fetchBreed', () => {
  it('encodes the id into the path', async () => {
    const raw = rawBreed({ name: 'Akita' });
    const http = fakeHttp(() => ({ data: raw }));
    const record = await createDogApi(http).fetchBreed('a/b');
    expect(http.paths).toEqual(['/breeds/a%2Fb']);
    expect(record.detail.name).toBe('Akita');
  });
});
