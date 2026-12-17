import { Injectable, OnDestroy } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';
import { Geolocation, type Position } from '@capacitor/geolocation';
import { GeocodeResult, RouteResult } from '../models/map.model';
import { GoogleMapsLoaderService } from './google-maps-loader.service';
import { SensorDetectionService } from './sensor-detection.service';

@Injectable({
  providedIn: 'root',
})
export class MapNavigationService implements OnDestroy {
  private watchId: string | null = null;
  private trackingRequested = false;
  private readonly locationServicesSub: Subscription;

  private readonly currentPositionSubject = new BehaviorSubject<Position | null>(null);
  /** Latest known GPS fix, driving the map viewport and route progress. */
  readonly currentPosition$: Observable<Position | null> = this.currentPositionSubject.asObservable();

  constructor(
    private readonly googleMapsLoader: GoogleMapsLoaderService,
    private readonly sensorDetection: SensorDetectionService,
  ) {
    this.locationServicesSub = this.sensorDetection.locationServicesState$.subscribe((state) => {
      if (
        this.trackingRequested &&
        !this.watchId &&
        Capacitor.getPlatform() === 'android' &&
        state === 'enabled'
      ) {
        void this.startTracking();
      }
    });
  }

  async startTracking(): Promise<void> {
    this.trackingRequested = true;
    if (
      this.watchId ||
      (Capacitor.getPlatform() === 'android' && this.sensorDetection.locationServicesState === 'disabled')
    ) {
      return;
    }
    this.watchId = await Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: 10000 },
      (position, err) => {
        if (err) {
          console.warn('BumpAlert: navigation location watch error', err);
          return;
        }
        if (position) {
          this.currentPositionSubject.next(position);
        }
      },
    );
  }

  async stopTracking(): Promise<void> {
    this.trackingRequested = false;
    if (this.watchId) {
      await Geolocation.clearWatch({ id: this.watchId });
      this.watchId = null;
    }
  }

  async getCurrentPosition(): Promise<Position> {
    return Geolocation.getCurrentPosition({ enableHighAccuracy: true });
  }

  /** Looks up destination suggestions with Google Places, falling back to Geocoding if unavailable. */
  async geocodeAddress(query: string): Promise<GeocodeResult[]> {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      return [];
    }

    const maps = await this.googleMapsLoader.load();
    if (maps.places?.AutocompleteService) {
      const autocomplete = new maps.places.AutocompleteService();
      const predictions = await new Promise<google.maps.places.AutocompletePrediction[]>((resolve, reject) => {
        autocomplete.getPlacePredictions({ input: trimmed }, (results, status) => {
          if (status === maps.places.PlacesServiceStatus.ZERO_RESULTS) return resolve([]);
          if (status !== maps.places.PlacesServiceStatus.OK || !results) return reject(new Error(`Place search failed with status ${status}`));
          resolve(results);
        });
      });
      return Promise.all(
        predictions
          .filter((prediction) => Boolean(prediction.place_id))
          .slice(0, 5)
          .map((prediction) => this.resolvePlace(prediction.place_id, prediction.description)),
      );
    }

    const geocoder = new maps.Geocoder();

    return new Promise<GeocodeResult[]>((resolve, reject) => {
      geocoder.geocode({ address: trimmed }, (results, status) => {
        if (status !== 'OK' || !results) {
          if (status === 'ZERO_RESULTS') {
            resolve([]);
            return;
          }
          reject(new Error(`Geocoding failed with status ${status}`));
          return;
        }

        resolve(
          results.map((r) => ({
            label: r.formatted_address,
            latitude: r.geometry.location.lat(),
            longitude: r.geometry.location.lng(),
          })),
        );
      });
    });
  }

  async reverseGeocode(latitude: number, longitude: number): Promise<GeocodeResult | null> {
    const maps = await this.googleMapsLoader.load();
    const geocoder = new maps.Geocoder();

    return new Promise<GeocodeResult | null>((resolve, reject) => {
      geocoder.geocode({ location: { lat: latitude, lng: longitude } }, (results, status) => {
        if (status === 'ZERO_RESULTS') {
          resolve(null);
          return;
        }

        const result = results?.[0];
        if (status !== 'OK' || !result) {
          reject(new Error(`Reverse geocoding failed with status ${status}`));
          return;
        }

        const component = (type: string) =>
          result.address_components.find((item) => item.types.includes(type));
        const area =
          component('neighborhood')?.long_name ??
          component('sublocality_level_1')?.long_name ??
          component('sublocality')?.long_name;
        const city =
          component('locality')?.long_name ??
          component('postal_town')?.long_name ??
          component('administrative_area_level_2')?.long_name;

        resolve({
          label: result.formatted_address,
          latitude,
          longitude,
          area,
          city,
          state: component('administrative_area_level_1')?.long_name,
          countryCode: component('country')?.short_name,
        });
      });
    });
  }

  private async resolvePlace(placeId: string, label: string): Promise<GeocodeResult> {
    const maps = await this.googleMapsLoader.load();
    const geocoder = new maps.Geocoder();
    return new Promise<GeocodeResult>((resolve, reject) => {
      geocoder.geocode({ placeId }, (results, status) => {
        const result = results?.[0];
        if (status !== 'OK' || !result) return reject(new Error(`Place details failed with status ${status}`));
        resolve({
          label,
          latitude: result.geometry.location.lat(),
          longitude: result.geometry.location.lng(),
          placeId,
        });
      });
    });
  }

  /** Computes a driving route between two coordinates via Google Directions. */
  async getRoute(
    origin: { latitude: number; longitude: number },
    destination: { latitude: number; longitude: number },
  ): Promise<RouteResult> {
    const maps = await this.googleMapsLoader.load();
    const directionsService = new maps.DirectionsService();

    return new Promise<RouteResult>((resolve, reject) => {
      directionsService.route(
        {
          origin: { lat: origin.latitude, lng: origin.longitude },
          destination: { lat: destination.latitude, lng: destination.longitude },
          travelMode: maps.TravelMode.DRIVING,
        },
        (result, status) => {
          if (status !== 'OK' || !result) {
            reject(new Error(`Routing failed with status ${status}`));
            return;
          }

          const leg = result.routes[0]?.legs[0];
          if (!leg) {
            reject(new Error('No route found between the selected points'));
            return;
          }

          resolve({
            points: result.routes[0].overview_path.map((p) => ({
              latitude: p.lat(),
              longitude: p.lng(),
            })),
            distanceMeters: leg.distance?.value ?? 0,
            durationSeconds: leg.duration?.value ?? 0,
          });
        },
      );
    });
  }

  ngOnDestroy(): void {
    this.locationServicesSub.unsubscribe();
    void this.stopTracking();
  }
}
