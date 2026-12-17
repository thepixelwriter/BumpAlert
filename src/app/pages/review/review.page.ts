import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { ToastController, AlertController } from '@ionic/angular';
import { Router } from '@angular/router';
import { HazardSeverity, PotholeReport, TelemetryCluster } from '../../models/pothole-report.model';
import { TelemetryService } from '../../services/telemetry.service';
import {
  AuthorityContact,
  GrievanceShareService,
  LocationPrecision,
  ShareDraft,
  ShareLanguage,
  buildShareCaption,
  countXCharacters,
} from '../../services/grievance-share.service';
import { LiveAcceleration, LiveGyroscope, LiveLocation, LocationServicesState, PermissionState, SensorDetectionService } from '../../services/sensor-detection.service';
import { vibrationMagnitudeG } from '../../services/sensor-math';
import { MapNavigationService } from '../../services/map-navigation.service';

const DISPLAY_ANOMALY_THRESHOLD_G = 1.8;

@Component({
  selector: 'app-review',
  templateUrl: './review.page.html',
  styleUrls: ['./review.page.scss'],
  standalone: false,
})
export class ReviewPage implements OnInit, OnDestroy {
  clusters: TelemetryCluster[] = [];
  rawReports: PotholeReport[] = [];

  // Clusters are collapsed by default
  expandedClusterIds = new Set<string>();

  // Summary statistics
  totalHazardsCount = 0;
  alarmingCount = 0;
  severeCount = 0;
  moderateCount = 0;
  maxGForce = 0;

  // Live telemetry streaming from sensors
  liveGForce = 0;
  displayImpactG = 0;
  hasLiveTelemetry = false;
  impactPulseActive = false;
  /** Rolling display buffer for the live impact graph. */
  liveSamples: number[] = Array(28).fill(0);
  impactGraph: number[] = Array(42).fill(0);
  vibrationGraph: number[] = Array(42).fill(0);
  accelerationGraph: number[] = Array(42).fill(0);
  gyroscopeGraph: number[] = Array(42).fill(0);
  compassHeading: number | null = null;
  locationName = 'Waiting for GPS';
  gyroscope: LiveGyroscope | null = null;
  acceleration: LiveAcceleration = { x: 0, y: 0, z: 0 };
  liveLocation: LiveLocation | null = null;
  motionPermission: PermissionState = 'unknown';
  locationPermission: PermissionState = 'unknown';
  locationServicesState: LocationServicesState = 'unknown';
  isSensingActive = false;
  isSharing = false;
  isCreatingShareDraft = false;
  sharePreviewOpen = false;
  selectedShareReports: PotholeReport[] = [];
  selectedReportIds = new Set<string>();
  shareDraft: ShareDraft | null = null;
  shareCaption = '';
  shareError: string | null = null;
  shareLanguage: ShareLanguage = 'en';
  locationPrecision: LocationPrecision = 'exact';
  includeShareImage = true;
  includeMapLinks = true;
  authoritySuggestions: AuthorityContact[] = [];
  isLoadingAuthorities = false;
  authorityMessage: string | null = null;
  safetyNow = Date.now();

