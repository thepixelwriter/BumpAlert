const GRAVITY_M_S2 = 9.80665;

interface AccelerationVector {
  x?: number | null;
  y?: number | null;
  z?: number | null;
}

export interface AccelerationSample {
  acceleration?: AccelerationVector | null;
  accelerationIncludingGravity?: AccelerationVector | null;
}

export interface LiveAcceleration {
  x: number;
  y: number;
  z: number;
  includesGravity?: boolean;
}

function hasVector(vector: AccelerationVector | null | undefined): vector is AccelerationVector {
  return !!vector && [vector.x, vector.y, vector.z].some((value) => typeof value === 'number' && Number.isFinite(value));
}

function magnitude(vector: AccelerationVector): number {
  const x = vector.x ?? 0;
  const y = vector.y ?? 0;
  const z = vector.z ?? 0;
  return Math.sqrt(x * x + y * y + z * z);
}

function roundHundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

export function extractAcceleration(sample: AccelerationSample): LiveAcceleration | null {
  const includesGravity = hasVector(sample.accelerationIncludingGravity);
  const vector = includesGravity ? sample.accelerationIncludingGravity : sample.acceleration;
  if (!hasVector(vector)) {
    return null;
  }
  return {
    x: roundHundredths(vector.x ?? 0),
    y: roundHundredths(vector.y ?? 0),
    z: roundHundredths(vector.z ?? 0),
    includesGravity,
  };
}

export function calculateGForce(sample: AccelerationSample): number {
  if (hasVector(sample.acceleration)) {
    return roundHundredths(magnitude(sample.acceleration) / GRAVITY_M_S2);
  }
  if (hasVector(sample.accelerationIncludingGravity)) {
    return roundHundredths(Math.abs(magnitude(sample.accelerationIncludingGravity) - GRAVITY_M_S2) / GRAVITY_M_S2);
  }
  return 0;
}

export function vibrationMagnitudeG(reading: LiveAcceleration): number {
  const accelerationMagnitude = magnitude(reading);
  const vibration = reading.includesGravity
    ? Math.abs(accelerationMagnitude - GRAVITY_M_S2) / GRAVITY_M_S2
    : accelerationMagnitude / GRAVITY_M_S2;
  return roundHundredths(vibration);
}
