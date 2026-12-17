# Ruttly Implementation Progress

Updated: 2026-12-17

## Phase 1 — Foundation and brand redesign

**Status: Completed**

### Baseline inspection

- Read `docs/APP_FEATURES_OVERVIEW.md`.
- Inspected Angular root routing, tab routing/layout, theme tokens, app startup/theme application, settings, community feed, telemetry, map, sensor service, API routes/controllers, D1 migrations, and Capacitor/PWA/native app metadata.
- Repositories were clean at the start of this redesign; redesign work remains uncommitted.

### Existing behavior to preserve

- Ionic/Angular/Capacitor cross-platform app and Cloudflare Worker/Express API.
- Device motion and GPS sensing, Bike/Car calibration, local detection history, Android background detection.
- Explicit user-reviewed publishing, community photos in R2, approximate public coordinates, rounded public timestamps.
- Device-persistent server sessions, unique usernames, two-change server limit, user-owned report APIs.
- Light/dark theme preference, data export/clear, speed-gated sensitive actions, map/route UI.

### Files created or modified

- Added `src/app/services/appearance.service.ts` to persist light/dark/system preference, honor the legacy `night` value, follow system theme changes, and set native status-bar appearance.
- Added `src/app/services/appearance.service.spec.ts` for default, legacy, and system-theme behavior.
- Updated app startup and Settings to apply and expose the appearance preference.
- Reworked `src/theme/variables.scss` and `src/global.scss` for the solid Ruttly light/dark palette and shared surfaces.
- Rebranded visible frontend copy and app metadata in the auth, community, dashboard, detection, telemetry, settings, share-card, notification, PWA, Android, and iOS files; preserved package IDs, storage keys, API domains, and URL schemes.
- Updated frontend README and changelog.
- Created the plan, architecture, progress, test, and limitations records as requested.

### Features, API/database changes

- Ruttly brand copy, shared theme tokens, persisted Light/Dark/System appearance, and the five-tab navigation are implemented.
- Legacy routes remain available; Settings is now linked from Profile rather than occupying a primary tab.
- Added real Explore, Report, and Profile pages. Explore loads the public feed and filters its current page by severity; Report creates a categorized public community post; Profile displays authenticated identity and links to account settings without inventing stats.
- Added a Drive dashboard with fresh GPS speed, road-vibration and motion-force readouts. It reuses `SensorDetectionService`; the existing detailed telemetry route remains unchanged and accessible from Drive.
- Added category validation/serialization for community posts and additive D1 migration `0006_community_post_categories.sql`. Existing requests default to `other`.
- Extracted client photo compression into a shared service for existing feed publishing and manual reports.
- Report submission requires authentication, a current GPS fix, a safely-stopped confirmation, and blocks when fresh GPS speed exceeds 5 km/h. Public coordinates/time remain rounded by the API; manual posts are labelled as not sensor-measured.
- Production migrations 0004–0006 and the API/frontend Workers were deployed on 2026-12-17; both production health checks returned HTTP 200. The R2 image bucket was provisioned during API deployment.

### Tests/builds

- Baseline previously validated before this redesign: frontend 23 unit tests, lint, and build passed; API 26 tests and TypeScript build passed; generated Wrangler types were current.
- API `npm run lint` is currently not usable because the repository has no ESLint configuration.
- Frontend tests: 29 passed; frontend lint and production build passed.
- API tests: 27 passed; API TypeScript build passed.
- Local D1 migration 0006 was applied to the local Wrangler database; production migrations 0004–0006 are now also applied. Feed/API smoke checks returned HTTP 200 locally and in production.
- At a 390 × 844 browser viewport, Feed, Explore, Report, Profile, and the five-item bottom bar rendered. The Google Static Maps image was unavailable and the existing fallback appeared.

### Outstanding

- Complete phase 2 feed pagination and supported server-backed filters if product scope requires them; do not simulate follow, like, comment, or save behavior.
- Add a public nearby-hazard API before presenting nearby/radius Explore results.
- Decide whether manual reports should remain public community posts or also create private/civic report records; the current implementation only creates a community post.
- Continue phases 5 and 7–10, then rerun the full validation matrix and update limitations. Android/iOS device and store validation remain outstanding.
- `docs/APP_FEATURES_OVERVIEW.md` now documents the implemented navigation/screens and the new category migration.

## Later phases

Phases 2, 3, 4, 5, and 6 are **In Progress**; phases 7–10 are **Not Started**. Update each phase here with inspected/created/modified files, implemented behavior, API/schema changes, tests/builds, and outstanding blockers. Do not mark a phase complete until its criteria and validation are satisfied.
