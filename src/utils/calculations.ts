import { getActiveLang, type Language } from './i18n';

export interface BenchCalcInput {
  rearTireDiameterMm: number;
  pinionTeeth: number;
  gearTeeth: number;
  factoryMotorRpm: number;
  benchRollerRpm: number;
  rollerDiameterMm: number;
  carWeightGrams?: number;
  motorTorqueGcm?: number;
}

export type TrackCharacter =
  | 'Korte / agressieve baan'
  | 'Allround'
  | 'Lange / snelle baan';

export interface BenchCalcResult {
  gearRatio: number;
  wheelCircumferenceMm: number;
  rollerCircumferenceMm: number;
  rolloutMmPerRev: number;
  revsPerMeter: number;
  theoreticalWheelRpm: number;
  theoreticalSpeedKmh: number;
  theoreticalSpeedMs: number;
  theoreticalScaleSpeedKmh: number;
  measuredWheelRpm: number;
  measuredMotorRpm: number;
  measuredSpeedKmh: number;
  measuredSpeedMs: number;
  measuredScaleSpeedKmh: number;
  indexPct: number;
  speedDiffKmh: number;
  speedDiffMs: number;
  rpmDiff: number;
  accelMs2: number;
  effectiveSpeedMs: number;
  timeTo80PctSec: number;
  timeTo3mSec: number;
  timeTo5mSec: number;
  tauSec: number;
  trackCharacter: TrackCharacter;
  formulaPreview: string;
  isBenchValid: boolean;
}

const DEFAULT_CAR_WEIGHT_G = 80;
const DEFAULT_MOTOR_TORQUE_GCM = 180;
const GCM_TO_NM = 9.80665 / 100_000;
// Effective torque factor accounts for brush/bearing friction & partial grip transfer at launch
const LAUNCH_FORCE_FACTOR = 0.30;

