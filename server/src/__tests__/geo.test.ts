import { describe, it, expect } from 'vitest';
import { distanceKm, estimateTrip, KITCHEN, isLatLng } from '../services/GeoService';

describe('GeoService', () => {
  it('measures straight-line distance in km', () => {
    // Osu kitchen to Kotoka airport is about 5.5 km as the crow flies.
    const airport = { lat: 5.6052, lng: -0.1668 };
    expect(distanceKm(KITCHEN, airport)).toBeGreaterThan(5);
    expect(distanceKm(KITCHEN, airport)).toBeLessThan(6);
    expect(distanceKm(KITCHEN, KITCHEN)).toBe(0);
  });

  it('estimates a multi-stop motorbike trip', () => {
    const rider = { lat: 5.5500, lng: -0.1900 };
    const customer = { lat: 5.5700, lng: -0.1750 };
    const trip = estimateTrip([rider, KITCHEN, customer]);
    expect(trip.distanceKm).toBeGreaterThan(2);
    expect(trip.distanceKm).toBeLessThan(6);
    expect(trip.minutes).toBeGreaterThanOrEqual(5);
  });

  it('rejects missing coordinates', () => {
    expect(isLatLng({ lat: 5.5, lng: -0.2 })).toBe(true);
    expect(isLatLng({ lat: null, lng: null })).toBe(false);
    expect(isLatLng({})).toBe(false);
    expect(isLatLng(undefined)).toBe(false);
  });
});
