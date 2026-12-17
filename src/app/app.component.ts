import { Component } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { PwaUpdateService } from './services/pwa-update.service';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  constructor(private readonly pwaUpdate: PwaUpdateService, private readonly auth: AuthService) {
    const savedTheme = localStorage.getItem('bumpalert_theme');
    const theme = savedTheme === 'night' ? 'night' : 'day';
    this.applyTheme(theme);
    this.pwaUpdate.init();
    this.disableNativeServiceWorker();
    this.configureNativeStatusBar(theme);
    void this.auth.validateStoredSession();
  }

  private applyTheme(theme: 'day' | 'night'): void {
    document.body.classList.toggle('day-mode', theme === 'day');
    document.body.classList.toggle('dark', theme === 'night');
  }

  private configureNativeStatusBar(theme: 'day' | 'night'): void {
    if (!Capacitor.isNativePlatform()) return;

    void StatusBar.setOverlaysWebView({ overlay: false }).catch((error) => {
      console.warn('BumpAlert: unable to configure native status bar layout', error);
    });
    void StatusBar.setBackgroundColor({ color: theme === 'night' ? '#202522' : '#f3f5f2' }).catch((error) => {
      console.warn('BumpAlert: unable to configure native status bar color', error);
    });
    void StatusBar.setStyle({ style: theme === 'night' ? Style.Light : Style.Dark }).catch((error) => {
      console.warn('BumpAlert: unable to configure native status bar icons', error);
    });
  }

  private disableNativeServiceWorker(): void {
    if (!Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) {
      return;
    }

    void navigator.serviceWorker.getRegistrations()
      .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
      .catch((error) => {
        console.warn('BumpAlert: unable to unregister the native service worker', error);
      });
  }
}
