import { Component, OnDestroy, OnInit } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { firstValueFrom, Subscription } from 'rxjs';
import { ToastController, AlertController } from '@ionic/angular';
import { Router } from '@angular/router';
import { TelemetryService } from '../../services/telemetry.service';
import { WakeLockService } from '../../services/wake-lock.service';
import { SensorDetectionService, LiveAcceleration, PermissionState, VehicleMode } from '../../services/sensor-detection.service';
import { AuthService, AuthUser } from '../../services/auth.service';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: false,
})
export class SettingsPage implements OnInit, OnDestroy {
  selectedTheme: 'day' | 'night' = 'day';
  hapticFeedback = true;
  keepScreenAwake = true;
  vehicleMode: VehicleMode = 'bike';

  liveGForce = 0;
  liveAxes: LiveAcceleration = { x: 0, y: 0, z: 0 };
  permissionState: PermissionState = 'unknown';
  isSensingActive = false;
  currentUser: AuthUser | null = null;
  appVersion = '1.2.0';
  buildNumber = '2026.08.21';

  private gForceSub?: Subscription;
  private accelSub?: Subscription;
  private permSub?: Subscription;
  private vehicleModeSub?: Subscription;

  constructor(
    private readonly telemetryService: TelemetryService,
    private readonly wakeLock: WakeLockService,
    private readonly sensorDetection: SensorDetectionService,
    private readonly toastCtrl: ToastController,
    private readonly alertCtrl: AlertController,
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    const savedTheme = localStorage.getItem('bumpalert_theme');
    this.selectedTheme = savedTheme === 'night' ? 'night' : 'day';
    this.onThemeChange(this.selectedTheme);
    this.currentUser = this.auth.currentUser;
    this.isSensingActive = this.sensorDetection.isListening;
    this.vehicleModeSub = this.sensorDetection.vehicleMode$.subscribe((mode) => {
      this.vehicleMode = mode;
    });

    const savedHaptic = localStorage.getItem('bumpalert_haptic');
    if (savedHaptic !== null) this.hapticFeedback = savedHaptic === 'true';

    const savedWake = localStorage.getItem('bumpalert_wake');
    if (savedWake !== null) this.keepScreenAwake = savedWake === 'true';

    this.gForceSub = this.sensorDetection.liveGForce$.subscribe((g) => {
      this.liveGForce = g;
    });

    this.accelSub = this.sensorDetection.liveAcceleration$.subscribe((axes) => {
      this.liveAxes = axes;
    });

    this.permSub = this.sensorDetection.motionPermissionState$.subscribe((perm) => {
      this.permissionState = perm;
    });

  }

  ngOnDestroy(): void {
    this.gForceSub?.unsubscribe();
    this.accelSub?.unsubscribe();
    this.permSub?.unsubscribe();
    this.vehicleModeSub?.unsubscribe();
  }

  onThemeChange(theme: 'day' | 'night'): void {
    this.selectedTheme = theme;
    localStorage.setItem('bumpalert_theme', theme);
    document.body.classList.toggle('day-mode', theme === 'day');
    document.body.classList.toggle('dark', theme === 'night');
    if (Capacitor.isNativePlatform()) {
      void StatusBar.setBackgroundColor({ color: theme === 'night' ? '#202522' : '#f3f5f2' }).catch((error) => {
        console.warn('BumpAlert: unable to update native status bar color', error);
      });
      void StatusBar.setStyle({ style: theme === 'night' ? Style.Light : Style.Dark }).catch((error) => {
        console.warn('BumpAlert: unable to update native status bar icons', error);
      });
    }
  }

  onWakeLockToggle(): void {
    localStorage.setItem('bumpalert_wake', String(this.keepScreenAwake));
    if (this.keepScreenAwake) {
      void this.wakeLock.enable();
    } else {
      void this.wakeLock.disable();
    }
  }

  onHapticToggle(): void {
    localStorage.setItem('bumpalert_haptic', String(this.hapticFeedback));
  }

  onVehicleModeChange(mode: VehicleMode): void {
    this.sensorDetection.setVehicleMode(mode);
  }

  async requestMotionPermission(): Promise<void> {
    const granted = await this.sensorDetection.requestMotionPermission();
    if (granted) {
      await this.sensorDetection.startListening();
      this.isSensingActive = true;
      await this.presentToast('Motion sensing enabled and active.');
    } else {
      await this.presentToast('Motion permission was not granted.');
    }
  }

  async toggleSensing(): Promise<void> {
    if (this.isSensingActive) {
      await this.sensorDetection.stopListening();
      this.isSensingActive = false;
      await this.presentToast('Motion sensing paused.');
      return;
    }

    if (this.sensorDetection.needsMotionPermissionPrompt() && !(await this.sensorDetection.requestMotionPermission())) {
      this.isSensingActive = false;
      return;
    }
    await this.sensorDetection.startListening();
    this.isSensingActive = true;
    await this.presentToast('Motion sensing active.');
  }

  async onAccountAction(): Promise<void> {
    if (this.currentUser) {
      this.auth.signOut();
      this.currentUser = null;
      await this.presentToast('You are signed out.');
      return;
    }
    await this.router.navigateByUrl('/auth');
  }

  async exportTelemetryJson(): Promise<void> {
    const reports = await firstValueFrom(this.telemetryService.rawReports$);
    const payload = JSON.stringify(reports, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bumpalert-telemetry-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    await this.presentToast('Telemetry JSON log exported.');
  }

  async clearAllData(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Clear All Telemetry',
      message: 'Remove impact detections saved on this device? Community posts already shared will remain visible.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear All',
          role: 'destructive',
          handler: () => {
            this.telemetryService.clearAll();
            void this.toastCtrl.create({
              message: 'All telemetry records cleared. Ready for live ride sensing.',
              duration: 2000,
              position: 'bottom',
            }).then((t) => t.present());
          },
        },
      ],
    });
    await alert.present();
  }

  async openPolicy(type: 'privacy' | 'terms'): Promise<void> {
    const title = type === 'privacy' ? 'Privacy Policy' : 'Terms of Service';
    const message =
      type === 'privacy'
        ? 'BumpAlert detects road impacts on your device. Location is only shared when you choose to publish a community post; public posts show an approximate location and rounded event time alongside your display name. Posts already shared remain public until removed.'
        : 'BumpAlert is an open civic assistance tool. Telemetry reports help map road infrastructure quality for civic authorities (PWD, NHAI, MoRTH). Always ride safely and maintain focus on the road.';

    const alert = await this.alertCtrl.create({
      header: title,
      message,
      buttons: ['Understood'],
    });
    await alert.present();
  }

  private async presentToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2000, position: 'bottom' });
    await toast.present();
  }
}
