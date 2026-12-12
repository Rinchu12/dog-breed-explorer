# Architecture

## Overview

The app is offline-first. **SQLite is the source of truth.** The TanStack Query
cache is the fast, render-friendly view of it, and the network is only a way to
refresh SQLite. Zustand holds client state only (search, filters, sync progress).
Screens never call the API directly.

```mermaid
flowchart LR
  subgraph Network
    API[(Dog API v2)]
    IMG[(images.dogapi.dog)]
  end

  subgraph Services
    HTTP[http-client<br/>timeout · abort · backoff]
    DOGAPI[dog-api<br/>6 pages × 48 · merge · dedupe]
    PARSE[parsers<br/>unknown → domain]
    SYNC[catalog-sync<br/>partial-failure policy]
    REPO[breed-repository]
    ICACHE[image-cache<br/>LRU · size budget]
  end

  subgraph Storage
    DB[(SQLite<br/>breeds · groups · sync_state · image_cache)]
    FS[(Paths.cache/breed-images)]
  end

  subgraph Server state - TanStack Query
    CAT[catalog query<br/>breedsById · groupsById · meta]
    DQ[detail queries<br/>local + refresh]
    MGR[onlineManager · focusManager]
  end

  subgraph Client state - Zustand
    FIL[filter store]
    PROG[sync-progress store]
  end

  subgraph UI
    LIST[Breed list<br/>FlashList · sticky groups]
    FILT[Filter sheet]
    DET[Breed detail<br/>Overview · Traits · Gallery]
  end

  API --> HTTP --> DOGAPI --> PARSE --> SYNC --> REPO --> DB
  DB -->|seed / reload snapshot| CAT
  REPO -->|loadDetail| DQ
  CAT --> LIST & FILT
  DQ --> DET
  FIL --> LIST & FILT
  PROG --> LIST
  MGR -->|reconnect / foreground refetch| CAT
  IMG --> ICACHE --> FS
  ICACHE -.local file URIs.-> LIST & DET
```

### Data flow: API → Cache → UI

1. **Start-up.** `useCatalogBootstrap` (root layout) calls `seedCatalogFromDisk`.
   The repository reads `summary_json` for every breed plus the groups and sync
   metadata. These are written into the catalogue query with
   `updatedAt = lastSuccessAt`. Then the navigator mounts and the splash screen
   hides. No network is involved. On first launch nothing is seeded, so the query
   starts `pending` and fetches.
2. **Sync.** The catalogue query's `queryFn` runs when the data is stale (6 h, or
   1 min after a failed sync). It also runs on reconnect or foreground via
   `onlineManager`/`focusManager`, and on pull-to-refresh (`refetch`). It:
   - fetches `/groups`, then `/breeds?page[size]=48` page 1 to learn the page count,
     then pages 2–6 with 3 in flight;
   - validates every record (`parseBreedResource`) and de-duplicates by id;
   - upserts `{summary, raw}` rows in one transaction, and prunes only if the sync
     was complete;
   - returns the snapshot re-read from SQLite, so the cache always mirrors disk;
   - on outright failure, throws `CatalogSyncError`, so the cached data stays and
     `query.error` carries the localized error kind.
3. **List.** `useBreedListModel` takes the summaries, applies search (debounced
   250 ms) and filters, and flattens the result into sticky-header sections for
   FlashList.
4. **Detail.** `useBreedDetail(id)` uses two queries:
   - `detail(id)` re-parses `raw_json` from SQLite (`networkMode: 'always'`). It
     is instant and works offline.
   - `detailRefresh(id)` runs only when the copy is older than 1 h and the device
     is online. It calls `GET /breeds/:id`, writes SQLite, and updates both the
     detail and catalogue caches. TanStack's `signal` aborts it on unmount.
5. **Images.** After seeding/sync, every list thumbnail is prefetched into the file
   cache. Gallery and hero images cache `medium` on demand. `large` is memory-only.

### Sync state machine

```mermaid
stateDiagram-v2
  [*] --> Seeding
  Seeding --> Ready: cached snapshot in query cache
  Seeding --> Pending: empty cache (first launch) or SQLite read failed
  Pending --> Ready: first sync succeeds (rows appear page by page)
  Pending --> Pending: offline / failed → empty state with Retry
  Ready --> Syncing: stale + (mount / reconnect / foreground) or pull-to-refresh
  Syncing --> Ready: success (lastSuccessAt = now)
  Syncing --> Ready: partial (pages written, no prune, banner, staleTime 1 min)
  Syncing --> Ready: failed (CatalogSyncError, cache untouched, banner)
  Ready --> Ready: offline → queries paused, no request
```

## Source layout

