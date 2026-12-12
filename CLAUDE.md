@AGENTS.md
# Expo React Native Project Engineering Guidelines

> Apply these standards to every feature, screen, component, service,
> and configuration change in this Expo project. First inspect the
> existing codebase and follow its established patterns. Improve
> consistency without introducing unnecessary rewrites or breaking
> existing behaviour.

## 1. Core principles

-   Build maintainable, reusable, accessible, secure, and performant
    applications.
-   Use **TypeScript** for application code. Avoid `any`; prefer precise
    types, generics, discriminated unions, and `unknown` with safe
    narrowing when necessary.
-   Keep business logic separate from presentation.
-   Reuse existing utilities, components, hooks, design tokens, and
    libraries before creating new ones.
-   Avoid duplicated logic, magic values, unnecessary dependencies,
    speculative abstractions, and premature optimization.
-   Make changes that work on both iOS and Android. Support web too when
    the project targets Expo web.
-   Preserve existing UI, API contracts, navigation behaviour,
    analytics, and user flows unless the task explicitly requires a
    change.
-   Do not claim a feature is tested or working unless it has actually
    been verified.

## 2. Inspect before changing code

Before implementation:

1.  Read `package.json`, Expo configuration, TypeScript configuration,
    and the app entry point.
2.  Identify the Expo SDK and React Native versions. Check installed
    library versions before using APIs or copying setup commands.
3.  Inspect the existing folder structure, navigation solution, theme,
    localization, state management, API layer, and component
    conventions.
4.  Find similar screens or features and follow their established
    patterns.
5.  Check platform-specific configuration and existing permissions.
6.  Identify the relevant tests, linting, formatting, and type-check
    commands.

Do not replace an existing library or architecture merely because
another option is familiar. Confirm compatibility with the installed
Expo SDK first.

## 3. Recommended project structure

Use the existing structure when it is already clear and consistent. For
a new project or a structural cleanup, use a feature-oriented structure
such as:

``` text
src/
  app/                    # Expo Router routes and layouts, if using Expo Router
    (auth)/
    (tabs)/
    _layout.tsx
  components/
    common/               # Shared buttons, inputs, loaders, modals, etc.
    layout/               # Reusable layout primitives
  features/
    profile/
      components/
      hooks/
      services/
      types/
      utils/
      screens/            # Only if the routing setup needs separate screen files
    home/
  hooks/                  # Truly app-wide hooks
  services/
    api/
    storage/
  store/                  # Global state only
  theme/
    colors.ts
    spacing.ts
    typography.ts
    radius.ts
    index.ts
  localization/
    index.ts
    resources/
  navigation/             # Only when using a navigation solution that needs it
  utils/
  types/
  constants/
assets/
  fonts/
  images/
  icons/
```

Guidelines:

-   Keep route files thin: route files should configure layouts and
    connect routes to feature screens, not contain large business
    workflows.
-   Group code by feature when it belongs to one feature. Put code in
    shared folders only when it is genuinely reused.
-   Avoid deeply nested folders that make files difficult to find.
-   Do not create empty folders or placeholder abstractions without a
    real need.
-   Keep platform-specific files such as `.ios.tsx` or `.android.tsx`
    only when the behaviour genuinely differs.

## 4. Reusable components

-   Build shared components for repeated UI patterns such as buttons,
    text fields, headers, cards, avatars, loaders, empty states, and
    confirmation dialogs.
-   Extract a component when it has a clear responsibility, is reused,
    or makes a complex screen easier to understand. Do not split every
    few lines into a component.
-   Components should have one clear purpose and a small, well-defined
    prop interface.
-   Use explicit TypeScript prop types. Avoid passing large, unrelated
    objects when a component needs only a few values.
-   Keep components configurable through props rather than duplicating
    nearly identical components.
-   Keep API calls and complex business logic out of presentational
    components.
-   Use composition for flexible components instead of adding many
    boolean props that create confusing combinations.
-   Keep shared components independent of feature-specific state where
    possible.
