# Ruttly Architecture Notes

Updated: 2026-12-17

## Current architecture

```mermaid
flowchart LR
  Native[Android / iOS Capacitor] --> Angular[Ionic Angular client]
  Web[Web / PWA] --> Angular
  Angular --> Sensors[SensorDetectionService: motion + GPS]
  Sensors --> Local[(On-device detection history)]
  Angular --> API[Cloudflare Worker: Express API]
  API --> D1[(D1: users, sessions, reports, community_posts)]
  API --> R2[(R2: community images)]
  Angular --> Maps[Google Maps / Static Maps]
```

## Frontend boundaries

- `src/app/pages/community/`: public feed, locally detected items awaiting user review, community publish composer.
- `src/app/pages/explore/`: public-feed discovery with latest/high-impact filters and approximate Google Maps handoff.
- `src/app/pages/report/`: authenticated community report creation using the shared image compression and community API services.
- `src/app/pages/drive/`: speedometer-style live dashboard reusing the existing sensor/GPS engine; detailed telemetry remains at `/tabs/telemetry`.
- `src/app/pages/profile/`: account identity and access to secondary settings.
- `src/app/pages/review/`: telemetry, local detection history actions, export, and grievance share preview.
- `src/app/pages/settings/`: username, theme, vehicle mode, sensing controls, permissions, data/privacy actions.
- `src/app/pages/map/`: map and destination/route UI. Map access depends on Google Maps configuration.
- `src/app/services/sensor-detection.service.ts`: the shared sensor/GPS engine. Do not create a second sensor engine.
- `src/app/services/telemetry.service.ts`: in-memory telemetry clustering and local report action facade.
- `src/app/services/community.service.ts`: community feed, post publishing, and image URL access.
- `src/app/services/auth.service.ts`: client session restoration and authenticated account operations.

Current primary navigation is Feed, Explore, Report, Drive, and Profile; Settings is a secondary route. The map is a separate route; legacy dashboard/detection/trip links remain redirects.

## Backend boundaries

- `BumpAlertAPIs/src/worker.ts`: Worker entry point, request limits, D1 and R2 bindings, Express request forwarding.
- `BumpAlertAPIs/src/app.ts`: CORS, security headers, JSON body limit, route mounting, common errors/logging.
- `BumpAlertAPIs/src/routes/`: auth, reports, community, health, and Swagger routes.
- `BumpAlertAPIs/src/controllers/`: D1-backed report and community behavior; auth behavior is currently implemented in `auth.routes.ts`.
- `BumpAlertAPIs/src/db/sqlite.ts`: D1-like query adapter.
- `BumpAlertAPIs/migrations/`: additive D1 schema history through migration 0006.
- `BumpAlertAPIs/wrangler.jsonc`: Worker, D1, rate-limit, CORS, route, and R2 bindings.

## Current data and privacy boundaries

- `reports` and `auth_sessions` are scoped by authenticated user ID.
- Community posts are public and include a username, caption, category, severity, optional measured G-force, approximate coordinates, rounded event time, and optional R2 photo key.
- Community photo objects are publicly retrievable by an unguessable UUID key and have immutable caching.
- Public community coordinates are rounded to three decimal places and event times to 15-minute intervals.
- Community post feed currently has offset pagination only; it has no follow graph, comments, saves, confirmation count, or notification event model.
- Public Explore filters only the fetched community page. `GET /api/reports/nearby` remains authenticated and user-scoped; it is not a public nearby-hazard endpoint.
- The new Report screen publishes a public community post; it does not submit to civic agencies or the separate user-owned reports API.

## Planned navigation target

```text
Feed ─ Explore ─ Report ─ Drive ─ Profile
                         │                 └─ Settings / Notifications
                         └─ shared sensor/report APIs
```

New screens must reuse existing services and report data where possible. New social/notification capabilities require real authorization, D1 schema, validation, indexes, and tests rather than client-only counters.