  private clusterSub?: Subscription;
  private rawReportsSub?: Subscription;
  private gForceSub?: Subscription;
  private gyroscopeSub?: Subscription;
  private accelerationSub?: Subscription;
  private locationSub?: Subscription;
  private permissionSub?: Subscription;
  private locationPermissionSub?: Subscription;
  private locationServicesSub?: Subscription;
  private impactPulseTimer?: ReturnType<typeof setTimeout>;
  private locationLookupToken = 0;
  private lastLocationLookupAt = 0;
  private lastLookupCoordinates: { latitude: number; longitude: number } | null = null;
  private compassSub?: Subscription;
  private safetyTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly telemetryService: TelemetryService,
    private readonly sensorDetection: SensorDetectionService,
    private readonly grievanceShare: GrievanceShareService,
    private readonly toastCtrl: ToastController,
    private readonly alertCtrl: AlertController,
    private readonly router: Router,
    private readonly mapNavigation: MapNavigationService,
  ) {}

  async ngOnInit(): Promise<void> {
    this.safetyTimer = setInterval(() => {
      this.safetyNow = Date.now();
    }, 1000);

    this.clusterSub = this.telemetryService.clusters$.subscribe((clusters) => {
      this.clusters = clusters;
    });

    this.rawReportsSub = this.telemetryService.rawReports$.subscribe((reports) => {
      this.rawReports = reports;
      this.selectedReportIds = new Set(
        [...this.selectedReportIds].filter((id) => reports.some((report) => report.id === id)),
      );
      this.totalHazardsCount = reports.length;
      this.alarmingCount = reports.filter((r) => r.severity === 'alarming').length;
      this.severeCount = reports.filter((r) => r.severity === 'severe').length;
      this.moderateCount = reports.filter((r) => r.severity === 'moderate').length;
      this.maxGForce = reports.reduce((max, r) => Math.max(max, r.gForce), 0);
    });

    this.gForceSub = this.sensorDetection.liveGForce$.subscribe((g) => {
      const wasImpactDetected = this.isImpactDetected;
      this.liveGForce = g;
      this.hasLiveTelemetry = true;
      this.displayImpactG = Math.max(0, g);
      this.liveSamples = [...this.liveSamples.slice(1), Math.min(this.displayImpactG, 5)];
      this.impactGraph = this.pushGraphValue(this.impactGraph, this.displayImpactG, 5);
      if (!wasImpactDetected && this.isImpactDetected) {
        this.triggerImpactPulse();
      }
    });
    this.gyroscopeSub = this.sensorDetection.liveGyroscope$.subscribe((gyroscope) => {
      this.gyroscope = gyroscope;
      if (gyroscope) {
        this.gyroscopeGraph = this.pushGraphValue(this.gyroscopeGraph, this.gyroscopeMagnitude(gyroscope), 180);
      }
    });
    this.compassSub = this.sensorDetection.liveCompass$.subscribe((heading) => {
      this.compassHeading = heading;
    });
    this.accelerationSub = this.sensorDetection.liveAcceleration$.subscribe((acceleration) => {
      this.acceleration = acceleration;
      this.accelerationGraph = this.pushGraphValue(this.accelerationGraph, this.accelerationMagnitude(acceleration), 20);
      this.vibrationGraph = this.pushGraphValue(this.vibrationGraph, vibrationMagnitudeG(acceleration), 5);
    });
    this.locationSub = this.sensorDetection.liveLocation$.subscribe((location) => {
      this.liveLocation = location;
      if (location) {
        void this.lookupLocationName(location.latitude, location.longitude);
      }
    });
    this.permissionSub = this.sensorDetection.motionPermissionState$.subscribe((state) => {
      this.motionPermission = state;
    });
    this.locationPermissionSub = this.sensorDetection.locationPermissionState$.subscribe((state) => {
      this.locationPermission = state;
    });
    this.locationServicesSub = this.sensorDetection.locationServicesState$.subscribe((state) => {
      this.locationServicesState = state;
    });
    if (!this.sensorDetection.needsMotionPermissionPrompt()) {
      await this.sensorDetection.startListening();
      this.isSensingActive = true;
    }
    await this.sensorDetection.startLocationWatch();
    void this.sensorDetection.refreshLocationPermissionState();
  }

  ngOnDestroy(): void {
    this.clusterSub?.unsubscribe();
    this.rawReportsSub?.unsubscribe();
    this.gForceSub?.unsubscribe();
    this.gyroscopeSub?.unsubscribe();
    this.accelerationSub?.unsubscribe();
    this.locationSub?.unsubscribe();
    this.permissionSub?.unsubscribe();
    this.locationPermissionSub?.unsubscribe();
    this.locationServicesSub?.unsubscribe();
    this.compassSub?.unsubscribe();
    if (this.impactPulseTimer) {
      clearTimeout(this.impactPulseTimer);
    }
    if (this.safetyTimer) {
      clearInterval(this.safetyTimer);
    }
  }

  get canInteractWithReports(): boolean {
    const location = this.liveLocation;
    return location?.speed !== null &&
      location?.speed !== undefined &&
      location.observedAt !== undefined &&
      this.safetyNow - location.observedAt <= 10000 &&
      location.speed * 3.6 <= 5;
  }

  get recentReports(): PotholeReport[] {
    return [...this.rawReports].sort((left, right) => right.timestamp - left.timestamp).slice(0, 20);
  }

  get shareText(): string {
    if (!this.shareDraft) {
      return this.shareCaption.trim();
    }
    return this.grievanceShare.formatShareText(this.shareDraft, this.shareCaption, this.includeMapLinks);
  }

  get xCharacterCount(): number {
    return countXCharacters(this.shareText);
  }

  get liveVibrationG(): number {
    return this.vibrationGraph[this.vibrationGraph.length - 1] ?? 0;
  }

  get liveGyroscopeMagnitude(): number {
    return this.gyroscope ? this.gyroscopeMagnitude(this.gyroscope) : 0;
  }

  get shareWarnings(): string[] {
    if (!this.shareDraft) {
      return [];
    }
    const warnings: string[] = [];
    for (const item of this.shareDraft.items) {
      if (item.addressLookupError) warnings.push(item.addressLookupError);
      if (item.imageError) warnings.push(item.imageError);
    }
    return warnings;
  }

  get hasMissingShareImages(): boolean {
    return this.shareDraft?.items.some((item) => !item.imageDataUrl) ?? false;
  }

  graphHeight(sample: number): number {
    return Math.max(5, Math.min(100, (sample / 5) * 100));
  }

  graphPoints(samples: number[], maxValue: number): string {
    const width = 640;
    const height = 120;
    const padding = 10;
    const plotHeight = height - padding * 2;
    const step = width / Math.max(samples.length - 1, 1);
    return samples.map((sample, index) => {
      const normalized = Math.min(Math.abs(sample), maxValue) / maxValue;
      const y = height - padding - normalized * plotHeight;
      return `${(index * step).toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  }

  private pushGraphValue(samples: number[], value: number, maxValue: number): number[] {
    return [...samples.slice(1), Math.min(Math.abs(value), maxValue)];
  }

  private accelerationMagnitude(value: LiveAcceleration): number {
    return Math.sqrt(value.x ** 2 + value.y ** 2 + value.z ** 2);
  }

  private gyroscopeMagnitude(value: LiveGyroscope): number {
    return Math.sqrt(value.alpha ** 2 + value.beta ** 2 + value.gamma ** 2);
  }

  private async lookupLocationName(latitude: number, longitude: number): Promise<void> {
    const now = Date.now();
    const previous = this.lastLookupCoordinates;
    const movedEnough = !previous || Math.abs(previous.latitude - latitude) + Math.abs(previous.longitude - longitude) > 0.001;
    if (now - this.lastLocationLookupAt < 30000 && !movedEnough) return;
    this.lastLocationLookupAt = now;
    this.lastLookupCoordinates = { latitude, longitude };
    const token = ++this.locationLookupToken;
    try {
      const result = (await this.mapNavigation.geocodeAddress(`${latitude}, ${longitude}`))[0];
      if (token === this.locationLookupToken) {
        const fallback = result ? this.areaNameFromLabel(result.label) : 'Area unavailable';
        this.locationName = fallback;
      }
    } catch {
      if (token === this.locationLookupToken) this.locationName = 'Area unavailable';
    }
  }

  private areaNameFromLabel(label: string): string {
    if (!label || !label.trim()) return 'Area unavailable';
    const normalized = label.trim();
    const area = normalized.split(',').filter(Boolean)[0]?.trim();
    if (!area || /unknown|undefined/i.test(area)) return 'Area unavailable';
    return area;
  }

  get isImpactDetected(): boolean {
    return this.liveGForce >= DISPLAY_ANOMALY_THRESHOLD_G;
  }

  get stableImpactG(): number {
    return this.displayImpactG < 0.05 ? 0 : this.displayImpactG;
  }

  get compassDirection(): string {
    if (this.compassHeading === null) return '--';
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(this.compassHeading / 45) % 8];
  }

  get impactStatus(): string {
    if (!this.hasLiveTelemetry) {
      return 'Waiting for motion';
    }
    return this.isImpactDetected ? 'Anomaly detected' : 'Monitoring vibration';
  }

  private triggerImpactPulse(): void {
    this.impactPulseActive = true;
    if (this.impactPulseTimer) {
      clearTimeout(this.impactPulseTimer);
    }
    this.impactPulseTimer = setTimeout(() => {
      this.impactPulseActive = false;
      this.impactPulseTimer = undefined;
    }, 1200);
  }

  get locationStatus(): string {
    if (this.locationServicesState === 'disabled') {
      return 'GPS off';
    }
    if (this.liveLocation) {
      return 'GPS Active';
    }
    return this.locationPermission === 'denied' ? 'GPS access denied' : 'Acquiring GPS';
  }

  get needsMotionPermission(): boolean {
    return this.sensorDetection.needsMotionPermissionPrompt() && this.motionPermission !== 'granted';
  }

  async enableMotionSensing(): Promise<void> {
    if (await this.sensorDetection.requestMotionPermission()) {
      await this.sensorDetection.startListening();
      this.isSensingActive = true;
    }
  }

  async toggleSensing(enabled: boolean = !this.isSensingActive): Promise<void> {
    if (!enabled) {
      await this.sensorDetection.stopListening();
      this.isSensingActive = false;
      return;
    }

    if (this.isSensingActive) {
      return;
    }

    if (this.sensorDetection.needsMotionPermissionPrompt() && !(await this.sensorDetection.requestMotionPermission())) {
      return;
    }
    await this.sensorDetection.startListening();
    this.isSensingActive = true;
  }

  // Pull down the screen to reload / refresh
  async handleRefresh(event: any): Promise<void> {
    try {
      // Re-read or re-sync telemetry
      await new Promise((resolve) => setTimeout(resolve, 600));
      const toast = await this.toastCtrl.create({
        message: 'Road hazard zones refreshed',
        duration: 1800,
        position: 'bottom',
      });
      await toast.present();
    } finally {
      event.target.complete();
    }
  }

  toggleCluster(clusterId: string): void {
    if (this.expandedClusterIds.has(clusterId)) {
      this.expandedClusterIds.delete(clusterId);
    } else {
      this.expandedClusterIds.add(clusterId);
    }
  }

  isClusterExpanded(clusterId: string): boolean {
    return this.expandedClusterIds.has(clusterId);
  }

  openSeverityGuide(): void {
    // Moved to Settings page — no-op kept for backward compat
  }

  closeSeverityGuide(): void {
    // Moved to Settings page — no-op kept for backward compat
  }

  isReportSelected(reportId: string): boolean {
    return this.selectedReportIds.has(reportId);
  }

  toggleShareSelection(reportId: string, selected: boolean): void {
    if (!this.canInteractWithReports) {
      return;
    }
    const next = new Set(this.selectedReportIds);
    if (selected) {
      next.add(reportId);
    } else {
      next.delete(reportId);
    }
    this.selectedReportIds = next;
  }

  selectClusterForSharing(event: Event, cluster: TelemetryCluster): void {
    event.stopPropagation();
    if (!this.canInteractWithReports) {
      return;
    }
    this.selectedReportIds = new Set([
      ...this.selectedReportIds,
      ...cluster.reports.map((report) => report.id),
    ]);
  }

  async shareGrievance(event: Event, report: PotholeReport): Promise<void> {
    event.stopPropagation();
    await this.openSharePreview([report]);
  }

  async shareSelectedReports(): Promise<void> {
    const selected = this.rawReports.filter((report) => this.selectedReportIds.has(report.id));
    await this.openSharePreview(selected);
  }

  private async openSharePreview(reports: PotholeReport[]): Promise<void> {
    if (!this.canInteractWithReports) {
      await this.presentToast('Sharing is available when a fresh GPS speed reading is at or below 5 km/h.');
      return;
    }
    if (!reports.length) {
      return;
    }

    this.selectedShareReports = [...reports];
    this.sharePreviewOpen = true;
    this.shareLanguage = 'en';
    this.locationPrecision = 'exact';
    this.includeShareImage = true;
    this.includeMapLinks = true;
    this.authoritySuggestions = [];
    this.authorityMessage = null;
    this.shareCaption = '';
    this.shareDraft = null;
    await this.loadShareDraft();
  }

  retryShareDraft(): void {
    if (this.canInteractWithReports) {
      void this.loadShareDraft();
    }
  }

  private async loadShareDraft(resetCaption = false): Promise<void> {
    if (!this.selectedShareReports.length) {
      return;
    }
    const previousDraft = this.shareDraft;
    const preserveEditedCaption = !resetCaption && Boolean(previousDraft && this.shareCaption !== previousDraft.caption);
    const editedCaption = this.shareCaption;
    this.isCreatingShareDraft = true;
    this.shareError = null;
    try {
      this.shareDraft = await this.grievanceShare.createDraft(
        this.selectedShareReports,
        this.shareLanguage,
        this.locationPrecision,
      );
      this.shareCaption = preserveEditedCaption ? editedCaption : this.shareDraft.caption;
    } catch (error) {
      this.shareError = error instanceof Error ? error.message : 'The share preview could not be prepared.';
    } finally {
      this.isCreatingShareDraft = false;
    }
  }

  async setLocationPrecision(precision: LocationPrecision): Promise<void> {
    if (this.locationPrecision === precision || !this.canInteractWithReports) {
      return;
    }
    const hadCustomCaption = Boolean(this.shareDraft && this.shareCaption !== this.shareDraft.caption);
    this.locationPrecision = precision;
    this.authoritySuggestions = [];
    this.authorityMessage = null;
    await this.loadShareDraft(true);
    if (hadCustomCaption) {
      await this.presentToast('Caption reset to match the selected location precision. Add any custom wording again.');
    }
  }

  async setShareLanguage(language: ShareLanguage): Promise<void> {
    if (!this.shareDraft || !this.canInteractWithReports) {
      return;
    }
    this.shareLanguage = language;
    this.authoritySuggestions = [];
    this.authorityMessage = null;
    this.shareCaption = buildShareCaption(this.shareDraft.items, language, this.locationPrecision);
    this.shareDraft = { ...this.shareDraft, language, caption: this.shareCaption };
    await this.loadShareDraft(true);
  }

  resetShareCaption(): void {
    if (this.shareDraft && this.canInteractWithReports) {
      this.shareCaption = buildShareCaption(this.shareDraft.items, this.shareLanguage, this.locationPrecision);
      this.shareDraft = { ...this.shareDraft, caption: this.shareCaption };
      this.authoritySuggestions = [];
    }
  }

  clearShareCaption(): void {
    if (!this.canInteractWithReports) {
      return;
    }
    this.shareCaption = '';
    this.authoritySuggestions = [];
  }

  async suggestAuthority(): Promise<void> {
    if (!this.shareDraft || !this.canInteractWithReports) {
      return;
    }
    this.isLoadingAuthorities = true;
    this.authorityMessage = null;
    try {
      const suggestions = await this.grievanceShare.getAuthoritySuggestions(this.shareDraft);
      const existingIds = new Set(this.authoritySuggestions.map((authority) => authority.id));
      const newSuggestions = suggestions.filter((authority) => !existingIds.has(authority.id));
      if (!newSuggestions.length) {
        this.authorityMessage = suggestions.length
          ? 'All verified suggestions are already included.'
          : 'No verified authority contact is listed for this area.';
        return;
      }
      this.authoritySuggestions = [...this.authoritySuggestions, ...newSuggestions];
      const authorityText = newSuggestions.map((authority) => `${authority.name}: ${authority.value}`).join('\n');
      this.shareCaption = [this.shareCaption.trim(), authorityText].filter(Boolean).join('\n\n');
    } catch (error) {
      this.authorityMessage = error instanceof Error
        ? `Authority suggestions could not be loaded: ${error.message}`
        : 'Authority suggestions could not be loaded.';
    } finally {
      this.isLoadingAuthorities = false;
    }
  }

  removeAuthoritySuggestion(authority: AuthorityContact): void {
    if (!this.canInteractWithReports) {
      return;
    }
    const line = `${authority.name}: ${authority.value}`;
    this.authoritySuggestions = this.authoritySuggestions.filter((item) => item.id !== authority.id);
    this.shareCaption = this.shareCaption
      .split('\n')
      .filter((captionLine) => captionLine.trim() !== line)
      .join('\n')
      .trim();
  }

  closeSharePreview(): void {
    this.sharePreviewOpen = false;
    this.selectedShareReports = [];
    this.shareDraft = null;
    this.shareCaption = '';
    this.shareError = null;
  }

  async continueShare(): Promise<void> {
    if (!this.shareDraft || !this.canInteractWithReports) {
      await this.presentToast('Sharing is disabled while moving or when a fresh safe-speed reading is unavailable.');
      return;
    }
    this.isSharing = true;
    try {
      const result = await this.grievanceShare.shareViaSystem(
        this.shareDraft,
        this.shareCaption,
        this.includeShareImage,
        this.includeMapLinks,
      );
      const message = result.disposition === 'target-selected'
        ? 'Review the draft in the selected app and finish sharing there. Ruttly will not post it for you.'
        : 'Share sheet closed. No report status was changed.';
      await this.presentToast(message);
      if (result.cleanupWarning) {
        await this.presentToast(result.cleanupWarning, 4000);
      }
    } catch (error) {
      await this.presentToast(error instanceof Error ? error.message : 'The share could not be opened.');
    } finally {
      this.isSharing = false;
    }
  }

  async openQuickShare(platform: 'x' | 'whatsapp' | 'telegram'): Promise<void> {
    if (!this.shareDraft || !this.canInteractWithReports) {
      return;
    }
    if (platform === 'x' && this.xCharacterCount > 280) {
      await this.presentToast('The X draft is over 280 weighted characters. Edit the caption first.');
      return;
    }
    const url = this.grievanceShare.getQuickShareUrl(
      platform,
      this.shareDraft,
      this.shareCaption,
      this.includeMapLinks,
    );
    const opened = this.grievanceShare.openQuickShare(url);
    await this.presentToast(
      opened
        ? 'A draft opened. Review and submit it yourself in the selected app or website.'
        : 'The target could not be opened. Copy the text and paste it into your preferred app.',
    );
  }

  async openFacebookDraft(): Promise<void> {
    if (!this.shareDraft || !this.canInteractWithReports) {
      return;
    }
    const opened = this.grievanceShare.openQuickShare('https://www.facebook.com/');
    try {
      await this.grievanceShare.copyToClipboard(this.shareText);
    } catch (error) {
      await this.presentToast(
        `${error instanceof Error ? error.message : 'The caption could not be copied.'}${opened ? ' Facebook is open; copy the caption manually from the preview.' : ''}`,
      );
      return;
    }
    await this.presentToast(
      opened
        ? 'Caption copied. Paste it into Facebook and review it before submitting.'
        : 'Caption copied. Open Facebook and paste it there when you are ready.',
    );
  }

  async copyShareText(): Promise<void> {
    await this.copyShareValue(this.shareText, 'Draft text copied.');
  }

  async copyShareLinks(): Promise<void> {
    const links = this.shareDraft?.items.map((item) => item.mapsLink).join('\n') ?? '';
    if (!links) {
      await this.presentToast('There is no Maps link in this draft.');
      return;
    }
    await this.copyShareValue(links, 'Maps link copied.');
  }

  openMapsLink(event: Event, url: string): void {
    event.preventDefault();
    if (!this.canInteractWithReports || this.isSharing) {
      return;
    }
    if (!this.grievanceShare.openQuickShare(url)) {
      void this.presentToast('The Maps link could not be opened. Copy the link instead.');
    }
  }

  private async copyShareValue(value: string, successMessage: string): Promise<void> {
    if (!this.canInteractWithReports) {
      return;
    }
    try {
      await this.grievanceShare.copyToClipboard(value);
      await this.presentToast(successMessage);
    } catch (error) {
      await this.presentToast(error instanceof Error ? error.message : 'The text could not be copied.');
    }
  }

  async markSelectedAsShared(): Promise<void> {
    if (!this.canInteractWithReports || !this.selectedShareReports.length) {
      return;
    }
    this.telemetryService.markShared(this.selectedShareReports.map((report) => report.id));
    await this.presentToast('Status updated to Shared by you.');
    this.closeSharePreview();
    this.selectedReportIds = new Set();
  }

  private async presentToast(message: string, duration = 3000): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration, position: 'bottom' });
    await toast.present();
  }

  showOnMap(): void { void this.router.navigateByUrl('/map'); }

  exportRecords(format: 'json' | 'csv'): void {
    if (!this.canInteractWithReports || !this.rawReports.length) return;
    const fields = ['id', 'timestamp', 'latitude', 'longitude', 'severity', 'status', 'gForce'];
    const content = format === 'json'
      ? JSON.stringify(this.rawReports, null, 2)
      : [fields.join(','), ...this.rawReports.map((r) => fields.map((field) => JSON.stringify(r[field as keyof PotholeReport])).join(','))].join('\n');
    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ruttly-telemetry-${new Date().toISOString().slice(0, 10)}.${format}`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  confirmReport(event: Event, id: string): void {
    event.stopPropagation();
    if (!this.canInteractWithReports) return;
    this.telemetryService.confirmReport(id);
  }

  dismissReport(event: Event, id: string): void {
    event.stopPropagation();
    if (!this.canInteractWithReports) return;
    this.telemetryService.dismissReport(id);
  }

  async clearAllData(): Promise<void> {
    if (!this.canInteractWithReports) {
      return;
    }
    const alert = await this.alertCtrl.create({
      header: 'Clear All Telemetry',
      message: 'Remove all recorded impact detections and start fresh with 0 reports?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear All',
          role: 'destructive',
          handler: () => {
            if (!this.canInteractWithReports) {
              void this.presentToast('Clearing is disabled while moving or without a fresh safe-speed reading.');
              return;
            }
            this.telemetryService.clearAll();
            this.expandedClusterIds.clear();
            void this.toastCtrl.create({
              message: 'All telemetry records cleared. Ready for live ride sensing.',
              duration: 2500,
              position: 'bottom',
            }).then((t) => t.present());
          },
        },
      ],
    });
    await alert.present();
  }

  getDominantSeverityLabel(severity: HazardSeverity): string {
    switch (severity) {
      case 'alarming':
        return 'Alarming';
      case 'severe':
        return 'Severe';
      case 'moderate':
        return 'Moderate';
    }
  }
}