-   Use `React.memo`, `useMemo`, and `useCallback` only when profiling
    or clear render behaviour justifies them. They are not mandatory
    wrappers for every component or function.
-   Ensure interactive elements have accessible labels, roles, and
    appropriate touch targets.

## 5. Theme and design system

All visual styling must use centralized design tokens. Do not scatter
raw colours, spacing values, font sizes, or border radii throughout
screens.

Maintain shared tokens for:

-   Colours: primary, secondary, background, surface, text, muted text,
    border, success, warning, and error.
-   Typography: font families, weights, sizes, line heights, and letter
    spacing.
-   Spacing: a consistent scale for margins, padding, and gaps.
-   Shape: border radii, border widths, and elevations/shadows.
-   Layout: common content widths and screen gutters where appropriate.

Rules:

-   Use theme values in reusable components and screens.
-   Support light and dark themes if the product requires them. Avoid
    hardcoding a colour that becomes unreadable in another theme.
-   Keep colour contrast and text legibility accessible.
-   Do not create slightly different tokens for the same design purpose.
-   If a new token is needed, add it to the theme and use it
    consistently.
-   Respect system appearance only if that matches the product's theme
    behaviour.

Example:

``` ts
// Prefer
<View style={{ backgroundColor: theme.colors.surface, padding: theme.spacing.md }} />

// Avoid
<View style={{ backgroundColor: '#FFFFFF', padding: 17 }} />
```

The example is illustrative; follow the project's actual theme API and
styling conventions.

## 6. Responsive and consistent UI

Every screen must remain usable across supported device sizes,
orientations, pixel densities, and platforms.

-   Prefer Flexbox, percentage-based sizing, `flex`, `minWidth`,
    `maxWidth`, and content-driven dimensions over fixed screen
    coordinates.
-   Use `useWindowDimensions()` when layout genuinely depends on
    available window size. Do not cache dimensions at module scope.
-   Use `SafeAreaView` or the project's safe-area solution for notches,
    status bars, home indicators, and system insets.
-   Use `ScrollView` for small, bounded content and `FlatList` or
    `SectionList` for long or dynamic collections.
-   Prevent text clipping and overlap. Allow labels and content to wrap
    where appropriate.
-   Use `numberOfLines` only when truncation is intentional and
    important information remains accessible.
-   Handle keyboard appearance with an appropriate keyboard-aware layout
    and ensure fields and submit actions remain reachable.
-   Test small and large phones, tablets if supported, portrait and
    landscape if supported, and different text lengths.
-   Avoid assuming every device has the same status bar, navigation bar,
    screen dimensions, or safe-area insets.
-   Use platform-specific styles only for genuine platform differences;
    keep the overall design and behaviour consistent.
-   Verify touch targets, scrolling, modal placement, shadows, fonts,
    and keyboard behaviour on both iOS and Android.
-   Do not stretch images. Use the correct `resizeMode` or image content
    fit for the design.

Avoid relying on a single fixed width or height for an entire screen.
Fixed dimensions are acceptable for small design elements when they are
intentional and validated across supported devices.

## 7. Routing and navigation

Use one consistent navigation approach throughout the app.

-   If the project uses Expo Router, follow file-based routing and its
    layout conventions. Do not introduce a second navigation system for
    ordinary app routes.
-   If the project uses React Navigation directly, follow its
    established navigators and typed route definitions.
-   Centralize route names and parameter types where the chosen
    navigation approach requires it.
-   Use typed route parameters. Validate external or deep-link input
    before trusting it.
-   Keep navigation actions out of low-level reusable UI components
    unless navigation is explicitly part of that component's
    responsibility.
-   Use layouts/groups for shared authentication, tabs, stacks, and
    modal flows rather than repeating configuration.
-   Handle authentication guards and protected routes consistently.
-   Support back navigation and Android hardware back behaviour.
-   Configure deep links and notification navigation deliberately; do
    not navigate using unvalidated payloads.
-   Avoid duplicate screens, inconsistent route names, and hardcoded
    navigation strings scattered through the codebase.
