import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { LiveAcceleration, LiveLocation, SensorDetectionService } from '../../services/sensor-detection.service';
import { vibrationMagnitudeG } from '../../services/sensor-math';

const SPEED_ARC_LENGTH = 276.46;
const SPEED_GAUGE_MAX_KPH = 160;

@Component({
  selector: 'app-drive',
  templateUrl: './drive.page.html',
  styleUrls: ['./drive.page.scss'],
  standalone: false,
})
export class DrivePage implements OnInit, OnDestroy {
  liveLocation: LiveLocation | null = null;
  liveAcceleration: LiveAcceleration | null = null;
  liveGForce = 0;
  hasMotionSample = false;
  isMonitoring = false;
  needsMotionPermission = false;
  now = Date.now();

  private readonly subscriptions = new Subscription();
  private freshnessTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly sensorDetection: SensorDetectionService,
    private readonly router: Router,
    private readonly toastCtrl: ToastController,
  ) {}

  ngOnInit(): void {
    this.isMonitoring = this.sensorDetection.isListening;
    this.subscriptions.add(this.sensorDetection.liveLocation$.subscribe((location) => {
      this.liveLocation = location;
    }));
    this.subscriptions.add(this.sensorDetection.liveAcceleration$.subscribe((acceleration) => {
      this.liveAcceleration = acceleration;
      this.hasMotionSample = true;
    }));
    this.subscriptions.add(this.sensorDetection.liveGForce$.subscribe((gForce) => {
      this.liveGForce = gForce;
      this.hasMotionSample = true;
    }));
    void this.sensorDetection.startLocationWatch();
    void this.sensorDetection.refreshLocationPermissionState();
    this.freshnessTimer = setInterval(() => {
      this.now = Date.now();
      this.isMonitoring = this.sensorDetection.isListening;
    }, 1000);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    if (this.freshnessTimer) {
      clearInterval(this.freshnessTimer);
    }
  }

  get speedKph(): number | null {
    const location = this.liveLocation;
    if (
      location?.speed === null ||
      location?.speed === undefined ||
      location.observedAt === undefined ||
      this.now - location.observedAt > 10000
    ) {
      return null;
    }
    return Math.max(0, location.speed * 3.6);
  }

  get vibrationG(): number | null {
    return this.liveAcceleration ? vibrationMagnitudeG(this.liveAcceleration) : null;
  }

  get speedArcOffset(): number {
    const progress = this.speedKph === null ? 0 : Math.min(this.speedKph / SPEED_GAUGE_MAX_KPH, 1);
    return SPEED_ARC_LENGTH * (1 - progress);
  }

  async toggleMonitoring(enabled: boolean = !this.isMonitoring): Promise<void> {
    try {
      if (!enabled) {
        if (this.sensorDetection.isListening) {
          await this.sensorDetection.stopListening();
        }
        this.isMonitoring = false;
        return;
      }

      if (this.sensorDetection.isListening) {
        this.isMonitoring = true;
        return;
      }

      if (this.sensorDetection.needsMotionPermissionPrompt()) {
        this.needsMotionPermission = true;
        return;
      }

      await this.sensorDetection.startListening();
      this.isMonitoring = true;
    } catch (error) {
      console.error('Ruttly: unable to change drive monitoring state', error);
      await this.presentToast('Drive monitoring could not be changed. Check device permissions and try again.');
    }
  }

  async enableMotionSensing(): Promise<void> {
    this.needsMotionPermission = false;
    try {
      if (await this.sensorDetection.requestMotionPermission()) {
        await this.sensorDetection.startListening();
        this.isMonitoring = true;
      } else {
        await this.presentToast('Motion access was not granted. You can enable it in your device settings.');
      }
    } catch (error) {
      console.error('Ruttly: unable to start drive monitoring', error);
      await this.presentToast('Drive monitoring could not start. Check motion permissions and try again.');
    }
  }

  openTelemetry(): void {
    void this.router.navigateByUrl('/tabs/drive/telemetry');
  }

  openMap(): void {
    void this.router.navigateByUrl('/map');
  }

  private async presentToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2800, position: 'bottom' });
    await toast.present();
  }
}
