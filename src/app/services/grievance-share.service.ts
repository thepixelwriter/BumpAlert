import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { GeocodeResult } from '../models/map.model';
import { PotholeReport } from '../models/pothole-report.model';
import { MapNavigationService } from './map-navigation.service';

export type ShareLanguage = 'en' | 'hi';
export type LocationPrecision = 'exact' | 'approximate';
export type ShareImageSource = 'street-view' | 'satellite' | 'unavailable';

export interface ShareDraftItem {
  reportId: string;
  hazardType: string;
  severity: PotholeReport['severity'];
  gForce: number;
  timestamp: number;
  latitude: number;
  longitude: number;
  address: string | null;
  addressLookupError?: string;
  mapsLink: string;
  imageDataUrl?: string;
  imageSource: ShareImageSource;
  imageError?: string;
  geocode: GeocodeResult | null;
}

export interface ShareDraft {
  items: ShareDraftItem[];
  caption: string;
  language: ShareLanguage;
  precision: LocationPrecision;
}

export interface AuthorityContact {
  id: string;
  name: string;
  kind: 'handle' | 'helpline' | 'url';
  value: string;
  lastVerified: string;
  location: {
    city?: string;
    state?: string;
    countryCode?: string;
  };
}

export interface SystemShareResult {
  disposition: 'target-selected' | 'dismissed';
  activityType?: string;
  cleanupWarning?: string;
}

const AUTHORITY_CATALOG_PATH = 'assets/data/authorities.json';

export function getSharedCoordinates(
  latitude: number,
  longitude: number,
  precision: LocationPrecision,
): { latitude: number; longitude: number } {
  const decimalPlaces = precision === 'exact' ? 6 : 3;
  const scale = 10 ** decimalPlaces;
  return {
    latitude: Math.round(latitude * scale) / scale,
    longitude: Math.round(longitude * scale) / scale,
  };
}

export function buildShareCaption(
  items: ShareDraftItem[],
  language: ShareLanguage,
  precision: LocationPrecision,
): string {
  const heading = language === 'hi'
    ? 'BumpAlert ने सड़क पर असामान्य झटका दर्ज किया।'
    : 'BumpAlert detected a road anomaly.';
  const reportText = items.map((item) => {
    const timestamp = new Date(item.timestamp).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN');
    const decimalPlaces = precision === 'exact' ? 6 : 3;
    const coordinates = `${item.latitude.toFixed(decimalPlaces)}, ${item.longitude.toFixed(decimalPlaces)}`;
    const hazardType = language === 'hi' && item.hazardType === 'Road anomaly'
      ? 'सड़क की स्थिति'
      : item.hazardType;
    const severity = language === 'hi'
      ? { moderate: 'मध्यम', severe: 'गंभीर', alarming: 'अत्यधिक' }[item.severity]
      : item.severity;
    const locationLabel = language === 'hi'
      ? `${precision === 'approximate' ? 'अनुमानित क्षेत्र' : 'स्थान'}: ${item.address ?? coordinates}`
      : `${precision === 'approximate' ? 'Approximate area' : 'Location'}: ${item.address ?? coordinates}`;
    const coordinateText = language === 'hi'
      ? `निर्देशांक: ${coordinates}`
      : `Coordinates: ${coordinates}`;

    return `${hazardType} · ${severity} (${item.gForce.toFixed(2)} G) · ${timestamp}\n${locationLabel}\n${coordinateText}`;
  });

  return [heading, ...reportText].join('\n\n');
}

export function countXCharacters(text: string): number {
  const urls = text.match(/https?:\/\/[^\s]+/g) ?? [];
  const textWithoutUrls = text.replace(/https?:\/\/[^\s]+/g, '');
  const weightedCharacters = Array.from(textWithoutUrls).reduce((total, character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    const weightOne =
      codePoint <= 0x10ff ||
      (codePoint >= 0x2000 && codePoint <= 0x200d) ||
      (codePoint >= 0x2010 && codePoint <= 0x201f) ||
      (codePoint >= 0x2032 && codePoint <= 0x2037);
    return total + (weightOne ? 1 : 2);
  }, 0);
  return weightedCharacters + urls.length * 23;
}

@Injectable({
  providedIn: 'root',
})
export class GrievanceShareService {
  constructor(
    private readonly http: HttpClient,
    private readonly mapNavigation: MapNavigationService,
  ) {}

