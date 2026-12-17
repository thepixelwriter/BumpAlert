import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export type ThemePreference = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'bumpalert_theme';
const LIGHT_STATUS_BAR = '#F5F6F8';
const DARK_STATUS_BAR = '#17191D';

@Injectable({ providedIn: 'root' })
export class AppearanceService {
  private readonly darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  private preference = this.restorePreference();

  constructor() {
    this.apply();
    this.darkModeQuery.addEventListener('change', () => {
      if (this.preference === 'system') {
        this.apply();
      }
    });
  }

  get currentPreference(): ThemePreference {
    return this.preference;
  }

  setPreference(preference: ThemePreference): void {
    this.preference = preference;
    localStorage.setItem(THEME_STORAGE_KEY, preference);
    this.apply();
  }

  private restorePreference(): ThemePreference {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'night' || saved === 'dark') {
      return 'dark';
    }
    if (saved === 'system') {
      return 'system';
    }
    return 'light';
  }

  private apply(): void {
    const isDark = this.preference === 'dark'
      || (this.preference === 'system' && this.darkModeQuery.matches);
    document.body.classList.toggle('day-mode', !isDark);
    document.body.classList.toggle('dark', isDark);
    this.updateNativeStatusBar(isDark);
  }

  private updateNativeStatusBar(isDark: boolean): void {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    void StatusBar.setOverlaysWebView({ overlay: false }).catch((error) => {
      console.warn('Ruttly: unable to configure native status bar layout', error);
    });
    void StatusBar.setBackgroundColor({ color: isDark ? DARK_STATUS_BAR : LIGHT_STATUS_BAR }).catch((error) => {
      console.warn('Ruttly: unable to configure native status bar color', error);
    });
    void StatusBar.setStyle({ style: isDark ? Style.Light : Style.Dark }).catch((error) => {
      console.warn('Ruttly: unable to configure native status bar icons', error);
    });
  }
}
