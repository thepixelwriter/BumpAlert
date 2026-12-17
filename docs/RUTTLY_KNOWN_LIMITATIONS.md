# Ruttly Known Limitations

Updated: 2026-12-17

## Existing product/API gaps

- The community feed has no backend support for following, comments, saved posts, community confirmations, or user contribution aggregates. Do not present these as persisted features until API/schema support exists.
- Community feed supports offset pagination but no cursor-based pagination, server-backed nearby/category filters, or following feed. Explore filters the currently fetched page only.
- The current nearby reports endpoint is authenticated and returns only the caller's reports; it cannot power public Explore.
- The reports API stores detected hazards but does not accept a manual category, description, or attached report image. The Report screen creates categorized public community posts instead; it does not submit to civic agencies.
- There is no notification table/event pipeline, read/unread API, preference API, or push-notification provider setup.
- Profile metrics such as confirmed/resolved public contributions are not currently available from a public user/profile API and are intentionally not fabricated.
- The auth UI currently exposes username/email sign-in and registration. Google sign-in and password-recovery endpoints exist, but corresponding UI flows are not currently exposed.

## External and release dependencies

- The production `bumpalert-community-images` R2 bucket and binding are provisioned; the production photo-upload flow has not been exercised end to end.
- Satellite-map snapshots require a properly authorized Google Static Maps API key, enabled API, and billing. The current local origin was not accepted by the configured Maps key.
- Android/iOS builds and store submission require native permission, lifecycle, signing, and physical-device validation. iOS builds require macOS/Xcode; no device validation is claimed.
- Push notifications require provider credentials and platform token registration; none are currently configured.
- The current API lint script has no repository ESLint configuration.
- Production migrations 0004–0006 and the redesigned Workers are deployed. Phases 7–10, physical-device validation, and store readiness remain outstanding; treat further production changes as release actions.