-   Ensure logout, expired sessions, and account changes reset or
    redirect navigation safely.

## 8. Localization and accessibility

All user-facing text must be localizable.

-   Do not hardcode user-facing strings inside screens or components.
    Use the project's translation function and resource files.
-   Organize translation keys consistently by feature or screen.
-   Use descriptive, stable keys rather than using entire sentences as
    keys unless that is the existing convention.
-   Keep interpolation variables named and typed consistently.
-   Support pluralization, dates, times, numbers, currencies, and
    locale-specific formatting.
-   Do not concatenate translated sentence fragments; sentence order
    differs between languages.
-   Allow layouts to accommodate longer translations and right-to-left
    languages if they are in scope.
-   Never translate API keys, internal identifiers, or developer-facing
    logs.
-   Provide accessibility labels, hints, roles, and state for controls
    where needed.
-   Do not communicate status using colour alone. Support screen readers
    and scalable text where possible.

## 9. State management and data flow

-   Use local component state for local UI state.
-   Use the existing global state library only for state shared across
    unrelated screens or features.
-   Keep server state, cached API data, form state, and transient UI
    state conceptually separate.
-   Avoid duplicating the same source of truth in multiple stores or
    components.
-   Keep state updates immutable and predictable.
-   Select only the state a component needs to reduce unnecessary
    renders.
-   Reset user-specific state on logout or account switching.
-   Do not store derived values when they can be safely calculated from
    existing state.
-   Avoid putting large objects, navigation objects, or temporary UI
    state into persistent storage without a clear reason.

## 10. API and error handling

-   Use a centralized API client for base URLs, headers, authentication,
    timeouts, and common response handling.
-   Keep endpoint functions and data transformations in service modules
    rather than directly inside UI components.
-   Define request and response types. Validate untrusted responses at
    runtime when correctness or security requires it.
-   Handle loading, success, empty, offline, timeout, unauthorized, and
    server-error states.
-   Prevent duplicate submissions and repeated requests when a request
    is already in progress.
-   Cancel or ignore obsolete requests when a screen unmounts or its
    request parameters change.
-   Do not expose internal server errors, tokens, or sensitive response
    data to users.
-   Never log passwords, access tokens, refresh tokens, personal data,
    or payment details.
-   Do not retry non-idempotent operations blindly. Use safe retry rules
    and idempotency support where available.
-   Keep API behaviour and backend contracts unchanged unless the task
    explicitly includes backend changes.

## 11. Security and privacy

Treat all client-side input, deep links, notification payloads, API
responses, and persisted data as untrusted.

### Secrets and credentials

-   Never place private API keys, service-role keys, signing
    credentials, private certificates, or backend secrets in the app
    bundle, source code, or public environment variables.
-   Remember that values bundled into a mobile app can be extracted.
    Environment variables are configuration, not a secure vault.
-   Keep privileged operations on a trusted backend.
-   Do not commit `.env` files, keystores, provisioning profiles,
    certificates, or secret files. Add them to `.gitignore` and use an
    appropriate secret-management system in CI/CD.
-   Rotate any credential that has been accidentally exposed.

### Authentication and storage

-   Use established, maintained authentication and cryptography
    libraries; do not invent authentication or encryption algorithms.
-   Store refresh tokens and other sensitive credentials using
    platform-backed secure storage, such as Expo SecureStore, when
    appropriate.
-   Do not store passwords in plaintext.
-   Use short-lived access tokens where supported and handle refresh,
    expiry, logout, and revocation safely.
-   Clear sensitive local data when the user logs out or the account is
    removed.
-   Use AsyncStorage only for non-sensitive preferences or data that
    does not require secure storage.
-   Apply least-privilege permissions. Request device permissions only
    when needed and explain their purpose.

### Network and input safety

-   Use HTTPS for production API traffic.
-   Never disable TLS certificate validation in production.
-   Validate and sanitize user input on both client and server.
    Client-side validation does not replace backend validation.
-   Restrict WebView navigation and injected JavaScript. Do not load
    arbitrary untrusted URLs into privileged WebViews.
