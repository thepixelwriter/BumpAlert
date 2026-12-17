import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { PotholeReport } from '../../models/pothole-report.model';
import { AuthService, AuthUser } from '../../services/auth.service';
import { CommunityPost, CommunityService } from '../../services/community.service';
import { GrievanceShareService } from '../../services/grievance-share.service';
import { SensorDetectionService, LiveLocation } from '../../services/sensor-detection.service';
import { TelemetryService } from '../../services/telemetry.service';

@Component({
  selector: 'app-community',
  templateUrl: './community.page.html',
  styleUrls: ['./community.page.scss'],
  standalone: false,
})
export class CommunityPage implements OnInit, OnDestroy {
  posts: CommunityPost[] = [];
  pendingReports: PotholeReport[] = [];
  currentUser: AuthUser | null = this.auth.currentUser;
  liveLocation: LiveLocation | null = null;
  liveGForce = 0;
  detectionEnabled = false;
  needsMotionPermission = false;
  isLoading = true;
  loadError: string | null = null;
  isSharingPost = false;
  isPublishing = false;
  publishPreviewOpen = false;
  publishReport: PotholeReport | null = null;
  publishCaption = '';
  selectedPhotoDataUrl: string | null = null;
  publishMapImageFailed = false;
  showAllDetections = false;
  safeToPostConfirmed = false;
  safetyNow = Date.now();

