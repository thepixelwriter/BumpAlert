import { PotholeReport } from '../models/pothole-report.model';
import {
  AuthorityContact,
  ShareDraftItem,
  authorityMatchesLocation,
  buildShareCaption,
  countXCharacters,
  getSharedCoordinates,
} from './grievance-share.service';

describe('share draft helpers', () => {
  const report: PotholeReport = {
    id: 'hazard-1',
    latitude: 28.432834,
    longitude: 77.503546,
    timestamp: 1781802000000,
    gForce: 2.4,
    hazardType: 'Road anomaly',
    severity: 'severe',
    status: 'pending',
  };

  const item: ShareDraftItem = {
    reportId: report.id,
    hazardType: report.hazardType ?? 'Road anomaly',
    severity: report.severity,
    gForce: report.gForce,
    timestamp: report.timestamp,
    latitude: report.latitude,
    longitude: report.longitude,
    address: 'Sector 18, Noida',
    mapsLink: 'https://www.google.com/maps?q=28.432834,77.503546',
    imageSource: 'unavailable',
    geocode: {
      label: 'Sector 18, Noida',
      latitude: report.latitude,
      longitude: report.longitude,
      city: 'Noida',
      state: 'Uttar Pradesh',
      countryCode: 'IN',
    },
  };

  it('keeps exact coordinates to six decimals and rounds approximate coordinates to a 100m-scale grid', () => {
    expect(getSharedCoordinates(report.latitude, report.longitude, 'exact')).toEqual({
      latitude: 28.432834,
      longitude: 77.503546,
    });
    expect(getSharedCoordinates(report.latitude, report.longitude, 'approximate')).toEqual({
      latitude: 28.433,
      longitude: 77.504,
    });
  });

  it('builds editable English and Hindi caption starting points without unverified authority tags', () => {
    const english = buildShareCaption([item], 'en', 'exact');
    const hindi = buildShareCaption([item], 'hi', 'approximate');

    expect(english).toContain('BumpAlert detected a road anomaly');
    expect(english).toContain('Coordinates: 28.432834, 77.503546');
    expect(english).not.toContain('@NHAI');
    expect(hindi).toContain('अनुमानित क्षेत्र');
    expect(hindi).toContain('निर्देशांक: 28.433, 77.504');
  });

  it('counts X weighted characters and treats every URL as 23 characters', () => {
    expect(countXCharacters('a'.repeat(280))).toBe(280);
    expect(countXCharacters('😀')).toBe(2);
    expect(countXCharacters('See https://example.com/long-link')).toBe(27);
  });

  it('matches authority suggestions only when every configured location field matches', () => {
    const authority: AuthorityContact = {
      id: 'noida-pwd',
      name: 'Noida PWD',
      kind: 'url',
      value: 'https://example.gov.in/complaints',
      lastVerified: '2026-01-15',
      location: { city: 'Noida', state: 'Uttar Pradesh', countryCode: 'IN' },
    };

    expect(authorityMatchesLocation(authority, item.geocode)).toBeTrue();
    expect(authorityMatchesLocation(authority, { ...item.geocode!, city: 'Delhi' })).toBeFalse();
    expect(authorityMatchesLocation(authority, null)).toBeFalse();
  });
});
