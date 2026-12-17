# Ruttly: Current App Overview

**Purpose:** Product and engineering handoff for another coding agent.  
**Updated:** 2026-12-17

Ruttly is a mobile-first road-anomaly detection and sharing app. It uses a phone's motion sensors and GPS to detect road impacts, keeps detections available for review, and lets a signed-in user share a categorized road update with the community or prepare a grievance/share card.

## At a glance

- **Frontend:** Ionic + Angular + Capacitor; Android and iOS builds plus a web/PWA experience.
- **Backend:** Cloudflare Worker running an Express API, with D1 for relational data and R2 for community-post photos.
- **Navigation:** Five primary tabs: **Feed**, **Explore**, **Report**, **Drive**, and **Profile**. Settings remains available from Profile. Legacy `/tabs/ride` links redirect to detailed Telemetry.
- **Visual direction:** Mobile-first, solid-color light theme by default, configurable light/dark/system appearance.
- **Safety/privacy:** Exact location stays in the user's local detection record; community posts use approximate coordinates and rounded event times. Sharing/review actions are gated by recent GPS speed.

## Product and data flow

```mermaid
flowchart LR
  Phone[Phone motion sensors + GPS] --> App[Capacitor / Angular app]
  App --> Local[Local detection history]
  Local --> Review[Telemetry review and share preview]
  Review -->|User confirms post| API[Cloudflare Worker API]
  API --> D1[(D1: users, sessions, reports, community posts)]
  API --> R2[(R2: community photos)]
  API --> Feed[Public community feed]
  Feed --> App
  Review -->|User chooses share target| Native[Native/browser share handoff]
```

The app does not silently publish an anomaly: the user reviews and confirms a community post or share action. A share handoff is not equivalent to a third-party post being submitted.

## Main navigation

```text
                         ┌─────────────────┐
                         │ Sign in / Create│
                         │ account (when   │
                         │ needed)         │
                         └────────┬────────┘
                                  │
        ┌───────────────────┼───────────────────────────────┐
        │                   │                               │
  ┌─────▼────┐       ┌──────▼──────┐                 ┌──────▼─────┐
  │ Feed     │       │ Explore     │                 │ Profile    │
  └─────┬────┘       └─────────────┘                 └──────┬─────┘
        │                  │                                │
  ┌─────▼────┐       ┌──────▼──────┐                 ┌──────▼─────┐
  │ Report   │       │ Drive       │                 │ Settings   │
  └──────────┘       └─────────────┘                 └────────────┘
```

Feed, Explore, Report, Drive, and Profile are mobile bottom tabs. Settings is a secondary route linked from Profile. The map remains a separate full-screen route. Authentication is available at `/auth`; legacy tab paths remain available as redirects.

## Screen sketches and behavior

### 1. Road feed tab (`/tabs/community`)

```text
┌─────────────────────────────────────┐
│ Ruttly                      @user / Sign in │
│ ROAD COMMUNITY                      │
│ Community feed                      │
│ [LIVE MONITORING]     [impact] [Pause]      │
│                                     │
│ New detections (when present)       │
│ [severity + G + time]          [Post]│
│ [Show more / Show less]             │
│                                     │
│ Latest road updates          [Refresh]│
│ ┌ @username · age · ROAD UPDATE ┐   │
│ │ Caption                       │   │
│ │ User photo OR satellite map   │   │
│ │ Impact, approximate area/time │   │
│ │ [Map]             [Share card]│   │
│ └───────────────────────────────┘   │
│ Privacy note                        │
├────────┬─────────┬────────┬───────┬────────┤
│ Feed   │ Explore │ Report │ Drive │ Profile│
└────────┴─────────┴────────┴───────┴────────┘
```

- Shows public community posts, each with a unique public username, optional caption, impact severity/G-force, rounded event time, and approximate location.
- Offers refresh/retry and an empty-feed state.
- Displays locally detected hazards awaiting user action; only one is initially shown when there are several, with an expand/collapse control.
- The signed-in user can open a post preview, add an optional photo from the camera/library, or keep the default satellite-map preview, then publish.
- Uploaded photos are compressed in the client before sending. If a static map cannot load, the UI shows an unavailable state and an **Open map** action.
- “Share card” opens a user-controlled share flow; the app does not submit a post to another social network.

### 2. Explore tab (`/tabs/explore`)

```text
┌─────────────────────────────────────┐
│ Explore                     [Refresh]│
│ ROAD INTELLIGENCE                    │
│ Explore updates                      │
│ [Latest]        [High impact]         │
│ ┌ Photo or compact no-photo state ┐  │
│ │ @username · time                │  │
│ │ Hazard type · severity          │  │
│ │ Caption · approximate location  │  │
│ │ [Open approximate location]     │  │
│ └─────────────────────────────────┘  │
├────────┬─────────┬────────┬───────┬────────┤
│ Feed   │ Explore │ Report │ Drive │ Profile│
└────────┴─────────┴────────┴───────┴────────┘
```

