import { WebPlugin } from '@capacitor/core';
import type { BackgroundBumpDetectionPlugin, BackgroundBumpReport } from './background-bump-detection';

/** No-op web/PWA fallback - the browser suspends JS entirely while backgrounded, so there's nothing to bridge to. */
export class BackgroundBumpDetectionWeb extends WebPlugin implements BackgroundBumpDetectionPlugin {
  async start(): Promise<{ locationEnabled: boolean }> {
    // Intentionally empty.
    return { locationEnabled: true };
  }

  async stop(): Promise<void> {
    // Intentionally empty.
  }

  async isLocationEnabled(): Promise<{ locationEnabled: boolean }> {
    return { locationEnabled: true };
  }

  async openLocationSettings(): Promise<void> {
    // Location Services are managed by the browser on web platforms.
  }

  async drainReports(): Promise<{ reports: BackgroundBumpReport[] }> {
    return { reports: [] };
  }
}