  getStaticMapUrl(latitude: number, longitude: number, width = 640, height = 400, mapType = 'roadmap'): string {
    const apiKey = environment.googleMapsApiKey;
    const safeApiKey = apiKey && apiKey !== 'YOUR_GOOGLE_MAPS_API_KEY' ? apiKey : '';
    const params = new URLSearchParams({
      center: `${latitude},${longitude}`,
      zoom: '18',
      size: `${width}x${height}`,
      scale: '2',
      maptype: mapType || 'roadmap',
      markers: `color:red%7C${latitude},${longitude}`,
    });

    if (safeApiKey) {
      params.set('key', safeApiKey);
    }

    return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
  }

  getStreetViewUrl(latitude: number, longitude: number, width = 640, height = 400): string {
    const apiKey = environment.googleMapsApiKey;
    const safeApiKey = apiKey && apiKey !== 'YOUR_GOOGLE_MAPS_API_KEY' ? apiKey : '';
    const params = new URLSearchParams({
      size: `${Math.min(width, 640)}x${Math.min(height, 640)}`,
      location: `${latitude},${longitude}`,
      fov: '90',
      heading: '0',
      pitch: '0',
    });

    if (safeApiKey) {
      params.set('key', safeApiKey);
    }

    return `https://maps.googleapis.com/maps/api/streetview?${params.toString()}`;
  }

  async createDraft(
    reports: PotholeReport[],
    language: ShareLanguage = 'en',
    precision: LocationPrecision = 'exact',
  ): Promise<ShareDraft> {
    if (reports.length === 0) {
      throw new Error('Select at least one road anomaly to prepare a share draft.');
    }

    const items = await Promise.all(reports.map(async (report) => {
      const coordinates = getSharedCoordinates(report.latitude, report.longitude, precision);
      let geocode: GeocodeResult | null = null;
      let addressLookupError: string | undefined;

      try {
        geocode = await this.mapNavigation.reverseGeocode(coordinates.latitude, coordinates.longitude);
      } catch (error) {
        addressLookupError = `Address lookup failed: ${errorMessage(error)}. Coordinates are shown instead.`;
      }

      const address = precision === 'approximate'
        ? geocode?.area ?? geocode?.city ?? geocode?.state ?? null
        : geocode?.label ?? null;
      const cardReport = { ...report, ...coordinates };
      const image = await this.createCardImage(cardReport, address, language, precision);

      return {
        reportId: report.id,
        hazardType: report.hazardType?.trim() || 'Road anomaly',
        severity: report.severity,
        gForce: report.gForce,
        timestamp: report.timestamp,
        ...coordinates,
        address,
        addressLookupError,
        mapsLink: this.getMapsLink(coordinates.latitude, coordinates.longitude),
        ...image,
        geocode,
      } satisfies ShareDraftItem;
    }));

    return {
      items,
      caption: buildShareCaption(items, language, precision),
      language,
      precision,
    };
  }

  async getAuthoritySuggestions(draft: ShareDraft): Promise<AuthorityContact[]> {
    const response = await firstValueFrom(this.http.get<unknown>(AUTHORITY_CATALOG_PATH));
    if (!response || typeof response !== 'object' || !('authorities' in response) || !Array.isArray(response.authorities)) {
      throw new Error('The authority suggestions file has an invalid format.');
    }

    const authorities = response.authorities.filter(isAuthorityContact);
    if (authorities.length !== response.authorities.length) {
      throw new Error('The authority suggestions file contains an invalid entry.');
    }

    return authorities.filter((authority) =>
      draft.items.some((item) => authorityMatchesLocation(authority, item.geocode)),
    );
  }

  formatShareText(draft: ShareDraft, caption: string, includeMapLinks: boolean): string {
    const links = includeMapLinks ? draft.items.map((item) => item.mapsLink) : [];
    return [caption.trim(), ...links].filter(Boolean).join('\n\n');
  }

  getQuickShareUrl(
    platform: 'x' | 'whatsapp' | 'telegram',
    draft: ShareDraft,
    caption: string,
    includeMapLinks: boolean,
  ): string {
    const text = this.formatShareText(draft, caption, includeMapLinks);
    const firstLink = includeMapLinks ? draft.items[0]?.mapsLink ?? '' : '';

    switch (platform) {
      case 'x':
        return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
      case 'whatsapp':
        return `https://wa.me/?text=${encodeURIComponent(text)}`;
      case 'telegram': {
        const remainingLinks = includeMapLinks ? draft.items.slice(1).map((item) => item.mapsLink) : [];
        const telegramText = [caption.trim(), ...remainingLinks].filter(Boolean).join('\n\n');
        return `https://t.me/share/url?url=${encodeURIComponent(firstLink)}&text=${encodeURIComponent(telegramText)}`;
      }
    }
  }