- Loads the real public community feed and provides latest/high-impact filters.
- Displays supported hazard categories, severity, optional photos, captions, and approximate coordinates.
- Opens the approximate location in Google Maps. Nearby/radius search is not implemented because no public nearby endpoint exists.

### 3. Report tab (`/tabs/report`)

```text
┌─────────────────────────────────────┐
│ Report a hazard                     │
│ [Hazard type] [Impact level]         │
│ [Optional note]                      │
│ [Add photo]                          │
│ [Use current location]               │
│ [Safely stopped confirmation]        │
│ [Publish road report]                │
├────────┬─────────┬────────┬───────┬────────┤
│ Feed   │ Explore │ Report │ Drive │ Profile│
└────────┴─────────┴────────┴───────┴────────┘
```

- Creates an authenticated public community post with hazard category, impact level, optional caption/photo, and current GPS location.
- Requires an explicit safely-stopped confirmation and blocks submission when a fresh GPS speed exceeds 5 km/h.
- API storage rounds the public coordinates and timestamp. Manual reports have no measured G-force; the feed identifies them as not sensor-measured.
- This is a community post, not a submission to a government/civic agency.

### 4. Drive tab (`/tabs/drive`)

```text
┌─────────────────────────────────────┐
│ Drive                 [Telemetry] [Map]│
│ LIVE DRIVE                 [Monitoring]│
│          (GPS speed arc)              │
│             0 km/h                    │
│   [Road vibration] [Motion force]     │
│ [Monitoring toggle]                   │
│ [Detailed telemetry]                  │
├────────┬─────────┬────────┬───────┬────────┤
│ Feed   │ Explore │ Report │ Drive │ Profile│
└────────┴─────────┴────────┴───────┴────────┘
```

- Shows fresh GPS-derived speed in km/h, road vibration above gravity, and live motion force using the existing sensor engine.
- Supports starting/pausing sensing and opening the map or the detailed telemetry route.
- The detailed telemetry screen remains available at `/tabs/drive/telemetry`; the legacy `/tabs/telemetry` path redirects there and the Drive tab stays selected.
- Recent detections can be selected, shared as grievance cards, confirmed, dismissed, or exported as CSV/JSON.
- Actions that edit, clear, export, or share reports require an appropriate recent GPS speed reading; the UI explains when actions are unavailable.
### 5. Profile tab (`/tabs/profile`)

```text
┌─────────────────────────────────────┐
│ Profile                     [Settings]│
│              (avatar)                │
│             Name                     │
│             @username                │
│             email                    │
│ [Account and app settings]           │
│ [Sign out]                           │
├────────┬─────────┬────────┬───────┬────────┤
│ Feed   │ Explore │ Report │ Drive │ Profile│
└────────┴─────────┴────────┴───────┴────────┘
```

- Displays the authenticated account identity, or a sign-in entry point.
- Links to account/theme settings. Contribution counts are intentionally omitted because the API does not provide those metrics.

### 6. Settings (`/tabs/settings`)

```text
┌─────────────────────────────────────┐
│ Ruttly                               │
│ Settings                             │
│ [Account: @username / Sign in]       │
│ [Username editor + availability]     │
│ [Appearance: Light | Dark | System]  │
│ [Vehicle mode: Bike | Car]           │
│ [Sensing status + live sensor values]│
│ [Motion permission]                  │
│ [Keep screen awake] [Impact haptics] │
│ [Export data] [Privacy] [Terms]      │
│ [Clear local ride data]              │
│ [Back to Profile]                    │
└─────────────────────────────────────┘
```

- Lets the user choose Light, Dark, or System appearance (light is the default), vehicle profile, screen wake behavior, and impact haptics.
- Shows sensing and permission status, and provides local data export/clear actions and privacy/safety information.
- A signed-in user can set a unique username. Availability is checked while editing; the server enforces a maximum of two changes.

### 7. Authentication (`/auth`)

```text
┌───────────────────────────────┐
│ Ruttly                        │
│ Welcome back / Join community │
│ [Sign in | Create account]    │
│ [Email or username]           │
│ [Display name / email*]       │
│ [Password]                    │
│ [Sign in / Create account]    │
│ Back to road feed             │
└───────────────────────────────┘
* Registration fields only
```

- The current screen supports email-or-username login and account registration with a chosen username.
- Google sign-in and password-recovery endpoints exist in the API, but the current auth screen does not expose those flows.
- Auth sessions are persisted per device and remain active until logout or password change/reset.
- Email is private; the username is the public community identity.

### 8. Map and share flows