  private readonly subscriptions = new Subscription();
  private readonly failedMapSnapshots = new Set<string>();
  private safetyTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly auth: AuthService,
    private readonly community: CommunityService,
    private readonly sensorDetection: SensorDetectionService,
    private readonly telemetry: TelemetryService,
    private readonly grievanceShare: GrievanceShareService,
    private readonly router: Router,
    private readonly alertCtrl: AlertController,
    private readonly toastCtrl: ToastController,
  ) {}

  async ngOnInit(): Promise<void> {
    this.subscriptions.add(this.auth.session$.subscribe((session) => {
      this.currentUser = session?.user ?? null;
    }));
    this.subscriptions.add(this.sensorDetection.pendingReports$.subscribe((reports) => {
      this.pendingReports = reports;
    }));
    this.subscriptions.add(this.sensorDetection.liveLocation$.subscribe((location) => {
      this.liveLocation = location;
    }));
    this.subscriptions.add(this.sensorDetection.liveGForce$.subscribe((gForce) => {
      this.liveGForce = gForce;
    }));
    this.safetyTimer = setInterval(() => {
      this.safetyNow = Date.now();
    }, 1000);

    await this.startRideMonitoring();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    if (this.safetyTimer) {
      clearInterval(this.safetyTimer);
    }
  }

  ionViewWillEnter(): void {
    void this.loadFeed();
  }

  get currentSpeedKph(): number | null {
    const location = this.liveLocation;
    if (
      location?.speed === null ||
      location?.speed === undefined ||
      location.observedAt === undefined ||
      this.safetyNow - location.observedAt > 10000
    ) {
      return null;
    }
    return location.speed * 3.6;
  }

  get isMovingTooFast(): boolean {
    return (this.currentSpeedKph ?? 0) > 5;
  }

  get canShareReports(): boolean {
    const speed = this.currentSpeedKph;
    return speed !== null && speed <= 5;
  }

  get canPublishCommunityPost(): boolean {
    return this.safeToPostConfirmed && !this.isMovingTooFast;
  }

  get postSafetyMessage(): string {
    if (this.isMovingTooFast) {
      return 'Posting is paused while your recent GPS reading shows you moving. Stop before publishing.';
    }
    if (!this.canShareReports) {
      return 'Speed could not be verified. Only continue after confirming you are safely stopped.';
    }
    return 'Please confirm you are safely stopped before publishing.';
  }

  get reportsToShare(): PotholeReport[] {
    return this.pendingReports
      .filter((report) => report.status !== 'shared' && report.status !== 'dismissed');
  }

  get visibleReportsToShare(): PotholeReport[] {
    return this.showAllDetections ? this.reportsToShare : this.reportsToShare.slice(0, 1);
  }

  get additionalDetectionCount(): number {
    return Math.max(0, this.reportsToShare.length - 1);
  }

  get initials(): string {
    return this.currentUser?.username.slice(0, 1).toUpperCase() ?? '';
  }

  async loadFeed(): Promise<void> {
    this.isLoading = true;
    this.loadError = null;
    try {
      const response = await this.community.getFeed();
      this.posts = response.posts;
    } catch (error) {
      this.loadError = error instanceof Error ? error.message : 'The community feed could not be loaded.';
    } finally {
      this.isLoading = false;
    }
  }

  async toggleDetection(): Promise<void> {
    try {
      if (this.detectionEnabled) {
        await this.sensorDetection.stopListening();
        this.detectionEnabled = false;
        return;
      }

      if (this.sensorDetection.needsMotionPermissionPrompt()) {
        this.needsMotionPermission = true;
        return;
      }

      await this.startDetection();
    } catch (error) {
      console.error('BumpAlert: unable to change ride monitoring state', error);
      await this.presentToast('The monitoring setting could not be changed. Please try again.');
    }
  }

  async enableMotionSensing(): Promise<void> {
    this.needsMotionPermission = false;
    if (await this.sensorDetection.requestMotionPermission()) {
      await this.startDetection();
    } else {
      await this.presentToast('Motion access was not granted. You can enable it in your device settings.');
    }
  }

  openPublishPreview(report: PotholeReport): void {
    if (!this.currentUser) {
      void this.router.navigateByUrl('/auth');
      return;
    }
    if (this.isMovingTooFast) {
      void this.presentToast('Stop before publishing a road update.');
      return;
    }
    this.publishReport = report;
    this.publishCaption = '';
    this.selectedPhotoDataUrl = null;
    this.publishMapImageFailed = false;
    this.safeToPostConfirmed = false;
    this.publishPreviewOpen = true;
  }

  closePublishPreview(): void {
    if (this.isPublishing) {
      return;
    }
    this.publishPreviewOpen = false;
    this.publishReport = null;
    this.selectedPhotoDataUrl = null;
    this.safeToPostConfirmed = false;
  }

  async selectPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }

    try {
      this.selectedPhotoDataUrl = await this.compressPhoto(file);
    } catch (error) {
      await this.presentToast(this.getErrorMessage(error));
    }
  }

  removeSelectedPhoto(): void {
    this.selectedPhotoDataUrl = null;
  }

  async publishToCommunity(): Promise<void> {
    const report = this.publishReport;
    const user = this.currentUser;
    if (!report || !user || this.isPublishing) {
      return;
    }
    if (this.isMovingTooFast) {
      await this.presentToast('Stop before publishing a road update.');
      return;
    }
    if (!this.safeToPostConfirmed) {
      await this.presentToast('Confirm that you are safely stopped before posting.');
      return;
    }

    this.isPublishing = true;
    try {
      await this.community.publishPost({
        caption: this.publishCaption.trim(),
        latitude: report.latitude,
        longitude: report.longitude,
        timestamp: report.timestamp,
        severity: report.severity,
        gForce: report.gForce,
        photoDataUrl: this.selectedPhotoDataUrl ?? undefined,
      });
      this.telemetry.markShared([report.id]);
      this.publishPreviewOpen = false;
      this.publishReport = null;
      this.selectedPhotoDataUrl = null;
      this.safeToPostConfirmed = false;
      await this.loadFeed();
      await this.presentToast(`Road update posted as @${user.username}.`);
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

  async sharePost(post: CommunityPost): Promise<void> {
    if (!this.canShareReports || this.isSharingPost) {
      await this.presentToast('Sharing is available when you are stopped and have a fresh GPS reading.');
      return;
    }

    this.isSharingPost = true;
    try {
      const report: PotholeReport = {
        id: post.id,
        latitude: post.latitude,
        longitude: post.longitude,
        timestamp: post.timestamp,
        gForce: post.gForce,
        hazardType: 'Road anomaly',
        severity: post.severity,
        status: 'shared',
      };
      const draft = await this.grievanceShare.createDraft([report], 'en', 'approximate');
      const result = await this.grievanceShare.shareViaSystem(draft, draft.caption, true, true);
      await this.presentToast(
        result.disposition === 'target-selected'
          ? 'Review the road-alert card and finish sharing in the selected app.'
          : 'Share sheet closed. Nothing was posted.',
      );
    } catch (error) {
      await this.presentToast(this.getErrorMessage(error));
    } finally {
      this.isSharingPost = false;
    }
  }

  openMap(post: CommunityPost): void {
    const url = `https://www.google.com/maps/search/?api=1&query=${post.latitude},${post.longitude}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  mapSnapshotUrl(post: CommunityPost): string {
    return this.grievanceShare.getStaticMapUrl(post.latitude, post.longitude, 640, 360, 'satellite');
  }

  publishMapSnapshotUrl(): string {
    const report = this.publishReport;
    if (!report) {
      return '';
    }
    const latitude = Math.round(report.latitude * 1000) / 1000;
    const longitude = Math.round(report.longitude * 1000) / 1000;
    return this.grievanceShare.getStaticMapUrl(latitude, longitude, 640, 360, 'satellite');
  }

  hasMapSnapshotFailed(postId: string): boolean {
    return this.failedMapSnapshots.has(postId);
  }

  onMapSnapshotError(postId: string): void {
    this.failedMapSnapshots.add(postId);
  }

  communityPhotoUrl(photoKey: string | null): string {
    return photoKey ? this.community.getPhotoUrl(photoKey) : '';
  }

  signOut(): void {
    this.auth.signOut();
    void this.presentToast('You are signed out.');
  }

  reportAge(timestamp: number): string {
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
  }

  trackPost(_index: number, post: CommunityPost): string {
    return post.id;
  }

  private async compressPhoto(file: File): Promise<string> {
    if (!/^image\/(jpeg|png|webp|heic|heif|avif|gif|bmp)$/i.test(file.type)) {
      throw new Error('Choose a JPEG, PNG, WebP, or HEIC photo.');
    }
    if (file.size > 12 * 1024 * 1024) {
      throw new Error('Choose a photo smaller than 12 MiB.');
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('The selected photo could not be opened.'));
        image.src = objectUrl;
      });

      const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Photo compression is unavailable on this device.');
      }

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.82, 0.7, 0.58]) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/jpeg', quality);
        });
        if (!blob) {
          throw new Error('The selected photo could not be compressed.');
        }
        if (blob.size <= 768 * 1024) {
          return await this.readAsDataUrl(blob);
        }
      }
      throw new Error('Choose a smaller photo. Photos must be under 768 KiB after compression.');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  private readAsDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('The selected photo could not be read.'));
        }
      };
      reader.onerror = () => reject(reader.error ?? new Error('The selected photo could not be read.'));
      reader.readAsDataURL(blob);
    });
  }

  private async startRideMonitoring(): Promise<void> {
    try {
      await this.sensorDetection.startLocationWatch();
      if (this.sensorDetection.needsMotionPermissionPrompt()) {
        this.needsMotionPermission = true;
        return;
      }
      await this.startDetection();
    } catch (error) {
      console.error('BumpAlert: unable to start ride monitoring', error);
      await this.presentToast('Ride monitoring could not start. Check location and motion permissions.');
    }
  }

  private async startDetection(): Promise<void> {
    try {
      await this.sensorDetection.startListening();
      this.detectionEnabled = true;
    } catch (error) {
      console.error('BumpAlert: motion detection could not start', error);
      await this.presentToast('Motion detection could not start. Check your device sensor permissions.');
    }
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error;
      const serverMessage = body && typeof body === 'object' && 'error' in body ? body.error : null;
      if (typeof serverMessage === 'string') {
        return serverMessage;
      }
      if (error.status === 0) {
        return 'Could not reach BumpAlert. Check your connection and try again.';
      }
    }
    return error instanceof Error ? error.message : 'The action could not be completed.';
  }

  private async presentToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2800, position: 'bottom' });
    await toast.present();
  }
}
