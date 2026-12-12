/**
 * App-wide service instances (real API + SQLite). Query option factories take
 * these as dependencies; tests pass fakes instead.
 */
import { env } from '@/config/env';
import { createDogApi } from '@/services/api/dog-api';
import { createHttpClient } from '@/services/api/http-client';
import { queryClient } from '@/services/query/query-client';
import { createSqliteBreedRepository } from '@/services/storage/breed-repository';

export const dogApi = createDogApi(
  createHttpClient({ baseUrl: env.dogApiBaseUrl, timeoutMs: env.requestTimeoutMs }),
);

export const breedRepository = createSqliteBreedRepository();

export const breedQueryDeps = {
  api: dogApi,
  repository: breedRepository,
  queryClient,
  now: () => Date.now(),
};