```text
src/
  app/                         # Expo Router routes only (thin)
    _layout.tsx                # QueryClientProvider, Stack, theme, splash, cache seeding
    index.tsx                  # → BreedListScreen
    filters.tsx                # → FiltersScreen (form sheet)
    breed/[id].tsx             # validates id → BreedDetailScreen
  features/
    breeds/                    # list, search, filters
      components/  hooks/  queries/ (catalog query)  screens/  utils/  types.ts
    breed-detail/              # Overview | Traits | Gallery
      components/  hooks/  queries/ (detail queries)  screens/
  services/
    api/                       # http-client, dog-api, parsers
    query/                     # query client + RN online/focus managers, centralized query keys
    storage/                   # database (migrations), breed-repository
    sync/                      # catalog-sync, types (repository contract)
    images/                    # image-cache, eviction (pure)
    catalog-services.ts        # app singletons wired together (api, repository, query deps)
  store/                       # Zustand client state: filter-store, sync-progress-store
  components/                  # ThemedText/View + common/ (Button, Chip, Banner, EmptyState, ErrorBoundary)
  hooks/                       # app-wide hooks (theme, online status, debounce, now, cached image)
  localization/                # typed t()/tp() + resources/en.ts
  constants/theme.ts           # design tokens (light + dark)
  config/env.ts                # EXPO_PUBLIC_* parsing with safe defaults
  utils/                       # guards, backoff, relative-time
  __tests__/                   # Jest tests + fixtures
```

Dependency direction is `app → features → store → services → utils`. Services know
nothing about React. The store depends on the `BreedRepository` *interface*, so
tests run against in-memory fakes.

## Database schema

`PRAGMA user_version` tracks the schema version (currently **1**), and migrations run
in a transaction at open. WAL journal mode lets the UI read while a sync writes.

```sql
CREATE TABLE breed_groups (
  id    TEXT PRIMARY KEY NOT NULL,
  name  TEXT NOT NULL,          -- raw API name, e.g. "Herding Group"
  label TEXT NOT NULL           -- display label, e.g. "Herding"
);

CREATE TABLE breeds (
  id           TEXT PRIMARY KEY NOT NULL,
  name         TEXT NOT NULL,
  group_id     TEXT,
  summary_json TEXT NOT NULL,   -- slim BreedSummary (list/search/filter); read at start-up
  raw_json     TEXT NOT NULL,   -- untouched API resource; re-validated on read for detail
  synced_at    INTEGER NOT NULL -- ms epoch; rows older than a complete sync are pruned
);
CREATE INDEX idx_breeds_group_name ON breeds (group_id, name);

CREATE TABLE sync_state (
  key   TEXT PRIMARY KEY NOT NULL, -- 'catalog_sync_meta'
  value TEXT NOT NULL              -- {lastSuccessAt, lastAttemptAt, lastError}
);

CREATE TABLE image_cache (
  url            TEXT PRIMARY KEY NOT NULL,
  file_name      TEXT NOT NULL,    -- file in Paths.cache/breed-images
  variant        TEXT NOT NULL,    -- 'thumb' | 'medium'
  bytes          INTEGER NOT NULL,
  last_access_at INTEGER NOT NULL  -- LRU ordering (writes batched)
);
CREATE INDEX idx_image_cache_lru ON image_cache (variant, last_access_at);
```

### Why this shape

- **Summary and raw blobs instead of a fully normalized relational schema.** Filtering
  and search run in memory over 283 summaries (~1 ms), so per-attribute columns
  would add mapping code without speeding up any query. The two `name`/`group_id`
  columns support ordering and debugging.
- **`raw_json` instead of a serialized domain object.** It is re-validated with the
  same parser as network data, and parser improvements apply retroactively.
- **`synced_at` per row.** This makes "prune only after a complete sync" a single
  `DELETE … WHERE synced_at < :syncStartedAt` inside the upsert transaction.

## Error handling

| Layer | Mechanism |
| --- | --- |
| HTTP | `HttpError{kind}` (timeout, network, server, client, invalid, aborted). Retries only transient kinds. |
| Parsing | Invalid records are dropped and counted. Invalid envelopes throw `InvalidResponseError`. |
| Sync | Errors are classified into a `SyncErrorInfo` and persisted in `sync_state`. The UI maps each kind to localized text. Raw messages are never shown. |
| Rendering | Route `ErrorBoundary` exports, a boundary around the list, and one per detail tab. |
| Storage | `getDatabase()` resets its promise on failure so the next call retries. If seeding from SQLite fails, the app still starts and the catalogue query fetches from the network. |

## Resource cleanup

- **Network / focus.** The `expo-network` and `AppState` listeners are owned by
  TanStack's `onlineManager` and `focusManager`, which subscribe only while queries
  are observed. Setup is idempotent, so a fast refresh never registers listeners
  twice.
- **Timers.** `useNow` and `useDebouncedValue` clear their timers. The image cache's
  access-time flush timer is single-flight.
- **Requests.** Detail refreshes receive TanStack's `signal` and are aborted on
  unmount or id change. HTTP timeouts
  clear their timers and listeners in `finally`.
- **Prefetch.** Thumbnail prefetch stops cooperatively (`shouldContinue`) when
  connectivity drops or the effect re-runs.
