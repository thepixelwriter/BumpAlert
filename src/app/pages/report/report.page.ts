import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { HazardSeverity } from '../../models/pothole-report.model';
import { AuthService } from '../../services/auth.service';
import { CommunityCategory, CommunityService } from '../../services/community.service';
import { MapNavigationService } from '../../services/map-navigation.service';
import { PhotoCompressionService } from '../../services/photo-compression.service';

@Component({
  selector: 'app-report',
  templateUrl: './report.page.html',
  styleUrls: ['./report.page.scss'],
  standalone: false,
})
export class ReportPage {
  category: CommunityCategory = 'pothole';
  severity: HazardSeverity = 'moderate';
  caption = '';
  photoDataUrl: string | null = null;
  latitude: number | null = null;
  longitude: number | null = null;
  locationAccuracy: number | null = null;
  locationSpeedKph: number | null = null;
  isGettingLocation = false;
  isPublishing = false;
  safelyStopped = false;
  locationError: string | null = null;
  currentUser = this.auth.currentUser;

  constructor(
    private readonly auth: AuthService,
    private readonly community: CommunityService,
    private readonly mapNavigation: MapNavigationService,
    private readonly photoCompression: PhotoCompressionService,
    private readonly router: Router,
    private readonly toastCtrl: ToastController,
  ) {}

  ionViewWillEnter(): void {
    this.currentUser = this.auth.currentUser;
  }

  get hasLocation(): boolean {
    return this.latitude !== null && this.longitude !== null;
  }

  get isMovingTooFast(): boolean {
    return this.locationSpeedKph !== null && this.locationSpeedKph > 5;
  }

  get canPublish(): boolean {
    return Boolean(this.currentUser && this.hasLocation && this.safelyStopped && !this.isMovingTooFast && !this.isPublishing);
  }

  async captureLocation(): Promise<void> {
    if (this.isGettingLocation) {
      return;
    }

    this.isGettingLocation = true;
    this.locationError = null;
    try {
      const position = await this.mapNavigation.getCurrentPosition();
      this.latitude = position.coords.latitude;
      this.longitude = position.coords.longitude;
      this.locationAccuracy = position.coords.accuracy;
      this.locationSpeedKph = position.coords.speed === null ? null : position.coords.speed * 3.6;
      this.safelyStopped = false;
    } catch (error) {
      this.locationError = error instanceof Error ? error.message : 'Location could not be determined.';
    } finally {
      this.isGettingLocation = false;
    }
  }

  async selectPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    try {
      this.photoDataUrl = await this.photoCompression.compress(file);
    } catch (error) {
      await this.presentToast(this.getErrorMessage(error));
    }
  }

  async publishReport(): Promise<void> {
    if (!this.currentUser) {
      await this.router.navigateByUrl('/auth');
      return;
    }
    if (!this.safelyStopped) {
      await this.presentToast('Confirm that you are safely stopped before publishing.');
      return;
    }
    if (this.isPublishing) {
      return;
    }

    this.isPublishing = true;
    try {
      const position = await this.mapNavigation.getCurrentPosition();
      const speedKph = position.coords.speed === null ? null : position.coords.speed * 3.6;
      this.latitude = position.coords.latitude;
      this.longitude = position.coords.longitude;
      this.locationAccuracy = position.coords.accuracy;
      this.locationSpeedKph = speedKph;
      if (speedKph !== null && speedKph > 5) {
        this.safelyStopped = false;
        await this.presentToast('Posting is paused while your GPS shows movement. Stop before publishing.');
        return;
      }

      await this.community.publishPost({
        caption: this.caption.trim(),
        category: this.category,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timestamp: Date.now(),
        severity: this.severity,
        gForce: 0,
        photoDataUrl: this.photoDataUrl ?? undefined,
      });
      await this.presentToast(`Road report posted as @${this.currentUser.username}.`);
      await this.router.navigateByUrl('/tabs/community');
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.auth.signOut();
        await this.router.navigateByUrl('/auth');
      }
      await this.presentToast(this.getErrorMessage(error));
    } finally {
      this.isPublishing = false;
    }
  }

  private async presentToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2800, position: 'bottom' });
    await toast.present();
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const serverMessage = typeof error.error?.error === 'string' ? error.error.error : null;
      if (serverMessage) {
        return serverMessage;
      }
      if (error.status === 0) {
        return 'Could not reach Ruttly. Check your connection and try again.';
      }
    }
    return error instanceof Error ? error.message : 'The report could not be published.';
  }
}
