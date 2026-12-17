# Ruttly Implementation Plan

Updated: 2026-12-17

## Status key

- **In Progress** — active work; not complete until implementation and validation pass.
- **Not Started** — not yet implemented.
- **Completed** — implementation and required validation are recorded in the progress and test reports.
- **Blocked** — cannot be completed without a documented external prerequisite.

## Baseline

The existing application is Ionic/Angular/Capacitor with a Cloudflare Worker + Express API, D1, and R2. The redesign adds Feed, Explore, Report, Drive, and Profile tabs while keeping Settings secondary. Existing behavior includes local motion/GPS detection, local history, a public community feed, optional community-post photos, account sessions, and a map/route planner. See [APP_FEATURES_OVERVIEW.md](./APP_FEATURES_OVERVIEW.md) for current capabilities and source locations.

## Ordered phases

| Phase | Status | Outcome |
|---|---|---|
| 1. Foundation and brand redesign | Completed | Ruttly identity, shared tokens, five-section navigation, preserved routes, baseline docs; frontend tests/lint/build passed. |
| 2. Community feed and social experience | In Progress | Existing feed/composer retained, categorized posts added, loading and error states verified; pagination and social engagement remain out of scope until backed by APIs. |
| 3. Explore and road intelligence | In Progress | Public feed discovery with latest/high-impact filters and approximate-location handoff; nearby/radius search awaits a public API. |
| 4. Reporting and hazard creation | In Progress | Authenticated public community report with category, optional photo/note, GPS location, stop confirmation, speed gate, and approximate public coordinates. |
| 5. Drive mode and telemetry | In Progress | New speedometer-style Drive dashboard reuses the sensor engine and displays fresh GPS speed, vibration, and motion force; detailed telemetry stays accessible. |
| 6. Profile, authentication, and account | In Progress | Account identity and settings access added; backend profile metrics are unavailable and intentionally omitted. |
| 7. Notifications and retention | Not Started | Notifications only for real events; in-app model and delivery dependencies documented. |
| 8. Backend and security review | Not Started | Worker/API/D1/R2 review and focused fixes/migrations/tests. |
| 9. Performance, accessibility, and quality | Not Started | Lifecycle, mobile/network, accessibility, and consistent error-state review. |
| 10. Testing and release readiness | Not Started | Full available build/test validation and accurate device/store limitations. |

## Guardrails

- Keep the existing Angular, Ionic, Capacitor, Worker/Express, D1, and R2 architecture.
- Preserve package IDs, API URLs, Cloudflare names, and storage keys unless a change is essential.
- Do not fake persistence, community engagement, notification events, or trip metrics.
- Do not publish local detections without explicit user confirmation.
- Keep exact location private in public content.
- Do not run destructive production migrations or claim deployment/store readiness without verification.
