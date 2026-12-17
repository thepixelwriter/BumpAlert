# BumpAlert

BumpAlert is a mobile-first road hazard detection application that uses device motion sensors and GPS telemetry to identify bumps, potholes, and other road anomalies. It records the event location and impact data, presents the results on a map and telemetry dashboard, and creates shareable grievance cards for civic reporting.

## Features

- Detects road impacts from accelerometer and motion sensor data.
- Supports separate Bike and Car detection profiles.
- Uses GPS speed, location accuracy, and elevation changes to improve detection confidence.
- Continues detection through the native Android background detection service.
- Displays live acceleration, gyroscope, compass, GPS, speed, and elevation telemetry.
- Stores detected events locally for review.
- Shows detected hazards and nearby reports on Google Maps.
- Creates shareable anomaly cards with Google Street View imagery when available.
- Falls back to Google satellite imagery when Street View coverage is unavailable.
- Provides a Google Maps location link with each shared anomaly.
- Keeps sharing manual: edit a single or multi-report draft and finish the share inside the app you choose.
- Supports light and dark display modes.
- Includes a service worker for the web/PWA build and Cloudflare Pages deployment configuration. Android APK updates are delivered through a newly installed APK, not the PWA update prompt.

## Sharing and report privacy

Detected reports stay on the device unless you explicitly choose a share or export action. BumpAlert does not post, upload, or submit a share draft for you, and it does not use social-platform login or posting APIs.

The Share preview lets you edit or clear an English/Hindi caption, include or omit the image and Maps link, and choose exact coordinates or an approximate area. The system share sheet can attach the generated image on supported native platforms. X, WhatsApp, and Telegram buttons open a prefilled draft for you to review and submit; Facebook copies the text and asks you to paste it yourself. Selecting an app does not mark a report Shared. You may set that status manually after sharing.

Share, edit, export, and clear actions are disabled unless a fresh GPS speed reading is at or below 5 km/h. Authority suggestions are optional and off until selected. The editable catalog is `src/assets/data/authorities.json`; it is intentionally empty until verified contact details and their `lastVerified` dates are supplied.

### Manual sharing QA checklist

- **Android:** At a fresh speed reading of 0-5 km/h, open a report preview; edit and clear the caption; switch English/Hindi; toggle image and Maps link; switch exact/approximate location; inspect the attached image in the native share sheet; choose an app and verify BumpAlert does not submit the content. Confirm “Mark as Shared” is manual. At speeds above 5 km/h and with stale/missing GPS speed, verify share, edit, export, and clear controls are disabled.
- **iOS:** Repeat the Android checks on an iOS build, including image attachment, share-sheet dismissal, and manual status behavior. Capacitor plugin synchronization includes iOS, but device/build validation was not performed; building the iOS app requires macOS and Xcode.
- **Web:** Verify the browser share sheet when supported; confirm prefilled X/WhatsApp/Telegram drafts remain user-submitted; confirm Facebook copies text rather than pre-filling a post; test copy-text/link fallbacks, popup blocking, unavailable imagery, address lookup errors, approximate coordinates, and the live X character counter (280 maximum).

### Android startup QA checklist

- Verify dark-theme status-bar icons are visible, and switch between day/night themes to confirm the status bar follows the selected theme.
- With Android Location Services disabled, start detection and verify BumpAlert explains that GPS is off and offers to open Android Location settings. Motion sensing can continue without GPS, but reports will lack an accurate fix.
- Confirm Android APKs do not show the PWA “Update available” prompt. Install a new APK to receive native app updates; web/PWA deployments continue to use the service-worker prompt.

## Tech Stack

Client

- TypeScript
- Angular 20
- Ionic Angular 8
- Capacitor 8
- RxJS
- Google Maps JavaScript API
- Google Maps Static API
- Street View Static API
- Angular Service Worker

Native platforms

- Android
- iOS
- Capacitor Motion
- Capacitor Geolocation
- Capacitor Filesystem
- Capacitor Share
- Capacitor Status Bar

Deployment and tooling

- Cloudflare Pages and Wrangler
- Angular CLI
- ESLint

## Project Structure

```text
bumpAlert/
  src/                  Ionic Angular client source
  android/              Capacitor Android project
  ios/                  Capacitor iOS project
  public/               Static public assets
  scripts/              Build and environment scripts
  wrangler.jsonc        Cloudflare deployment configuration
```

## Getting Started

### Prerequisites

Install the following before starting development:

- Node.js 20 or newer
- npm
- Git
- Xcode and CocoaPods for iOS development
- Android Studio and a configured JDK for Android development

A Google Cloud project with billing enabled is required for Google Maps features.

### Clone the repository

```bash
git clone https://github.com/thepixelwriter/BumpAlert.git
cd BumpAlert
```

### Configure the Google Maps API key

Create a `.env` file in the client repository root:

```dotenv
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

The build script reads this value and generates the local runtime environment file. Do not commit `.env` or generated runtime credentials.

Enable the following Google Maps Platform APIs for the key:

- Maps JavaScript API
- Maps Static API
- Street View Static API
- Places API

Billing must be enabled. For browser builds, restrict the key to approved HTTP referrers. For native Capacitor builds, use an appropriate native application restriction or a separate key that is restricted according to the platform configuration. The Maps Static and Street View Static requests must also be allowed by the key restrictions.

### Install and run the client

```bash
cd BumpAlert
npm install
npm start
```

The local development app normally runs at `http://localhost:4200`.

To create a production build:

```bash
npm run build
```

To run the client tests:

```bash
npm test
```

To run linting:

```bash
npm run lint
```

### Native development

After installing client dependencies, sync the web application with Capacitor:

```bash
cd BumpAlert
npm run build
npx cap sync
```

Native builds use `https://api.bumpalert.thepixelwriter.com/api` over HTTPS. The Android WebView origin is configured as `https://localhost`, and iOS uses `capacitor://localhost`; both origins are allowlisted by the API.

Open the native project in its platform IDE:

```bash
npx cap open android
npx cap open ios
```

Native builds require the relevant platform SDK, signing configuration, and device permissions for motion and location access.

## How to Contribute

Contributions are welcome. Start by reviewing the open issues and existing discussions to understand current priorities.

1. Fork the repository.
2. Clone your fork locally.
3. Create a focused branch from `main`.
4. Install the required app dependencies.
5. Make the change and add or update tests where appropriate.
6. Run the relevant build, test, and lint commands.
7. Push your branch to your fork.
8. Submit a pull request with a clear description of the change and its validation.

Please keep pull requests focused, avoid committing credentials or generated build output, and document any platform-specific setup requirements.

## License

This project is licensed under the MIT License.