-   Validate deep links and notification actions before performing
    sensitive operations.
-   Avoid exposing internal debug screens, test endpoints, or verbose
    production logs.
-   Protect sensitive actions with server-side authorization; hiding a
    button is not authorization.
-   Use rate limiting, abuse prevention, and server-side access controls
    for sensitive endpoints.
-   Review dependencies and remove unused packages. Keep Expo and native
    dependencies patched.

### Privacy

-   Collect only data required for the feature.
-   Request consent and permissions at the appropriate time.
-   Avoid putting personal or sensitive information in analytics events,
    crash reports, URLs, or logs.
-   Follow applicable platform privacy disclosures and the product's
    retention/deletion requirements.

## 12. Performance and memory management

Optimize for smooth interactions, low memory usage, and reliable
behaviour on lower-end devices.

### Rendering and lists

-   Keep render functions simple and avoid expensive calculations during
    render.
-   Avoid unnecessary state updates and broad global-store
    subscriptions.
-   Use `FlatList` or `SectionList` for large collections; provide
    stable keys and avoid creating new inline objects/functions for
    every item when they cause measurable work.
-   Tune list windowing and batch settings only after testing on
    representative devices.
-   Use pagination or incremental loading for large datasets.
-   Avoid rendering hidden screens or large off-screen content
    unnecessarily.
-   Keep images appropriately sized and compressed. Use caching where
    appropriate and avoid loading full-resolution images into small
    thumbnails.
-   Avoid deeply nested views and excessive shadows, blur, or
    transparency in frequently updated areas.

### Effects, subscriptions, and resources

-   Clean up event listeners, timers, subscriptions, animations, and
    other resources when no longer needed.
-   Remove listeners on unmount and avoid registering duplicate
    listeners on repeated renders.
-   Stop media playback, camera, microphone, location, and other
    hardware resources when the feature no longer needs them.
-   Cancel requests where possible or prevent stale results from
    updating unmounted components.
-   Avoid retaining large objects in closures, global stores, or caches
    longer than necessary.
-   Do not create timers or subscriptions during render.
-   Use `useEffect` only for synchronizing with external systems; do not
    use it for values that can be derived during render.

### Media and animations

-   Resize images and video to the required display/export dimensions.
-   Release media resources and stop playback when leaving a screen.
-   Prefer native-driven or UI-thread animations for interactions that
    need to remain smooth, using libraries already compatible with the
    project.
-   Avoid expensive work on the JavaScript thread during gestures and
    animations.
-   Do not keep camera or microphone sessions active in the background
    unless the feature explicitly requires it and platform rules allow
    it.

### Measurement

-   Identify the actual bottleneck before optimizing.
-   Check startup time, screen transition time, list scrolling, memory
    use, image loading, and JavaScript responsiveness.
-   Test release builds on real devices, including a lower-end Android
    device where possible.
-   Do not add memoization everywhere. Measure first and keep
    optimizations that provide a real benefit.

## 13. File size and code organization

Keep files focused and easy to review. There is no universal correct
line count, so treat these ranges as practical review signals, not hard
limits.

  ------------------------------------------------------------------------
  File type                          Suggested range Guidance
  --------------------- ---------------------------- ---------------------
  Small reusable                       30--150 lines One clear
  component                                          responsibility

  Complex reusable                    100--250 lines Split only when
  component                                          responsibilities are
                                                     distinct

  Screen / route                       80--250 lines Extract substantial
                                                     sections and logic

  Custom hook                          20--150 lines Encapsulate one
                                                     coherent behaviour

  Service / API module                 30--200 lines Group related
                                                     endpoint operations

  Utility module                       10--150 lines Keep functions
                                                     cohesive

  Type / schema module                 20--200 lines Group related domain
                                                     types

  Theme / constants                           Varies Separate tokens by
  module                                             purpose as the
                                                     project grows

  Test file                                   Varies Keep tests readable
                                                     and grouped by
                                                     behaviour
  ------------------------------------------------------------------------

Rules:

-   When a file grows beyond roughly 250--300 lines, review whether it
    contains multiple responsibilities. Refactor when doing so improves
    clarity.
-   A file exceeding 400 lines should receive an explicit
    maintainability review, but do not split it mechanically if it is
    still cohesive.
-   Avoid both giant files and excessive one-function files.
-   Keep imports organized and remove unused imports, dead code,
    commented-out implementations, and duplicate styles.
-   Prefer named functions and clear names over cryptic abbreviations.
-   Keep styles close to their component or in a dedicated style module
    when that improves readability.
-   Separate constants, types, hooks, services, and UI when their
    responsibilities are genuinely different.
-   Do not create a new file just to move a few lines without improving
    reuse, testing, or readability.

## 14. TypeScript standards

-   Enable and respect strict TypeScript settings where practical.
-   Define props, API models, navigation parameters, and store types.
-   Avoid `any`, unsafe type assertions, non-null assertions, and broad
    index signatures.
-   Use `unknown` for untrusted values and narrow it before use.
-   Use discriminated unions for state that has distinct statuses, such
    as loading, success, and error.
-   Keep types close to the feature that owns them; move them to shared
    types only when they are truly shared.
-   Do not duplicate types that can be imported from a single source of
    truth.
-   Keep runtime validation for external data where TypeScript alone
    cannot guarantee safety.

## 15. Forms and user interaction

-   Use reusable form controls and centralized validation patterns.
-   Validate required fields, formats, and limits with clear, localized
    messages.
-   Prevent multiple submissions while a request is in progress.
-   Preserve user input when recoverable errors occur.
-   Handle keyboard focus, scrolling, autofill, and appropriate keyboard
    types.
-   Provide visible feedback for success, failure, disabled, and loading
    states.
-   Confirm destructive actions and make cancellation possible where
    appropriate.
-   Ensure controls work with touch, keyboard, and screen readers where
    supported.

## 16. Platform and Expo practices

-   Use Expo-compatible packages and configuration plugins where
    required.
-   Follow the installed Expo SDK's documentation and package versions.
-   Prefer `npx expo install <package>` for packages whose versions
    should match the installed SDK.
-   Do not edit generated native folders or generated files without
    understanding whether the project uses Continuous Native Generation
    and whether the change will persist.
-   Put native configuration in app config or config plugins when
    appropriate.
-   Test permission prompts, status bar, keyboard, push notifications,
    file access, camera, media, and deep links on both iOS and Android.
-   Keep platform-specific code isolated and documented.
-   Verify development, preview, and production build behaviour; a
    feature working in Expo Go does not prove it works in a standalone
    build.
-   Do not assume a native module works in Expo Go. Check whether a
    development build is required.

## 17. Testing and quality checks

Before considering a change complete:

1.  Run TypeScript checks.
2.  Run linting and formatting checks configured by the project.
3.  Run relevant unit or component tests.
4.  Test the changed flow manually on iOS and Android when available.
5.  Test loading, empty, error, offline, and permission-denied states
    where relevant.
6.  Check small and large screen layouts and long localized text.
7.  Verify navigation, back behaviour, deep links, and app resume
    behaviour when affected.
8.  Review logs for warnings, memory leaks, unhandled promise
    rejections, and crashes.
9.  Confirm no secrets, debug code, or sensitive logs were introduced.
10. Review the final diff for unrelated changes and regressions.

If a check cannot be run, state that clearly. Never fabricate test
results.

## 18. Implementation workflow for every task

Follow this sequence:

1.  **Understand:** Restate the requested behaviour and identify
    affected screens, routes, services, state, and platforms.
2.  **Inspect:** Read relevant files and locate existing patterns before
    editing.
3.  **Plan:** Choose the smallest maintainable change. Identify possible
    API, navigation, localization, security, and platform impacts.
4.  **Reuse:** Use existing components, theme tokens, hooks, utilities,
    services, and dependencies.
5.  **Implement:** Keep code typed, modular, localized, responsive, and
    consistent with the project.
