import { calculateGForce, extractAcceleration, vibrationMagnitudeG } from './sensor-math';

describe('sensor acceleration calculations', () => {
  it('treats a stationary linear acceleration sample as zero impact and vibration', () => {
    const sample = { acceleration: { x: 0, y: 0, z: 0 } };
    const reading = extractAcceleration(sample);

    expect(reading).toEqual({ x: 0, y: 0, z: 0, includesGravity: false });
    expect(calculateGForce(sample)).toBe(0);
    expect(reading && vibrationMagnitudeG(reading)).toBe(0);
  });

  it('subtracts gravity from gravity-inclusive readings at rest', () => {
    const sample = { accelerationIncludingGravity: { x: 0, y: 0, z: 9.80665 } };
    const reading = extractAcceleration(sample);

    expect(calculateGForce(sample)).toBe(0);
    expect(reading && vibrationMagnitudeG(reading)).toBe(0);
  });

  it('does not fabricate an impact when a device provides no acceleration vector', () => {
    expect(extractAcceleration({})).toBeNull();
    expect(calculateGForce({})).toBe(0);
  });
});