export function round(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function solveTimeForDistance(vMax: number, tau: number, targetDist: number): number {
  if (vMax <= 0 || tau <= 0 || targetDist <= 0) return 0;
  // Exact integral of v(t) = vMax * (1 - exp(-t/tau)): x(t) = vMax * (t - tau * (1 - exp(-t/tau)))
  let lo = 0;
  let hi = Math.max(1, targetDist / vMax + tau * 4);
  for (let i = 0; i < 36; i++) {
    const mid = (lo + hi) * 0.5;
    const dist = vMax * (mid - tau * (1 - Math.exp(-mid / tau)));
    if (dist < targetDist) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

export function classifyTrackCharacter(revsPerMeter: number): TrackCharacter {
  if (revsPerMeter >= 52) return 'Korte / agressieve baan';
  if (revsPerMeter <= 41) return 'Lange / snelle baan';
  return 'Allround';
}

export function calculateBenchMetrics(input: BenchCalcInput): BenchCalcResult {
  const rearTire = Math.max(1, Number(input.rearTireDiameterMm) || 0);
  const pinion = Math.max(1, Number(input.pinionTeeth) || 0);
  const gear = Math.max(1, Number(input.gearTeeth) || 0);
  const factoryMotorRpm = Math.max(1, Number(input.factoryMotorRpm) || 0);
  const rollerDiameter = Math.max(1, Number(input.rollerDiameterMm) || 25);
  const benchRollerRpm = Math.max(0, Number(input.benchRollerRpm) || 0);
  const weightKg = Math.max(0.03, (Number(input.carWeightGrams) || DEFAULT_CAR_WEIGHT_G) / 1000);
  const torqueGcm = Math.max(40, Number(input.motorTorqueGcm) || DEFAULT_MOTOR_TORQUE_GCM);

  const gearRatio = gear / pinion;
  const wheelCircumferenceMm = Math.PI * rearTire;
  const rollerCircumferenceMm = Math.PI * rollerDiameter;
  const rolloutMmPerRev = wheelCircumferenceMm / gearRatio;
  const revsPerMeter = 1000 / rolloutMmPerRev;

  const theoreticalWheelRpm = factoryMotorRpm / gearRatio;
  const theoreticalSpeedMs = (theoreticalWheelRpm / 60) * (wheelCircumferenceMm / 1000);
  const theoreticalSpeedKmh = theoreticalSpeedMs * 3.6;
  const theoreticalScaleSpeedKmh = theoreticalSpeedKmh * 32;

  const isBenchValid = benchRollerRpm > 0;
  // Exact user formula: benchRollerRpm * rollerDiameter / rearTireDiameter * (gear / pinion)
  const measuredWheelRpm = isBenchValid ? benchRollerRpm * (rollerDiameter / rearTire) : 0;
  const measuredMotorRpm = isBenchValid ? measuredWheelRpm * gearRatio : 0;
  const measuredSpeedMs = isBenchValid
    ? (benchRollerRpm / 60) * (rollerCircumferenceMm / 1000)
    : 0;
  const measuredSpeedKmh = measuredSpeedMs * 3.6;
  const measuredScaleSpeedKmh = measuredSpeedKmh * 32;

  const indexPct =
    isBenchValid && theoreticalSpeedKmh > 0
      ? (measuredSpeedKmh / theoreticalSpeedKmh) * 100
      : 0;

  const speedDiffKmh = isBenchValid ? measuredSpeedKmh - theoreticalSpeedKmh : 0;
  const speedDiffMs = isBenchValid ? measuredSpeedMs - theoreticalSpeedMs : 0;
  const rpmDiff = isBenchValid ? measuredMotorRpm - factoryMotorRpm : 0;

  // Effective efficiency clamped reasonably when bench reading exists
  const effFactor = isBenchValid
    ? Math.min(1.25, Math.max(0.45, indexPct / 100))
    : 0.90;

  // Initial launch acceleration estimate from motor torque, gear ratio, tire radius, weight & efficiency
  const torqueNm = torqueGcm * GCM_TO_NM;
  const wheelRadiusM = (rearTire / 2) / 1000;
  const stallDriveForceN = (torqueNm * gearRatio * effFactor) / wheelRadiusM;
  const accelMs2 = (stallDriveForceN * LAUNCH_FORCE_FACTOR) / weightKg;

  const effectiveSpeedMs = isBenchValid ? measuredSpeedMs : theoreticalSpeedMs;
  const tauSec = accelMs2 > 0 ? effectiveSpeedMs / accelMs2 : 0;
  // Time to reach 80% of v_max: 1 - exp(-t/tau) = 0.8 => t = tau * ln(5)
  const timeTo80PctSec = tauSec * Math.log(5);
  const timeTo3mSec = solveTimeForDistance(effectiveSpeedMs, tauSec, 3);
  const timeTo5mSec = solveTimeForDistance(effectiveSpeedMs, tauSec, 5);
  const trackCharacter = classifyTrackCharacter(revsPerMeter);

  const lang = getActiveLang();
  const formulaPreview = isBenchValid
    ? `${formatNum(benchRollerRpm, 0)} × ${formatNum(rollerDiameter, 1)} / ${formatNum(rearTire, 1)} × ${gear} / ${pinion} = ${formatNum(measuredMotorRpm, 0)} RPM`
    : lang === 'en'
      ? 'Enter an H&B Bench wheel/roller RPM to calculate motor RPM'
      : 'Vul een H&B Bench wiel/roller RPM in om de motor-RPM te berekenen';

  return {
    gearRatio,
    wheelCircumferenceMm,
    rollerCircumferenceMm,
    rolloutMmPerRev,
    revsPerMeter,
    theoreticalWheelRpm,
    theoreticalSpeedKmh,
    theoreticalSpeedMs,
    theoreticalScaleSpeedKmh,
    measuredWheelRpm,
    measuredMotorRpm,
    measuredSpeedKmh,
    measuredSpeedMs,
    measuredScaleSpeedKmh,
    indexPct,
    speedDiffKmh,
    speedDiffMs,
    rpmDiff,
    accelMs2,
    effectiveSpeedMs,
    timeTo80PctSec,
    timeTo3mSec,
    timeTo5mSec,
    tauSec,
    trackCharacter,
    formulaPreview,
    isBenchValid,
  };
}

export interface GearingMatrixCell {
  pinion: number;
  gear: number;
  ratio: number;
  rollout: number;
  revsPerMeter: number;
  speedKmh: number;
  speedMs: number;
  estimatedBenchSpeedKmh: number;
  estimatedBenchSpeedMs: number;
  accelMs2: number;
  isCurrent: boolean;
}

export function buildGearingMatrix(input: BenchCalcInput): {
  pinions: number[];
  gears: number[];
  rows: GearingMatrixCell[][];
} {
  const basePinion = Math.round(input.pinionTeeth);
  const baseGear = Math.round(input.gearTeeth);
  const baseCalc = calculateBenchMetrics(input);
  const indexFactor = baseCalc.isBenchValid ? baseCalc.indexPct / 100 : 1;

  const pinions = [basePinion - 1, basePinion, basePinion + 1].filter((p) => p >= 5 && p <= 30);
  const gears = [baseGear - 2, baseGear - 1, baseGear, baseGear + 1, baseGear + 2].filter(
    (g) => g >= 15 && g <= 60
  );

  const rows = gears.map((g) =>
    pinions.map((p) => {
      const cellCalc = calculateBenchMetrics({
        ...input,
        pinionTeeth: p,
        gearTeeth: g,
        benchRollerRpm: baseCalc.isBenchValid
          ? input.benchRollerRpm * (baseCalc.gearRatio / (g / p))
          : 0,
      });
      const speedMs = cellCalc.theoreticalSpeedMs;
      const estSpeedMs = speedMs * indexFactor;
      return {
        pinion: p,
        gear: g,
        ratio: cellCalc.gearRatio,
        rollout: cellCalc.rolloutMmPerRev,
        revsPerMeter: cellCalc.revsPerMeter,
        speedKmh: cellCalc.theoreticalSpeedKmh,
        speedMs,
        estimatedBenchSpeedKmh: estSpeedMs * 3.6,
        estimatedBenchSpeedMs: estSpeedMs,
        accelMs2: cellCalc.accelMs2,
        isCurrent: p === basePinion && g === baseGear,
      };
    })
  );

  return { pinions, gears, rows };
}

export interface AccelCurvePoint {
  distanceM: number;
  speedMs: number;
  timeSec: number;
}

export function buildAccelerationCurve(
  vMaxMs: number,
  accelMs2: number,
  maxDistanceM = 6,
  stepM = 0.25
): AccelCurvePoint[] {
  if (vMaxMs <= 0 || accelMs2 <= 0) return [];
  const tau = vMaxMs / accelMs2;
  const points: AccelCurvePoint[] = [{ distanceM: 0, speedMs: 0, timeSec: 0 }];
  for (let d = stepM; d <= maxDistanceM + 0.0001; d += stepM) {
    const dist = round(d, 2);
    const t = solveTimeForDistance(vMaxMs, tau, dist);
    const v = vMaxMs * (1 - Math.exp(-t / tau));
    points.push({ distanceM: dist, speedMs: v, timeSec: t });
  }
  return points;
}

export function findCrossoverDistance(
  vMaxA: number,
  accelA: number,
  vMaxB: number,
  accelB: number,
  maxDistanceM = 12
): number | null {
  if (vMaxA <= 0 || accelA <= 0 || vMaxB <= 0 || accelB <= 0) return null;
  const tauA = vMaxA / accelA;
  const tauB = vMaxB / accelB;
  let prevDiff = 0;
  for (let d = 0.25; d <= maxDistanceM; d += 0.1) {
    const tA = solveTimeForDistance(vMaxA, tauA, d);
    const tB = solveTimeForDistance(vMaxB, tauB, d);
    const vA = vMaxA * (1 - Math.exp(-tA / tauA));
    const vB = vMaxB * (1 - Math.exp(-tB / tauB));
    const diff = vA - vB;
    if (d > 0.3 && ((prevDiff < 0 && diff >= 0) || (prevDiff > 0 && diff <= 0))) {
      return round(d, 1);
    }
    prevDiff = diff;
  }
  return null;
}

export function formatNum(val: number, decimals = 1, langOverride?: Language): string {
  if (!Number.isFinite(val)) return '—';
  const locale = (langOverride ?? getActiveLang()) === 'en' ? 'en-US' : 'nl-NL';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function formatLapTime(sec: number, langOverride?: Language): string {
  if (!Number.isFinite(sec) || sec <= 0) return '—';
  return `${formatNum(sec, 3, langOverride)} s`;
}

export function formatDelta(deltaSec: number, langOverride?: Language): string {
  if (!Number.isFinite(deltaSec)) return '—';
  const lang = langOverride ?? getActiveLang();
  if (Math.abs(deltaSec) < 0.0005) return lang === 'en' ? '0.000 s' : '0,000 s';
  const sign = deltaSec > 0 ? '+' : '−';
  return `${sign}${formatNum(Math.abs(deltaSec), 3, lang)} s`;
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function avgSpeedKmhFromLap(lengthMeters: number, lapSec: number): number {
  if (lengthMeters <= 0 || lapSec <= 0) return 0;
  return (lengthMeters / lapSec) * 3.6;
}