6.  **Protect:** Check input validation, authorization assumptions,
    secret handling, storage, permissions, and resource cleanup.
7.  **Verify:** Run relevant checks and test both platforms where
    possible.
8.  **Review:** Remove unused code and inspect the diff for regressions
    or unrelated modifications.
9.  **Report:** Summarize files changed, behaviour delivered, checks
    performed, and anything not verified.

## 19. Definition of done

A task is complete only when applicable items below are satisfied:

-   [ ] Existing project architecture and conventions were followed.
-   [ ] Reusable components and utilities were reused where appropriate.
-   [ ] Theme tokens are used; no unnecessary hardcoded design values
    were added.
-   [ ] All user-facing text is localized.
-   [ ] Routing and navigation follow one consistent approach.
-   [ ] Layout works across supported screen sizes and iOS/Android
    platforms.
-   [ ] Accessibility and keyboard behaviour were considered.
-   [ ] TypeScript types are accurate and avoid unsafe shortcuts.
-   [ ] Loading, empty, success, and error states are handled.
-   [ ] Sensitive data, credentials, and permissions are handled safely.
-   [ ] Effects, listeners, timers, requests, and media resources are
    cleaned up.
-   [ ] Large lists and media are handled efficiently.
-   [ ] No unnecessary dependencies, duplicate code, or unrelated
    changes were introduced.
-   [ ] Relevant checks were run, and unverified items are clearly
    reported.

## 20. Non-negotiable rules

-   Do not rewrite working architecture without a clear technical
    reason.
-   Do not introduce a second theme, localization, routing, API, or
    state-management pattern.
-   Do not hardcode user-facing text or repeated design tokens.
-   Do not expose secrets in client code or logs.
-   Do not trust client-side authorization or validation as the only
    security control.
-   Do not leave listeners, timers, subscriptions, or media resources
    running unnecessarily.
-   Do not use fixed screen dimensions as a substitute for responsive
    layout.
-   Do not add dependencies without checking whether existing project
    tools already solve the problem.
-   Do not sacrifice accessibility, security, or maintainability for a
    quick visual fix.
-   Do not make unrelated changes while implementing a feature.

## Additional guidelines
1. Zustand – Client-side state
- Use Zustand for global client-side state shared across screens.
- Suitable for authentication UI state, user preferences, theme settings, selected filters, and app-level UI state.
- Keep stores separated by feature or responsibility.
- Use selectors to subscribe only to required state and prevent unnecessary re-renders.
- Avoid storing API response data in Zustand when React Query can manage it.
- Use persistence only when required. Use SecureStore for sensitive credentials, not ordinary Zustand persistence.
2. TanStack Query – Server-side state
- Use TanStack Query for API data fetching, caching, synchronization, and server-state management.
- Use useQuery for fetching data.
- Use useMutation for create, update, and delete operations.
- Configure appropriate staleTime, gcTime, retry policies, and refetch behaviour.
- Use query keys consistently and centralize query-key definitions.
- Invalidate or update relevant queries after successful mutations.
- Support pagination and infinite scrolling where needed.
- Handle loading, error, empty, and success states.
- Cancel obsolete queries and prevent stale data from overwriting newer data.
3. Separation of responsibilities
Responsibility	Recommended solution
Global client state	Zustand
API data and caching	TanStack Query
API requests	Centralized Axios/Fetch client
Form state	React Hook Form (when appropriate)
Form validation	Zod (when appropriate)
Sensitive token storage	Expo SecureStore
Local component state	React useState

4. Non-negotiable rules
- Never duplicate server data unnecessarily in Zustand.
- Never create multiple stores for the same state.
- Never fetch API data directly inside components when it should be managed through the query layer.
- Keep query keys predictable and reusable.
- Keep mutations and cache invalidation consistent.
- Avoid unnecessary global state.
- Follow a consistent state-management pattern throughout the application.

**Final expectation:** Every contribution should feel like it belongs to
the same well-engineered application: consistent design, predictable
navigation, localized content, responsive layouts, secure data handling,
and efficient resource usage.