  openQuickShare(url: string): boolean {
    const target = window.open(url, '_blank');
    if (!target) {
      return false;
    }
    target.opener = null;
    return true;
  }

  async copyToClipboard(value: string): Promise<void> {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    if (!copied) {
      throw new Error('Clipboard access is unavailable. Select and copy the text manually.');
    }
  }

  async shareViaSystem(
    draft: ShareDraft,
    caption: string,
    includeImage: boolean,
    includeMapLinks: boolean,
  ): Promise<SystemShareResult> {
    const text = this.formatShareText(draft, caption, includeMapLinks);
    const imageItems = includeImage ? draft.items.filter((item) => item.imageDataUrl) : [];

    if (includeImage && imageItems.length !== draft.items.length) {
      throw new Error('An image is unavailable for at least one selected report. Turn off image sharing to continue.');
    }

    if (Capacitor.isNativePlatform()) {
      return this.shareOnNativePlatform(text, imageItems);
    }

    if (!navigator.share) {
      throw new Error('The system share sheet is not available in this browser. Use a quick-share or copy option instead.');
    }

    const files = imageItems.map((item) => this.dataUrlToFile(item.imageDataUrl!, `bumpalert-${item.reportId}.png`));
    if (files.length && (!navigator.canShare || !navigator.canShare({ files }))) {
      throw new Error('This browser cannot attach images to a share. Turn off image sharing or use a native app.');
    }

    try {
      await navigator.share({
        title: 'BumpAlert road anomaly',
        text,
        files: files.length ? files : undefined,
      });
      return { disposition: 'target-selected' };
    } catch (error) {
      if (isAbortError(error)) {
        return { disposition: 'dismissed' };
      }
      throw error;
    }
  }

  private async shareOnNativePlatform(
    text: string,
    imageItems: ShareDraftItem[],
  ): Promise<SystemShareResult> {
    const canShare = await Share.canShare();
    if (!canShare.value) {
      throw new Error('The system share sheet is not available on this device.');
    }

    const paths: string[] = [];
    let result: Awaited<ReturnType<typeof Share.share>> | undefined;
    let shareError: unknown;

    try {
      const files: string[] = [];
      for (const item of imageItems) {
        const path = `bumpalert-share-${sanitizeFileName(item.reportId)}.png`;
        const writtenFile = await Filesystem.writeFile({
          path,
          data: dataUrlToBase64(item.imageDataUrl!),
          directory: Directory.Cache,
        });
        paths.push(path);
        files.push(writtenFile.uri);
      }

      result = await Share.share({
        title: 'BumpAlert road anomaly',
        text,
        files: files.length ? files : undefined,
        dialogTitle: 'Share via...',
      });
    } catch (error) {
      shareError = error;
    }

    const cleanupFailures: unknown[] = [];
    for (const path of paths) {
      try {
        await Filesystem.deleteFile({ path, directory: Directory.Cache });
      } catch (error) {
        cleanupFailures.push(error);
      }
    }

    if (shareError) {
      if (cleanupFailures.length) {
        throw new Error(`Sharing failed: ${errorMessage(shareError)} Temporary image cleanup also failed.`);
      }
      if (isAbortError(shareError)) {
        return { disposition: 'dismissed' };
      }
      throw shareError;
    }

    return {
      disposition: result?.activityType ? 'target-selected' : 'dismissed',
      activityType: result?.activityType,
      cleanupWarning: cleanupFailures.length
        ? 'The share was handed off, but a temporary image could not be removed from the app cache.'
        : undefined,
    };
  }

  private async createCardImage(
    report: PotholeReport,
    address: string | null,
    language: ShareLanguage,
    precision: LocationPrecision,
  ): Promise<Pick<ShareDraftItem, 'imageDataUrl' | 'imageSource' | 'imageError'>> {
    try {
      const image = await this.loadImage(this.getStreetViewUrl(report.latitude, report.longitude, 640, 380));
      return { imageDataUrl: this.renderCard(report, address, image, language, precision), imageSource: 'street-view' };
    } catch {
      try {
        const image = await this.loadImage(this.getStaticMapUrl(report.latitude, report.longitude, 640, 380, 'satellite'));
        return { imageDataUrl: this.renderCard(report, address, image, language, precision), imageSource: 'satellite' };
      } catch {
        return {
          imageSource: 'unavailable',
          imageError: 'Street View and satellite imagery are unavailable for this location. You can continue without an image.',
        };
      }
    }
  }

