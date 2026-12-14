# Technical decisions

Each entry gives the choice, why it was made, and what it costs. Findings marked
**(observed)** were checked against the live API while building the app (December 2026).

---

## 1. The perf problem is payload richness per row, not row count

283 rows is small for a virtualized list. The real cost is that each API record is
**~6.5 KB of nested JSON** (observed): traits, coat, origin, sources and up to
**10 images** (the brief says 9), each with three URL variants and a five-field
attribution. The whole catalogue is ~1.8 MB of JSON.

If list rows received the full record, every row render would carry that object
graph. Scroll would stay smooth on a fast phone, but memory, GC pressure and
re-render cost would all grow on a low-end Android device.

**Decision: split each breed into two shapes and keep the heavy one off the list path.**

| Shape | Used by | Contents | Size |
| --- | --- | --- | --- |
| `BreedSummary` | list rows, search, filters | id, name, group, other names, pre-normalized search text, size band, coat length + wire flag, hypoallergenic, life span, 3 filter traits, one thumbnail URL | ~0.5 KB |
| `BreedDetail` | detail screen only | everything, normalized | ~6.5 KB |

What follows from that:

- **Precompute in the data layer, not during render.** The size band, search text
  (lower-cased, diacritics removed) and the "wire coat" flag are worked out once,
  when the record is persisted. Rows and filters only compare plain values.
- **Persist both shapes.** SQLite stores `summary_json` next to `raw_json`. Start-up
  parses 283 × ~0.5 KB instead of 1.8 MB, so the list is interactive as soon as the
  summaries are in memory.
- **Load detail lazily.** The full record is read from SQLite only when a detail
  screen opens. At most `MAX_CACHED_DETAILS = 20` are kept in memory, dropping the
  oldest first.
- **Thumbnail only in rows.** Rows use the 200×200 thumb, which is the right size for
  a 64 pt cell at 3×. They never touch `images[]` beyond the first thumbnail URL.
- **One flat virtualized list.** FlashList v2 renders `[header, row, row, header, …]`
  and keeps separate recycling pools for headers and rows (`getItemType`).
  `recyclingKey` stops expo-image from flashing the previous breed's photo in a
  recycled cell.

**Trade-off.** The summary is a denormalized copy, so it can drift from the detail
data. To prevent that, both shapes are written in the same transaction from the same
parse. A summary that fails validation on read is rebuilt from `raw_json`.

## 2. State management: TanStack Query (server state) + Zustand (client state)

Server data and UI state have different lifecycles, so each has its own tool.

- **Server state → TanStack Query.** These are queries:
  - `queryKeys.breeds.catalog()`: the normalized catalogue, `breedsById` +
    `breedIds` (sorted by name) + `groupsById` + sync metadata.
  - `queryKeys.breeds.detail(id)`: the full record, read from SQLite.
  - `queryKeys.breeds.detailRefresh(id)`: a background `GET /breeds/:id`.

  All keys live in `services/query/query-keys.ts`. TanStack provides request
  de-duplication (a pull-to-refresh during an automatic sync joins it),
  reconnect/foreground refetching, stale-time policy, and cancellation via
  `signal`. Without it we would hand-write each of these.
- **Client state → Zustand.** Two small stores:
  - `filter-store`: search text and the *applied* filters, shared by the list and
    the filter modal. Not persisted; it is transient UI state. The modal edits a
    local draft (`useFilterDraft`, form state in `useState`) and commits it with
    `setFilters` only when "Show N breeds" is tapped. Cancel, tapping the backdrop
    or Android back discard the draft. The button previews the draft's result
    count.
  - `sync-progress-store`: "page 3 of 6" during a sync, which is not server data.

  Components subscribe through selectors, so they re-render only for their slice.
  API data is never copied into Zustand.
- **Why not Redux Toolkit / RTK Query.** More ceremony for the same result.
- **Why not Context + reducer.** Every consumer re-renders on any change.
- **Detail memory.** Detail queries use the default 5-minute `gcTime`, so records
  for closed screens are released. The catalogue uses `gcTime: Infinity`, since it
  is the app's core dataset.