- The map screen displays the user's location and hazard markers, and includes destination search/route-planning state. It can show an error banner if the Google Maps integration cannot load.
- Feed and telemetry actions open the map for a road update or current location.
- The community post composer supports a camera/library image, preview/removal, optional text, and user confirmation before posting.
- Grievance/share cards support manual editing and handoff through native/browser sharing. Users remain responsible for submitting content in the selected external app.

## Frontend capabilities

| Area | Current behavior |
|---|---|
| Motion detection | Accelerometer/motion input with Bike/Car profiles, live impact values, local detection history, and background Android detection integration. |
| GPS | Location and speed readings support detection context and safety gating; location accuracy is shown where available. |
| Local records | Detections are kept on-device for review/export; community publication is a separate, user-confirmed action. |
| Community | Authenticated post creation, public feed, optional compressed photo, hazard category, approximate public location, and share-card actions. |
| Themes | Light default and configurable light/dark/system appearance; Ionic toasts use theme-aware colors. |
| Native behavior | Capacitor Android/iOS support; iOS shake-to-edit is disabled to avoid the system Undo Typing prompt. |
| Mobile UX | Bottom-tab navigation and compact sensor/feed layouts are designed for narrow screens; web remains supported. |

## Backend capabilities

The API is an Express application hosted by a Cloudflare Worker (`nodejs_compat`), with D1 and R2 bindings.

### API routes

| Route | Purpose | Auth |
|---|---|---|
| `GET /api/health` | Health and database status | No |
| `POST /api/auth/register` | Register an account | No |
| `POST /api/auth/login` | Sign in by email or username | No |
| `POST /api/auth/google` | Google sign-in | No |
| `GET /api/auth/session` | Validate a stored session | Yes |
| `POST /api/auth/logout` | Revoke the current device session | Yes |
| `GET /api/auth/username-availability?username=...` | Check username availability and remaining changes | Yes |
| `PATCH /api/auth/username` | Change username (maximum two changes) | Yes |
| `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` | Password recovery | No |
| `POST /api/reports` | Submit a report | Yes |
| `GET /api/reports`, `/nearby`, `/:id` | Read a user's reports / nearby reports | Yes |
| `PATCH /api/reports/:id/status` | Update a report status | Yes |
| `GET /api/community/feed` | Read public community posts | No |
| `POST /api/community/posts` | Publish an authenticated categorized community post | Yes |
| `GET /api/community/images/:photoKey` | Read a public post image | No |
| `/api/swagger` and `/api/swagger.json` | Interactive and raw API documentation | No |

### Storage and safeguards

- **D1:** users, per-device auth sessions, password-reset records, road reports, and categorized community posts.
- **R2:** public community-photo objects; the Worker binding is `COMMUNITY_IMAGES`.
- Community post coordinates are rounded to three decimal places and event times to 15-minute intervals before storage. Posts are limited to 25 per account per hour.
- Optional JPEG, PNG, or WebP uploads are limited to 768 KiB after client compression. JSON bodies are limited to 2 MiB.
- API rate limits are 120 requests/minute per client IP overall and 10 requests/minute for sign-in and other authentication actions. The authenticated username-availability request uses the general limit so live editing is practical.
- Authenticated report data is scoped by user ID. Password reset revokes active sessions; logout revokes the current device session.
- API responses are non-cacheable except community photo objects, which use immutable caching.

## Local development and deployment notes

- Frontend local preview: `http://localhost:8100`
- Local Worker API: `http://localhost:8787`
- Local D1 migrations are in `BumpAlertAPIs/migrations`; migration `0006_community_post_categories.sql` adds a constrained hazard category to public posts.
- Before deploying photo uploads, create the Cloudflare R2 bucket `bumpalert-community-images` and ensure the Worker has the `COMMUNITY_IMAGES` binding.
- Satellite-map snapshots require an authorized Google Static Maps API key with the required API and billing setup. If that is unavailable, the UI provides a fallback rather than blocking the feed.
- Production deployment, native store submission, and on-device iOS behavior must be validated separately; this overview does not mean they have been deployed or certified.

## Useful source locations

- Frontend tabs: `src/app/tabs/tabs.page.html`, `src/app/tabs/tabs-routing.module.ts`
- Feed and post composer: `src/app/pages/community/`
- Explore, reporting, and profile: `src/app/pages/explore/`, `src/app/pages/report/`, `src/app/pages/profile/`
- Drive dashboard: `src/app/pages/drive/`
- Telemetry and review: `src/app/pages/review/`
- Settings and username editor: `src/app/pages/settings/`
- Authentication UI/services: `src/app/pages/auth/`, `src/app/services/auth.service.ts`
- API routes: `BumpAlertAPIs/src/routes/`
- API controllers: `BumpAlertAPIs/src/controllers/`
- Worker/D1/R2 configuration: `BumpAlertAPIs/src/worker.ts`, `BumpAlertAPIs/wrangler.jsonc`, `BumpAlertAPIs/migrations/`
