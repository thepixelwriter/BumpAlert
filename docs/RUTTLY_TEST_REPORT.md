# Ruttly Test Report

Updated: 2026-12-17

## Baseline before redesign

The following results came from validation of the current committed BumpAlert changes before starting the Ruttly redesign:

| Check | Result |
|---|---|
| Frontend unit tests | Passed: 23 tests |
| Frontend lint | Passed |
| Frontend build | Passed |
| API tests | Passed: 26 tests |
| API TypeScript build | Passed |
| Wrangler generated types check | Passed |
| API lint | Not available: ESLint reports that the API repository has no configuration file |
| Local API health | Passed at the time checked; D1 reported healthy |
| R2 production provisioning | Not verified/provisioned |
| Google Static Maps | Local browser referrer was rejected; graceful fallback displayed |
| iOS physical-device validation | Not performed |

## Redesign validation

| Check | Command | Result |
|---|---|---|
| Frontend unit tests | `npm test -- --watch=false` | Passed: 29 tests, including GPS freshness, report safety gates, and monitoring-toggle transitions. |
| Frontend lint | `npm run lint` | Passed. |
| Frontend production build | `npm run build` | Passed with the Feed/Explore/Report/Drive/Profile routes and lazy modules. |
| API tests | `npm test` | Passed: 27 tests, including category serialization/default behavior. |
| API TypeScript build | `npm run build` | Passed with category migration/controller changes. |
| Local D1 migration | `npx wrangler d1 migrations apply bumpalert-db --local` | Applied `0006_community_post_categories.sql` locally only. |
| Local frontend/API | `http://localhost:8100`, `http://localhost:8787/api/health` | Both returned HTTP 200; public feed loaded after applying the local migration. |
| Wrangler type check | `npx wrangler types src/worker-configuration.d.ts --check` | Passed; tracked Worker types match the current config. |
| Mobile browser check | Integrated browser, 390 × 844 viewport | Feed, Explore, Report, Drive, Profile and five-item tab bar rendered; map snapshot was unavailable and the existing fallback appeared. |
| Production D1 migrations | `npx wrangler d1 migrations apply bumpalert-db --remote` | Applied migrations 0004–0006; follow-up migration list reports none pending. |
| API deployment | `bumpalert-api` Worker | Deployed version `9b0238fa-53ec-4694-8c2c-0c8c56446828`; `/api/health` returned HTTP 200 with database healthy. |
| Frontend deployment | `bumpalert-web` Worker | Deployed version `85624bd0-9a7f-4494-a1b0-944cf447e9ac`; production site returned HTTP 200. |
| Production image storage | Cloudflare R2 | `bumpalert-community-images` bucket provisioned and bound; end-to-end production photo upload was not exercised. |

Store submission and physical-device validation have not been performed.