- **Testability.** `catalogQueryOptions(deps)` and the detail query options take
  `{ api, repository, queryClient, now }`. Tests use in-memory fakes and a fresh
  `QueryClient`, and never touch native modules.

## 3. Persistence: SQLite (`expo-sqlite`)

- **Why not AsyncStorage.** It is a string key-value store with per-value size
  pitfalls on Android. We would end up serializing the whole catalogue as one blob,
  with no transactions and no partial updates.
- **What SQLite gives us.** Atomic multi-row upserts (a sync either fully lands or
  doesn't), per-row updates for single-breed refreshes, indexes, and a real home for
  the image-cache index.
- **Schema.** See [ARCHITECTURE.md](ARCHITECTURE.md#database-schema). Migrations are
  versioned with `PRAGMA user_version`.
- **Raw JSON is stored and re-parsed on read.** Persisted data is treated as
  untrusted and goes through the same validator as network data. Bonus: a parser fix
  (say, a new messy-data case) applies to already-cached rows without a migration.
- **WAL mode** lets reads run while a sync is writing.

## 4. API layer: HTTP client + sync engine, driven by TanStack Query

TanStack Query decides *when* to fetch. It does not own *persistence*.
`@tanstack/query-async-storage-persister` would serialize the whole query cache
as one blob on every change. Instead, SQLite stays the durable store:

- At start-up the cache is seeded from SQLite with
  `setQueryData(..., { updatedAt: lastSuccessAt })`. `staleTime` then decides
  whether a background sync runs.
- The query function writes to SQLite and returns the snapshot re-read from it.

So there is one source of truth on disk and one in memory, and they always agree.
The pieces:

- **`http-client.ts`** handles the base URL, timeouts, cancellation (`AbortSignal`),
  and retries. Retries use exponential backoff with equal jitter (500 ms base, 8 s
  cap, 3 retries), honour `Retry-After`, and only cover transient failures (network,
  timeout, 408/425/429/5xx), never other 4xx. Only idempotent GETs exist, so
  retrying is safe.
- **`dog-api.ts`** handles endpoints and page merging (see §5).
- **`catalog-sync.ts`** runs groups + breeds → SQLite and applies the
  partial-failure policy.
- **`catalog-query.ts`** wraps the sync as the catalogue query's `queryFn`. A
  failed sync throws `CatalogSyncError`, so TanStack keeps the cached data and
  exposes a typed error. Concurrent triggers share one in-flight fetch.
- **Query `retry` is off.** Retries happen per HTTP request, so one failing page
  is retried on its own. Query-level retry would re-run all six pages and multiply
  the attempts.

## 5. Fetching and merging the paginated breed list

**Observed:** the API's *default* page size is **30 (10 pages)**, not 48. The brief's
"48/page, 6 pages" only holds with `page[size]=48`.

- **Explicit page size.** We request `page[size]=48` and read the page count from
  `meta.pagination.last`, falling back to `ceil(records / 48)`, capped at 50.
  Nothing is hardcoded to 6.
- **Order of requests.** Page 1 goes first (it tells us how many pages exist). Pages
  2…N follow with **3 in flight at a time**. That is quick without bursting a free,
  unauthenticated API.
- **Merge.** Pages are merged in page order and **de-duplicated by id**. Offset
  pagination can repeat or skip a record if the dataset changes between requests.
- **Completeness.** A sync counts as `complete` only if every page loaded *and*
  `merged + invalid ≥ meta.records`.
- **Progressive first load.** On first launch (empty cache), each page appears as
  soon as it arrives, so the user sees breeds after ~0.5 s instead of waiting for all
  six pages. On later syncs the list swaps once at the end, so rows don't jump while
  the user is reading.

### Why not one big request, or load-more on scroll?

**Observed:** `page[size]=300` returns all 283 breeds in a single response. The API
accepts `search`, `q` and `filter[name]` parameters but ignores them: every one
still returns all 283 breeds.

- **Not one request.** Six pages of 48 are what the brief specifies. Each page is
  also retried on its own: if one fails, the other five are still saved (partial
  failure). A single ~1.8 MB response would either fully succeed or lose
  everything, and it is more likely to hit the request timeout on a slow network.
  It would also lose the progressive first load.
- **Not infinite scroll ("load more on end reached").** The API can't search or
  filter, so search, filters, group sections and result counts must run on the
  device. They would be wrong until every page had been scrolled into view, and
  offline mode would only cover the pages already seen. Fetching all pages in the
  background costs about 7 small requests at most once every 6 hours. FlashList
  already virtualizes rendering, so having all 283 rows in memory costs no
  rendering time.

## 6. Offline-first and partial failures

| Situation | Behaviour |
| --- | --- |
| Cold start, cached data | Seed the query cache from SQLite, hide the splash, render. No network needed. |
| Online and data is stale (> 6 h, configurable) | Background refetch as soon as the list observes the query. |
| Connectivity returns | `expo-network` → `onlineManager` → refetch if stale (or if the last attempt failed). |
| App returns to foreground | `AppState` → `focusManager` → same check. |
| Some pages fail after retries | Successful pages are written. **Nothing is pruned.** "Last synced" does **not** advance. Banner: "Some breeds couldn't be refreshed (1 of 6 pages). Showing saved data." with Retry. |
| Groups endpoint fails | Breeds are still saved; reported as partial. |
| Whole sync fails | Cached data untouched; a banner for the error kind (timeout / network / server / invalid). |
| Pull-to-refresh while offline | No request is made; "You're offline. Showing saved data." |
| First launch while offline | Explanatory empty state with Retry. |

- **Pruning.** Breeds missing from the API are removed only after a **complete**
  sync. A flaky page can never delete cached data.
- **Retry pacing.** After a failed or partial sync, the catalogue's `staleTime`
  drops to `RETRY_AFTER_ERROR_MS` (one minute). Reconnect and foreground events
  then retry soon, but a broken server isn't hammered on every foreground.
- **Offline.** Queries pause while `onlineManager` reports offline. Pull-to-refresh
  doesn't start a request; the status line already says "Offline · showing saved
  data".
- **Why there is no true background task.** We sync on reconnect and on foreground
  instead of using `expo-background-task`. OS background scheduling is
  opportunistic, and catalogue data changes rarely. That would be the next step if
  freshness while closed mattered.

## 7. Image caching and size limits

The image variants were measured from the API **(observed)**:

| Variant | Pixels | Size (webp) | Policy |
| --- | --- | --- | --- |
| thumb | 200×200 | ~20 KB | **Prefetched for every breed** after start-up/sync when online (~6 MB total). Evicted last. |
| medium | 450×600 | ~60 KB | **Cached on demand** when a hero or gallery image is shown. Evicted first (LRU). |
| large | 900×1200 | ~195 KB | **Never written to disk.** Loaded only for the *visible* gallery page, only online, only when `windowWidth × pixelRatio > 450 × 1.25`. Memory cache only. |

- **Why we own the cache instead of using expo-image's disk cache.** The native disk
  caches (SDWebImage, Glide) can't be size-limited from JS, and they expire entries
  by age (SDWebImage defaults to 7 days). A user offline for a week would lose
  thumbnails. Our cache downloads with `File.downloadFileAsync` into
  `Paths.cache/breed-images` and indexes files in SQLite.
- **Budget.** The cache enforces `EXPO_PUBLIC_IMAGE_CACHE_MAX_MB` (default 50 MB) by
  evicting `medium` before `thumb`, least-recently-used first.
- **Why `Paths.cache`, not documents.** Re-downloadable data belongs in caches (Apple
  guidelines; it is excluded from iCloud backup). If the OS purges it, the index
  drops missing files at start-up and the app falls back to the network.
- **The upgrade path is progressive.** The cached thumbnail shows instantly, the
  cached medium replaces it, and large replaces that when warranted. Offline, the
  best cached variant is shown.
- **No duplicate downloads.** We wait for our own download rather than letting
  expo-image fetch the same remote medium in parallel.
- **Render safety.** `getLocalUri` is a pure lookup that is safe during render.
  Access times for LRU are written in batches from effects, never from render.

## 8. Navigation: Expo Router

It was already in the template, gives file-based routes with typed routes
(`experiments.typedRoutes`), and route-level `ErrorBoundary` exports.

- **Routes:** `/` (list), `/breed/[id]` (detail), and `/filters` (a transparent
  modal that draws its own backdrop and a bottom sheet). It slides up with
  `Animated` on the native driver. Filters are edited as a draft and applied on
  "Show N breeds".
- **Thin route files.** Screens live in `src/features/*/screens`.
- **Untrusted params.** The `[id]` route param is validated as a UUID
  (`parseBreedId`) before it reaches SQLite or the API.

## 9. Error boundaries

There are three layers:

1. **Route-level `ErrorBoundary` exports** on every route.
2. **Around the breed list.** The toolbar and sync status keep working even if the
   list fails.
3. **Around each detail tab,** keyed by `breedId:tab` so switching tabs resets it.
   A crash in the gallery doesn't take down Overview.

Fallbacks never show raw error text.

## 10. Data quality assumptions (messy source data)

All of these were **observed live** and are handled in `services/api/parsers.ts`:

| Issue | Handling |
| --- | --- |
| `traits: {}`, `coat: {}` for one breed; `{}` heights for six | Parsed to `null`s. The UI shows "Not available". Filters exclude unknowns only when that filter is active. |
| Temperament casing duplicates ("Alert" and "alert") | Lower-case and de-dupe; capitalized for display. |
| 61 images with `author: ""` | Shown as "Unknown author"; attribution is kept, never dropped. |
| Coat length includes `hairless`; "wire" is a coat *type* | The coat filter offers Short / Medium / Long / Wire / Hairless. Wire matches `coat.type`, the others match `coat.length`. |
| Group names carry suffixes ("Herding Group", "Miscellaneous Class") | Display label strips the suffix, matching the brief's group list. |
| Up to 10 images per breed | No fixed limit is assumed. |
| `exercise_minutes` is in minutes, not 1–5 | Rendered on its own continuous bar (0–120 min). |
| Inverted ranges / out-of-range scores | Ranges swapped, scores clamped to 0–5. |
| Non-http(s) attribution URLs | Dropped, so links only open http(s). |

**Size bands** come from the average of the male and female weight midpoints (kg):
small < 10, medium 10–25, large 25–45, giant ≥ 45. If weight is missing, height
(cm) is used: < 35, 35–50, 50–65, ≥ 65. Weights are assumed to be kg and heights cm;
the values match published breed standards (e.g. Affenpinscher 4–6 kg, 23–29 cm).

**Trait threshold filter:** "good with children / dogs / strangers ≥ 3, 4 or 5",
one threshold per trait, combined with AND.

## 11. Text and theming

- **Text.** The app is English-only; strings live next to the components that use
  them, and attribute labels shared across screens are in
  `src/features/breeds/labels.ts`. Relative time and plurals are formatted by hand
  because some Hermes builds lack `Intl.RelativeTimeFormat` / `Intl.PluralRules`.
- **Theming.** All colours, spacing, radii and type sizes are tokens in
  `src/constants/theme.ts`, with light and dark palettes following the system
  setting. Status is never conveyed by colour alone (icons, text, ✓ marks,
  `accessibilityState`).

## 12. Things deliberately not done

- **Web target.** `expo-sqlite` on web needs WASM plus COOP/COEP headers, and the
  file-system cache is native-only. The image cache falls back to network on web,
  but web is not a supported target for this assessment.
- **Background fetch while the app is closed.** See §6.
- **Image zoom / fullscreen.** The gallery is swipeable with prev/next buttons for
  screen-reader users; pinch-zoom was out of scope.
