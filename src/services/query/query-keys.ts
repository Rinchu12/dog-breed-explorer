/**
 * Centralized TanStack Query keys. Every query in the app gets its key from
 * here, so invalidation and cache updates use one predictable hierarchy.
 */
export const queryKeys = {
  breeds: {
    all: ['breeds'] as const,
    /** The whole normalized catalogue (summaries + groups + sync metadata). */
    catalog: () => [...queryKeys.breeds.all, 'catalog'] as const,
    /** One breed's full record as stored locally (SQLite). */
    detail: (id: string) => [...queryKeys.breeds.all, 'detail', id] as const,
    /** Background `GET /breeds/:id` refresh of one breed. */
    detailRefresh: (id: string) => [...queryKeys.breeds.detail(id), 'refresh'] as const,
  },
} as const;
