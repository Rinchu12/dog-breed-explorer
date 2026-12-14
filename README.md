# Dog Breed Explorer

An offline-first React Native app (Expo SDK 58, TypeScript strict) for browsing all
283 breeds from the [Dog API v2](https://dogapi.dog/docs/api-v2). You can search,
filter by group, size, coat, hypoallergenic status and trait scores, and open a
detail screen with Overview, Traits and Gallery tabs. Everything keeps working
without a network after the first sync.

## Quick start

**Prerequisites:**

- Node.js **≥ 22.13** (required by Expo SDK 58).
- An iOS Simulator, an Android emulator, or a phone with [Expo Go](https://expo.dev/go).

```bash
npm install
cp .env.example .env      # optional: every variable has a safe default
npm run ios               # or: npm run android
```

`npm run ios` and `npm run android` start Metro and open the app in **Expo Go** on a
simulator, emulator or device. Every native module used here ships in Expo Go, so no
native build is needed. For a standalone development build, use
`npm run build:ios` or `npm run build:android` (needs Xcode or Android Studio).

| Script | What it does |
| --- | --- |
| `npm test` | Jest unit and component tests |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run lint` | `expo lint` |

Environment variables are listed in [.env.example](.env.example). They are
configuration only: `EXPO_PUBLIC_*` values are bundled into the app, so never put
secrets there.

## Architecture overview

**SQLite is the source of truth.** On launch the app reads a slim summary of every
breed from SQLite and seeds it into the TanStack Query cache, then renders
immediately, with no network involved. The catalogue query's fetch function is the
sync engine: it fetches the 9 groups and the 6 breed pages (48 per page, 3 requests
in flight), validates every record, de-duplicates by id, and writes everything to
SQLite in one transaction. It then re-reads SQLite, so the query cache and disk
never disagree. Screens never call the API directly. Zustand holds only client
state (search text, filters, sync progress).

**The data is messy, so parsing is defensive.** The live API sends empty objects for
missing data, mixed-case temperament tags, empty photo authors, and a coat "wire"
that is a type rather than a length. All responses go through `unknown` → type-guard
parsers. The raw API record is persisted and re-validated on read, so cached data
gets the same checks as network data.

**The list stays fast by keeping detail data out of it.** Each API record is ~6.5 KB
of nested JSON. List rows, search and filters only ever see a ~0.5 KB precomputed
`BreedSummary`; the full record loads from SQLite when a detail screen opens. Images
use a size-limited file cache we own. Thumbnails are prefetched for offline browsing,
gallery images are cached on demand, and large images are never written to disk.

```mermaid
flowchart LR
  API[(Dog API v2)] -->|retry + backoff,<br/>6 pages merged| SYNC[Sync engine]
  SYNC -->|validated records,<br/>one transaction| DB[(SQLite)]
  DB -->|seed / snapshot| QUERY[TanStack Query<br/>normalized catalogue]
  QUERY --> LIST[Breed list]
  QUERY --> DETAIL[Breed detail]
  FILTERS[Zustand<br/>search + filters] --> LIST
  NET[expo-network → onlineManager] -->|reconnect → refetch| SYNC
  IMG[(Image CDN)] --> ICACHE[LRU image cache<br/>size-limited] --> LIST & DETAIL
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (data flow, DB schema, error
handling) and [docs/DECISIONS.md](docs/DECISIONS.md) (rationale and trade-offs).

## Key technical decisions

- **State management: TanStack Query for server state, Zustand for client
  state.** The catalogue and breed details are queries (centralized keys in
  `services/query/query-keys.ts`). Their data is normalized as `breedsById` /
  `breedIds` / `groupsById`. Zustand holds only search text, filters and sync
  progress, read through selectors. API data is never copied into Zustand. Query
  options take their dependencies as arguments, so tests run against in-memory
  fakes and a fresh `QueryClient`.
- **Database: SQLite (`expo-sqlite`).** It gives transactional multi-row upserts,
  per-row updates for single-breed refreshes, and versioned migrations. It also
  hosts the image-cache index. AsyncStorage would force one large serialized blob
  with no atomicity.
- **API layer: centralized HTTP client + TanStack Query, persisted in SQLite.**
  The HTTP client handles timeouts, `AbortSignal`, exponential backoff with jitter,
  `Retry-After`, and transient-only retries. Retries happen per request, so query
  `retry` is off. A page merger reads the page count from `meta.pagination` and
  doesn't hardcode 6. SQLite stays the persistent store instead of a query
  persister, which would serialize the whole cache as one blob.
- **Offline sync strategy:**
  - Sync runs when the data is stale (> 6 h), when connectivity returns, when the
    app returns to the foreground, and on pull-to-refresh.
  - **Partial failures:** successful pages are saved, nothing is pruned, "Last
    synced" doesn't advance, and a banner offers Retry.
  - Breeds are only deleted after a *complete* sync.
  - After a failure the query's `staleTime` drops to one minute, so automatic
    retries happen at most once a minute.
- **Navigation: Expo Router.** File-based, typed routes. The `[id]` param is
  validated as a UUID before use. Error boundaries wrap each route, the list, and
  each detail tab.

## Performance report

Full methodology and results: [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

| Metric | Target | Result |
| --- | --- | --- |
| Main JS bundle (Hermes bytecode, Android) | n/a | **2.85 MB** (measured with `npx expo export`; app code is 2.8% of source, framework ~64%) |
| Initial load with cached data | < 3 s | *To capture on device* (see PERFORMANCE.md) |
| List scroll | 60 fps | *To capture on device* |
| Memory | < 150 MB | *To capture on device* |

**Profiler (full 283-breed list):**

<img src="docs/screenshots/Profiler.png" alt="React DevTools Profiler recording of the breed list" width="700" />

> Memory and FPS figures have not been captured yet, and no numbers have been
> invented. The capture steps are in
> [docs/PERFORMANCE.md](docs/PERFORMANCE.md#how-to-capture-the-device-metrics).

## Screenshots

| Breed list (light) | Breed list (dark) | Offline |
| --- | --- | --- |
| <img src="docs/screenshots/list-light.png" width="250" /> | <img src="docs/screenshots/list-dark.jpg" width="250" /> | <img src="docs/screenshots/offline-list.png" width="250" /> |

| Filters | Filters applied | Filtered list |
| --- | --- | --- |
| <img src="docs/screenshots/filters.png" width="250" /> | <img src="docs/screenshots/filters-applied.png" width="250" /> | <img src="docs/screenshots/filtered-list.png" width="250" /> |

| Search | Search, no results | |
| --- | --- | --- |
| <img src="docs/screenshots/search-list.png" width="250" /> | <img src="docs/screenshots/search-empty.png" width="250" /> | |

| Detail: Overview | Detail: Traits | Detail: Gallery |
| --- | --- | --- |
| <img src="docs/screenshots/detail-overview-light.png" width="250" /> | <img src="docs/screenshots/detail-traits-light.png" width="250" /> | <img src="docs/screenshots/detail-gallery-light.png" width="250" /> |
| <img src="docs/screenshots/detail-overview-dark.png" width="250" /> | <img src="docs/screenshots/detail-traits-dark.png" width="250" /> | <img src="docs/screenshots/detail-gallery-dark.png" width="250" /> |

## Testing

`npm test` runs the Jest suite in `src/__tests__/`:

- **Parsers**, against the messy shapes observed live (empty objects, casing
  duplicates, unsafe URLs).
- **HTTP client:** retry and backoff timing, no retry on 4xx, `Retry-After`,
  invalid JSON, abort.
- **Page merging:** 6 × 48 pages, duplicate records across pages, partial page
  failure, missing `last`.
- **Sync engine:** success with prune; partial without prune or `lastSuccessAt`
  change; groups failure; full failure.
- **Catalogue and detail queries (TanStack Query):**
  - seeding from SQLite with the last-sync time;
  - de-duplicated concurrent syncs;
  - page-by-page first load and progress;
  - a failed sync keeping cached data and exposing a typed error;
  - detail refresh updating SQLite and both caches;
  - abort signal pass-through.
- **Search, filters and sectioning;** size bands; eviction policy; staleness rules;
  relative time.
- **`TraitScale`** component accessibility.

## Assumptions

These were made instead of blocking on questions; each is documented in
[DECISIONS.md](docs/DECISIONS.md#10-data-quality-assumptions-messy-source-data).

- **Size bands** use average adult weight in kg: small < 10, medium 10–25,
  large 25–45, giant ≥ 45. Height is the fallback when weight is missing.
- **Coat filter** options are Short / Medium / Long / Wire / Hairless. "Wire" matches
  the API's coat *type*.
- **Trait threshold** means a minimum score of 3, 4 or 5 for good with children,
  dogs and strangers.
- **Platforms:** iOS and Android are the targets. Web is not supported (see
  DECISIONS §12).
