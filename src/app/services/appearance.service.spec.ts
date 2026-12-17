import { AppearanceService } from './appearance.service';

describe('AppearanceService', () => {
  afterEach(() => {
    localStorage.removeItem('bumpalert_theme');
    document.body.classList.remove('day-mode', 'dark');
  });

  it('defaults to light and restores the legacy night preference', () => {
    const defaultAppearance = new AppearanceService();
    expect(defaultAppearance.currentPreference).toBe('light');
    expect(document.body.classList.contains('day-mode')).toBeTrue();

    localStorage.setItem('bumpalert_theme', 'night');
    const restoredAppearance = new AppearanceService();
    expect(restoredAppearance.currentPreference).toBe('dark');
    expect(document.body.classList.contains('dark')).toBeTrue();
  });

  it('follows the system preference and persists explicit theme changes', () => {
    let systemIsDark = true;
    let onSystemChange: (() => void) | undefined;
    spyOn(window, 'matchMedia').and.callFake(() => ({
      get matches() { return systemIsDark; },
      addEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => {
        onSystemChange = listener as () => void;
      },
    } as MediaQueryList));

    const appearance = new AppearanceService();
    appearance.setPreference('system');
    expect(document.body.classList.contains('dark')).toBeTrue();
    expect(localStorage.getItem('bumpalert_theme')).toBe('system');

    systemIsDark = false;
    onSystemChange?.();
    expect(document.body.classList.contains('day-mode')).toBeTrue();
  });
});
