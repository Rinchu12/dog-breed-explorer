# Performance

> **Status.** Bundle size and composition were **measured**. Initial load, FPS and
> memory need a physical device or emulator, which wasn't available where the app was
> built. They are listed under [How to capture the device metrics](#how-to-capture-the-device-metrics)
> with exact steps. **No device numbers in this document are estimates presented as
> results.**

## Bundle analysis (measured)

Command: `npx expo export --platform android --source-maps`
(production, minified, compiled to Hermes bytecode). Expo SDK 58.1, React Native 0.88.2.

| Artifact | Size |
| --- | --- |
| **Main bundle**: `entry-<hash>.hbc` (Hermes bytecode) | **2.85 MB** (2,845,292 bytes) |
| Source map (not shipped) | 7.7 MB |
| Largest bundled asset: Material Symbols font (pulled in by expo-router) | 977 KB |

### Breakdown by package

These are shares of the **original source** bytes, attributed from the source map
(1,511 modules, 5.49 MB of source before minification and bytecode compilation). They
show *relative* weight; they are not bytecode bytes.

| Package | Source KB | Share |
| --- | ---: | ---: |
| react-native | 2,201 | 39.2% |
| expo-router (includes its React Navigation fork) | 1,369 | 24.3% |
| @shopify/flash-list | 218 | 3.9% |
| @tanstack/query-core | 178 | 3.2% |
| @expo/ui | 174 | 3.1% |
| react-native-worklets | 167 | 3.0% |
| **App code (`src/`)** | **159** | **2.8%** |
| react-native-screens | 157 | 2.8% |
| @react-native/virtualized-lists | 154 | 2.7% |
| expo | 141 | 2.5% |
| expo-sqlite | 74 | 1.3% |
| expo-file-system | 71 | 1.3% |
| whatwg-url-minimum | 54 | 1.0% |
| @tanstack/react-query | 53 | 0.9% |
| expo-modules-core | 38 | 0.7% |
| expo-image | 35 | 0.6% |
| everything else | 378 | 6.7% |

Reproduce:

```bash
npx expo export --platform android --source-maps --output-dir dist-android
# then attribute sourcesContent by node_modules package:
npx source-map-explorer dist-android/_expo/static/js/android/*.hbc.map --no-border-checks
```

**Observations.** The framework (React Native plus the router) is about 64% of the
bundle, and app code is under 3%. Packages added for this app total about 11%:
FlashList, TanStack Query, SQLite, file system, and Zustand at ~1 KB. Adding
TanStack Query grew the bytecode bundle by 107 KB (2.74 → 2.85 MB). The two clear
opportunities are both
template or router baggage the app doesn't use: `@expo/ui` (3.1%) and the 977 KB
Material Symbols font. Removing them needs checking against expo-router's imports, so
they were left alone.

## Design choices that target the runtime budgets

| Budget | What the code does |
| --- | --- |
| **< 3 s to interactive (cached)** | The splash screen stays up only until the query cache is seeded from SQLite. Seeding reads the ~0.5 KB `summary_json` per breed (~140 KB total), never the ~1.8 MB of raw detail JSON. No network is awaited at start-up; sync runs afterwards in the background. |
| **60 fps list** | FlashList v2 with separate recycling pools for headers and rows (`getItemType`). Rows render a precomputed `BreedSummary` (no nested data, no per-row parsing or formatting work beyond `t()`). The 200×200 thumbnail is read from a local file. `recyclingKey` prevents stale-image flashes. Search is debounced 250 ms, and filtering is a memoized pass over 283 small objects (~1 ms). |
| **< 150 MB memory** | Only summaries stay resident. Full detail records are held in a 20-entry LRU. The list decodes 200 px thumbnails, not originals. The `large` variant (900×1200) is decoded only for the visible gallery page and only on dense screens, with `cachePolicy="memory"`. The gallery uses `windowSize={3}` and `initialNumToRender={1}`. |
| **Disk** | The image cache is capped at 50 MB (`EXPO_PUBLIC_IMAGE_CACHE_MAX_MB`): gallery images are evicted first (LRU), then thumbnails. |

See [DECISIONS.md §1](DECISIONS.md#1-the-perf-problem-is-payload-richness-per-row-not-row-count)
for the payload-richness trade-off.

## How to capture the device metrics

Use a **release-like build** on a real device, ideally including a lower-end Android
phone. Expo Go and dev builds run in development mode and under-report performance.

```bash
npx expo run:android --variant release     # or: npx expo run:ios --configuration Release
```

| Metric | How | Save as |
| --- | --- | --- |
| **Initial load (cached)** | Launch once online and wait for "Last synced just now". Force-quit. Turn on airplane mode, then cold-start: `adb shell am start -W -n <package>/.MainActivity` and read `TotalTime`, or time from tap to first list frame in a screen recording. | `docs/screenshots/startup.png` |
| **Profiler: full 283-breed list render** | React DevTools Profiler (press `j` in the Metro terminal on a dev build): record a cold mount of the list and a fling from top to bottom. Screenshot the flamegraph and commit list. | `docs/screenshots/profiler-list.png` |
| **FPS during interactions** | Android: Developer options → *Profile HWUI rendering* → *On screen as bars*, then fling the full list with filters on and off. iOS: Xcode Instruments → *Animation Hitches*. Also enable the RN Perf Monitor (dev menu) to read the JS FPS. | `docs/screenshots/fps-scroll.png` |
| **Memory during scroll** | Android Studio → Profiler → Memory: scroll the whole list three times, then open 10 breeds' galleries. iOS: Xcode → Debug Navigator → Memory. Record the peak. | `docs/screenshots/memory-scroll.png` |

### Results (to be filled from the captures above)

| Metric | Target | Device | Result |
| --- | --- | --- | --- |
| Cold start to interactive, cached, offline | < 3 s | n/a | *not yet measured* |
| List scroll FPS (UI / JS) | 60 / 60 | n/a | *not yet measured* |
| Peak memory, list scroll + 10 galleries | < 150 MB | n/a | *not yet measured* |
