import { Component } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { PwaUpdateService } from './services/pwa-update.service';
import { AuthService } from './services/auth.service';
import { AppearanceService } from './services/appearance.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  constructor(
    private readonly pwaUpdate: PwaUpdateService,
    private readonly auth: AuthService,
    private readonly appearance: AppearanceService,
  ) {
    this.pwaUpdate.init();
    this.disableNativeServiceWorker();
    void this.auth.validateStoredSession();
  }

  private disableNativeServiceWorker(): void {
    if (!Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) {
      return;
    }

    void navigator.serviceWorker.getRegistrations()
      .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
      .catch((error) => {
        console.warn('Ruttly: unable to unregister the native service worker', error);
      });
  }
}