  private renderCard(
    report: PotholeReport,
    address: string | null,
    image: HTMLImageElement,
    language: ShareLanguage,
    precision: LocationPrecision,
  ): string {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }

    ctx.fillStyle = '#0e131b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, 360);
    ctx.fillStyle = 'rgba(14, 19, 27, 0.94)';
    ctx.fillRect(0, 0, canvas.width, 58);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(language === 'hi' ? 'BumpAlert सड़क की स्थिति' : 'BumpAlert road condition', 28, 38);
    ctx.fillStyle = '#17202c';
    ctx.fillRect(0, 360, canvas.width, 240);
    ctx.fillStyle = report.severity === 'alarming' ? '#f87171' : report.severity === 'severe' ? '#fb923c' : '#38bdf8';
    ctx.font = '700 20px system-ui, sans-serif';
    const hazardType = report.hazardType?.trim() || (language === 'hi' ? 'सड़क की स्थिति' : 'Road anomaly');
    const severity = language === 'hi'
      ? { moderate: 'मध्यम', severe: 'गंभीर', alarming: 'अत्यधिक' }[report.severity]
      : report.severity.toUpperCase();
    ctx.fillText(`${hazardType} · ${severity}`, 28, 402);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 30px system-ui, sans-serif';
    ctx.fillText(`${report.gForce.toFixed(2)} G`, 28, 450);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px system-ui, sans-serif';
    const location = address ?? `${report.latitude.toFixed(3)}, ${report.longitude.toFixed(3)}`;
    const locationLabel = language === 'hi'
      ? `${precision === 'approximate' ? 'अनुमानित क्षेत्र' : 'स्थान'}`
      : `${precision === 'approximate' ? 'Approximate area' : 'Location'}`;
    const coordinatesLabel = language === 'hi' ? 'निर्देशांक' : 'Coordinates';
    ctx.fillText(`${locationLabel}: ${location}`.slice(0, 94), 28, 492);
    ctx.fillText(`${coordinatesLabel}: ${report.latitude.toFixed(6)}, ${report.longitude.toFixed(6)}`, 28, 522);
    ctx.fillText(new Date(report.timestamp).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN'), 28, 552);

    return canvas.toDataURL('image/png');
  }

  private getMapsLink(latitude: number, longitude: number): string {
    return `https://www.google.com/maps?q=${latitude},${longitude}`;
  }

  private loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Map image could not be loaded.'));
      image.src = src;
    });
  }

  private dataUrlToFile(dataUrl: string, filename: string): File {
    const [metadata, data] = dataUrl.split(',');
    if (!metadata?.includes('base64') || !data) {
      throw new Error('The generated share image is not a valid data URL.');
    }
    const mimeType = metadata.match(/data:(.*?);base64/)?.[1] ?? 'image/png';
    const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
    return new File([bytes], filename, { type: mimeType });
  }
}

function dataUrlToBase64(dataUrl: string): string {
  const separator = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:image/png;base64,') || separator < 0) {
    throw new Error('The generated share image is not a valid PNG data URL.');
  }
  return dataUrl.slice(separator + 1);
}

function sanitizeFileName(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'an unknown error occurred';
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function isAuthorityContact(value: unknown): value is AuthorityContact {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const authority = value as Partial<AuthorityContact>;
  return typeof authority.id === 'string' &&
    typeof authority.name === 'string' &&
    (authority.kind === 'handle' || authority.kind === 'helpline' || authority.kind === 'url') &&
    typeof authority.value === 'string' &&
    typeof authority.lastVerified === 'string' &&
    Number.isFinite(Date.parse(authority.lastVerified)) &&
    !!authority.location &&
    typeof authority.location === 'object';
}

export function authorityMatchesLocation(authority: AuthorityContact, location: GeocodeResult | null): boolean {
  if (!location) {
    return false;
  }
  const scope = authority.location;
  const hasScope = Boolean(scope.city || scope.state || scope.countryCode);
  return hasScope &&
    (!scope.city || normalize(scope.city) === normalize(location.city ?? '')) &&
    (!scope.state || normalize(scope.state) === normalize(location.state ?? '')) &&
    (!scope.countryCode || normalize(scope.countryCode) === normalize(location.countryCode ?? ''));
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase();
}
