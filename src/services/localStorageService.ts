import {
  BALLAST_PLACEMENTS,
  CHASSIS_FLOATS,
  FRONT_WHEELS_CONTACTS,
  GRIP_LEVELS,
  LANE_COUNTS,
  POD_FLOATS,
  POD_TYPES,
  RACE_CLASSES,
  TRACK_TYPES,
  resolveRaceClass,
  type Car,
  type CarInput,
  type TestSession,
  type TestSessionInput,
  type Track,
  type TrackInput,
  type UserPrefs,
} from '../types';
import {
  calculateBenchMetrics,
  clamp,
  computeReadyWeightGrams,
  deriveBallastPlacement,
  generateId,
  normalizeBallastZones,
  round,
  sumBallastZones,
} from '../utils/calculations';

const LOCAL_OWNER_ID = 'local';

const KEYS = {
  cars: 'slotlab_cars_v1',
  tracks: 'slotlab_tracks_v1',
  sessions: 'slotlab_sessions_v1',
  prefs: 'slotlab_prefs_v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('Opslaan in browser-opslag (LocalStorage) is mislukt. Controleer of opslag is toegestaan.');
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

export function loadLocalCars(): Car[] {
  const list = readJson<Car[]>(KEYS.cars, []);
  return Array.isArray(list)
    ? [...list].sort((a, b) => a.name.localeCompare(b.name, 'nl'))
    : [];
}

export function saveLocalCar(input: CarInput, existingId?: string): Car[] {
  const current = loadLocalCars();
  const id = existingId || generateId();
  const bodyG = round(Math.max(0, Number(input.bodyWeightGrams ?? 0)), 1);
  const chassisG = round(Math.max(0, Number(input.chassisWeightGrams ?? 0)), 1);
  const normalizedZones = input.ballastZones ? normalizeBallastZones(input.ballastZones) : undefined;
  const ballastSum = sumBallastZones(normalizedZones);
  const totalG = computeReadyWeightGrams(
    bodyG,
    chassisG,
    normalizedZones,
    Number(input.weightGrams || 0)
  );
  const derivedPlacement =
    ballastSum > 0
      ? deriveBallastPlacement(normalizedZones, input.ballastPlacement)
      : input.ballastPlacement;
  const rawFrontPct = input.weightBalanceFrontPct;
  const frontPct =
    rawFrontPct !== undefined && rawFrontPct !== null && Number.isFinite(Number(rawFrontPct))
      ? round(clamp(Number(rawFrontPct), 1, 99), 1)
      : undefined;

  const existing = existingId ? current.find((c) => c.id === existingId) : undefined;
  const saved: Car = {
    id,
    ownerId: LOCAL_OWNER_ID,
    name: input.name.trim().slice(0, 80),
    brand: input.brand.trim().slice(0, 50),
    raceClass: resolveRaceClass(input.raceClass),
    motorRpm: Number(input.motorRpm),
    podType: input.podType,
    pinionTeeth: Number(input.pinionTeeth),
    gearTeeth: Number(input.gearTeeth),
    rearTireDiameterMm: round(Number(input.rearTireDiameterMm), 2),
    rearTireWidthMm: round(Number(input.rearTireWidthMm), 2),
    rearTireCompound: input.rearTireCompound.trim().slice(0, 60),
    magnetDownforceG: round(Number(input.magnetDownforceG), 1),
    weightGrams: totalG,
    bodyWeightGrams: bodyG,
    chassisWeightGrams: chassisG,
    ballastPlacement: derivedPlacement,
    ...(normalizedZones ? { ballastZones: normalizedZones } : {}),
    ...(frontPct !== undefined ? { weightBalanceFrontPct: frontPct } : {}),
    chassisFloat: input.chassisFloat,
    podFloat: input.podFloat,
    frontWheelsContact: input.frontWheelsContact,
    benchRollerRpm: round(Number(input.benchRollerRpm), 0),
    benchRollerDiameterMm: round(Number(input.benchRollerDiameterMm || 25), 2),
    benchMotorRpm: round(Number(input.benchMotorRpm), 0),
    benchSpeedKmh: round(Number(input.benchSpeedKmh), 2),
    benchIndexPct: round(Number(input.benchIndexPct), 1),
    notes: input.notes.trim().slice(0, 500),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  };

  const next = existing
    ? current.map((c) => (c.id === id ? saved : c))
    : [...current, saved];
  const sorted = next.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  writeJson(KEYS.cars, sorted);
  return sorted;
}

export function deleteLocalCar(id: string): Car[] {
  const next = loadLocalCars().filter((c) => c.id !== id);
  writeJson(KEYS.cars, next);
  return next;
}

export function loadLocalTracks(): Track[] {
  const list = readJson<Track[]>(KEYS.tracks, []);
  return Array.isArray(list)
    ? [...list].sort((a, b) => a.name.localeCompare(b.name, 'nl'))
    : [];
}

export function saveLocalTrack(input: TrackInput, existingId?: string): Track[] {
  const current = loadLocalTracks();
  const id = existingId || generateId();
  const existing = existingId ? current.find((t) => t.id === existingId) : undefined;

  const saved: Track = {
    id,
    ownerId: LOCAL_OWNER_ID,
    name: input.name.trim().slice(0, 80),
    trackType: input.trackType,
    laneCount: Number(input.laneCount) as 2 | 4 | 6 | 8,
    lengthMeters: round(Number(input.lengthMeters || 0), 2),
    voltage: round(Number(input.voltage || 0), 1),
    gripLevel: input.gripLevel,
    notes: input.notes.trim().slice(0, 500),
    createdAt: existing?.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  };

  const next = existing
    ? current.map((t) => (t.id === id ? saved : t))
    : [...current, saved];
  const sorted = next.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  writeJson(KEYS.tracks, sorted);
  return sorted;
}

export function deleteLocalTrack(id: string): Track[] {
  const next = loadLocalTracks().filter((t) => t.id !== id);
  writeJson(KEYS.tracks, next);
  return next;
}

export function loadLocalTestSessions(): TestSession[] {
  const list = readJson<TestSession[]>(KEYS.sessions, []);
  return Array.isArray(list)
    ? [...list].sort((a, b) => b.testedAt.localeCompare(a.testedAt))
    : [];
}

function normalizeLanes(lanes: TestSession['lanes']): TestSession['lanes'] {
  return lanes
    .filter((l) => Number.isFinite(l.bestLapSec) && l.bestLapSec >= 0.5 && l.bestLapSec <= 300)
    .sort((a, b) => a.lane - b.lane)
    .slice(0, 8)
    .map((l) => ({
      lane: Number(l.lane),
      bestLapSec: round(Number(l.bestLapSec), 3),
      avgLapSec: round(Number(l.avgLapSec || 0), 3),
      deslots: Math.max(0, Math.min(500, Math.round(Number(l.deslots || 0)))),
      note: (l.note || '').trim().slice(0, 120),
    }));
}

export function createLocalTestSession(input: TestSessionInput): TestSession[] {
  const validLanes = normalizeLanes(input.lanes);
  if (validLanes.length === 0) {
    throw new Error('Vul minimaal één geldige rondetijd in (tussen 0,5 en 300 seconden).');
  }

  const bestLaneEntry = validLanes.reduce((best, cur) =>
    cur.bestLapSec < best.bestLapSec ? cur : best
  );
  const worstLap = Math.max(...validLanes.map((l) => l.bestLapSec));
  const avgLapSec =
    validLanes.reduce((sum, l) => sum + l.bestLapSec, 0) / validLanes.length;
  const totalDeslots = validLanes.reduce((sum, l) => sum + l.deslots, 0);

  const session: TestSession = {
    id: generateId(),
    ownerId: LOCAL_OWNER_ID,
    carId: input.car.id,
    carName: input.car.name.slice(0, 80),
    carBrand: input.car.brand.slice(0, 50),
    trackId: input.track.id,
    trackName: input.track.name.slice(0, 80),
    trackType: input.track.trackType,
    laneCount: input.track.laneCount,
    sessionLabel: input.sessionLabel.trim().slice(0, 80),
    testedAt: input.testedAt.trim().slice(0, 30),
    lanes: validLanes,
    bestLapSec: round(bestLaneEntry.bestLapSec, 3),
    avgLapSec: round(avgLapSec, 3),
    bestLane: bestLaneEntry.lane,
    laneSpreadSec: round(worstLap - bestLaneEntry.bestLapSec, 3),
    totalDeslots,
    setupSnapshot: {
      raceClass: resolveRaceClass(input.car.raceClass),
      podType: input.car.podType,
      pinionTeeth: input.car.pinionTeeth,
      gearTeeth: input.car.gearTeeth,
      rearTireDiameterMm: input.car.rearTireDiameterMm,
      rearTireWidthMm: input.car.rearTireWidthMm,
      magnetDownforceG: input.car.magnetDownforceG,
      ballastPlacement: input.car.ballastPlacement,
      ...(input.car.ballastZones ? { ballastZones: normalizeBallastZones(input.car.ballastZones) } : {}),
      ...(input.car.weightBalanceFrontPct !== undefined
        ? { weightBalanceFrontPct: input.car.weightBalanceFrontPct }
        : {}),
      chassisFloat: input.car.chassisFloat,
      podFloat: input.car.podFloat,
      frontWheelsContact: input.car.frontWheelsContact,
      motorRpm: input.car.motorRpm,
      benchMotorRpm: input.car.benchMotorRpm,
      benchIndexPct: input.car.benchIndexPct,
    },
    notes: input.notes.trim().slice(0, 500),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  const next = [session, ...loadLocalTestSessions()].sort((a, b) =>
    b.testedAt.localeCompare(a.testedAt)
  );
  writeJson(KEYS.sessions, next);
  return next;
}

export function updateLocalTestSession(
  existing: TestSession,
  updates: {
    sessionLabel: string;
    testedAt: string;
    lanes: TestSession['lanes'];
    notes: string;
  }
): TestSession[] {
  const validLanes = normalizeLanes(updates.lanes);
  if (validLanes.length === 0) {
    throw new Error('Vul minimaal één geldige rondetijd in (tussen 0,5 en 300 seconden).');
  }

  const bestLaneEntry = validLanes.reduce((best, cur) =>
    cur.bestLapSec < best.bestLapSec ? cur : best
  );
  const worstLap = Math.max(...validLanes.map((l) => l.bestLapSec));
  const avgLapSec =
    validLanes.reduce((sum, l) => sum + l.bestLapSec, 0) / validLanes.length;
  const totalDeslots = validLanes.reduce((sum, l) => sum + l.deslots, 0);

  const updated: TestSession = {
    ...existing,
    sessionLabel: updates.sessionLabel.trim().slice(0, 80),
    testedAt: updates.testedAt.trim().slice(0, 30),
    lanes: validLanes,
    bestLapSec: round(bestLaneEntry.bestLapSec, 3),
    avgLapSec: round(avgLapSec, 3),
    bestLane: bestLaneEntry.lane,
    laneSpreadSec: round(worstLap - bestLaneEntry.bestLapSec, 3),
    totalDeslots,
    notes: updates.notes.trim().slice(0, 500),
    updatedAt: nowIso(),
  };

  const next = loadLocalTestSessions()
    .map((s) => (s.id === existing.id ? updated : s))
    .sort((a, b) => b.testedAt.localeCompare(a.testedAt));
  writeJson(KEYS.sessions, next);
  return next;
}

export function deleteLocalTestSession(id: string): TestSession[] {
  const next = loadLocalTestSessions().filter((s) => s.id !== id);
  writeJson(KEYS.sessions, next);
  return next;
}

export function loadLocalPrefs(): UserPrefs {
  const stored = readJson<Partial<UserPrefs> | null>(KEYS.prefs, null);
  return {
    ownerId: LOCAL_OWNER_ID,
    defaultRollerDiameterMm:
      stored && Number(stored.defaultRollerDiameterMm) > 0
        ? round(Number(stored.defaultRollerDiameterMm), 2)
        : 25,
    demoSeeded: Boolean(stored?.demoSeeded),
    updatedAt: stored?.updatedAt ?? nowIso(),
  };
}

export function saveLocalPrefs(updates: {
  defaultRollerDiameterMm: number;
  demoSeeded: boolean;
}): UserPrefs {
  const next: UserPrefs = {
    ownerId: LOCAL_OWNER_ID,
    defaultRollerDiameterMm: round(updates.defaultRollerDiameterMm, 2),
    demoSeeded: updates.demoSeeded,
    updatedAt: nowIso(),
  };
  writeJson(KEYS.prefs, next);
  return next;
}

export function clearAllLocalData(): UserPrefs {
  try {
    window.localStorage.removeItem(KEYS.cars);
    window.localStorage.removeItem(KEYS.tracks);
    window.localStorage.removeItem(KEYS.sessions);
    window.localStorage.removeItem(KEYS.prefs);
  } catch {
    throw new Error('Kon de lokale browseropslag (LocalStorage) niet wissen.');
  }
  return {
    ownerId: LOCAL_OWNER_ID,
    defaultRollerDiameterMm: 25,
    demoSeeded: false,
    updatedAt: nowIso(),
  };
}

export interface SlotLabBackup {
  app: 'SlotLab';
  version: 1;
  exportedAt: string;
  cars: Car[];
  tracks: Track[];
  sessions: TestSession[];
  prefs: {
    defaultRollerDiameterMm: number;
    demoSeeded: boolean;
  };
}

function asFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function asString(value: unknown, maxLen: number, fallback = ''): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : fallback;
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function exportLocalBackup(): SlotLabBackup {
  const prefs = loadLocalPrefs();
  return {
    app: 'SlotLab',
    version: 1,
    exportedAt: nowIso(),
    cars: loadLocalCars(),
    tracks: loadLocalTracks(),
    sessions: loadLocalTestSessions(),
    prefs: {
      defaultRollerDiameterMm: prefs.defaultRollerDiameterMm,
      demoSeeded: prefs.demoSeeded,
    },
  };
}

export function downloadLocalBackup(): { filename: string; backup: SlotLabBackup } {
  const backup = exportLocalBackup();
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `slotlab-backup-${datePart}.json`;
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename, backup };
}

export function parseAndValidateBackup(rawText: string, isEn = false): SlotLabBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      isEn
        ? 'The selected file is not valid JSON.'
        : 'Het gekozen bestand is geen geldig JSON-bestand.'
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      isEn
        ? 'Invalid backup file format.'
        : 'Ongeldig formaat van het backup-bestand.'
    );
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.app !== undefined && obj.app !== 'SlotLab') {
    throw new Error(
      isEn
        ? 'This JSON file is not a SlotLab backup.'
        : 'Dit JSON-bestand is geen geldige SlotLab-backup.'
    );
  }

  if (!Array.isArray(obj.cars) || !Array.isArray(obj.tracks) || !Array.isArray(obj.sessions)) {
    throw new Error(
      isEn
        ? 'Backup is missing cars, tracks, or test sessions.'
        : 'De backup mist auto’s, banen of testsessies.'
    );
  }

  const stamp = nowIso();

  const cars: Car[] = obj.cars
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    .map((c) => {
      const id = asString(c.id, 120) || generateId();
      const bodyG = round(Math.max(0, asFiniteNumber(c.bodyWeightGrams, 0)), 1);
      const chassisG = round(Math.max(0, asFiniteNumber(c.chassisWeightGrams, 0)), 1);
      const rawZones =
        c.ballastZones && typeof c.ballastZones === 'object' && !Array.isArray(c.ballastZones)
          ? (c.ballastZones as Record<string, unknown>)
          : null;
      const ballastZones = rawZones
        ? normalizeBallastZones({
            frontGuideG: asFiniteNumber(rawZones.frontGuideG, 0),
            chassisWingsG: asFiniteNumber(rawZones.chassisWingsG, 0),
            chassisCenterG: asFiniteNumber(rawZones.chassisCenterG, 0),
            motorPodG: asFiniteNumber(rawZones.motorPodG, 0),
          })
        : undefined;
      const totalG = computeReadyWeightGrams(
        bodyG,
        chassisG,
        ballastZones,
        Math.max(0, asFiniteNumber(c.weightGrams, 0))
      );
      const frontPctRaw = c.weightBalanceFrontPct;
      const weightBalanceFrontPct =
        frontPctRaw !== undefined && frontPctRaw !== null && Number.isFinite(Number(frontPctRaw))
          ? round(clamp(Number(frontPctRaw), 1, 99), 1)
          : undefined;
      return {
        id,
        ownerId: LOCAL_OWNER_ID,
        name: asString(c.name, 80, isEn ? 'Unnamed car' : 'Naamloze auto'),
        brand: asString(c.brand, 50, 'Overig'),
        raceClass: asEnum(c.raceClass, RACE_CLASSES, 'GT3 / GT'),
        motorRpm: Math.max(0, asFiniteNumber(c.motorRpm, 0)),
        podType: asEnum(c.podType, POD_TYPES, 'Inline'),
        pinionTeeth: Math.max(1, asFiniteNumber(c.pinionTeeth, 11)),
        gearTeeth: Math.max(1, asFiniteNumber(c.gearTeeth, 32)),
        rearTireDiameterMm: round(Math.max(1, asFiniteNumber(c.rearTireDiameterMm, 20)), 2),
        rearTireWidthMm: round(Math.max(0, asFiniteNumber(c.rearTireWidthMm, 10)), 2),
        rearTireCompound: asString(c.rearTireCompound, 60),
        magnetDownforceG: round(Math.max(0, asFiniteNumber(c.magnetDownforceG, 0)), 1),
        weightGrams: totalG,
        bodyWeightGrams: bodyG,
        chassisWeightGrams: chassisG,
        ballastPlacement:
          ballastZones && sumBallastZones(ballastZones) > 0
            ? deriveBallastPlacement(ballastZones, asEnum(c.ballastPlacement, BALLAST_PLACEMENTS, 'Geen lood'))
            : asEnum(c.ballastPlacement, BALLAST_PLACEMENTS, 'Geen lood'),
        ...(ballastZones ? { ballastZones } : {}),
        ...(weightBalanceFrontPct !== undefined ? { weightBalanceFrontPct } : {}),
        chassisFloat: asEnum(c.chassisFloat, CHASSIS_FLOATS, 'Vast (0 slagen)'),
        podFloat: asEnum(c.podFloat, POD_FLOATS, 'Vast (0 slagen)'),
        frontWheelsContact: asEnum(c.frontWheelsContact, FRONT_WHEELS_CONTACTS, 'Raken licht (tripod)'),
        benchRollerRpm: round(Math.max(0, asFiniteNumber(c.benchRollerRpm, 0)), 0),
        benchRollerDiameterMm: round(Math.max(1, asFiniteNumber(c.benchRollerDiameterMm, 25)), 2),
        benchMotorRpm: round(Math.max(0, asFiniteNumber(c.benchMotorRpm, 0)), 0),
        benchSpeedKmh: round(Math.max(0, asFiniteNumber(c.benchSpeedKmh, 0)), 2),
        benchIndexPct: round(Math.max(0, asFiniteNumber(c.benchIndexPct, 0)), 1),
        notes: asString(c.notes, 500),
        createdAt: typeof c.createdAt === 'string' ? c.createdAt : stamp,
        updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : stamp,
      };
    });

  const tracks: Track[] = obj.tracks
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    .map((t) => {
      const rawLane = asFiniteNumber(t.laneCount, 4);
      const laneCount = (LANE_COUNTS as readonly number[]).includes(rawLane)
        ? (rawLane as 2 | 4 | 6 | 8)
        : 4;
      return {
        id: asString(t.id, 120) || generateId(),
        ownerId: LOCAL_OWNER_ID,
        name: asString(t.name, 80, isEn ? 'Unnamed track' : 'Naamloze baan'),
        trackType: asEnum(t.trackType, TRACK_TYPES, 'Overig'),
        laneCount,
        lengthMeters: round(Math.max(0, asFiniteNumber(t.lengthMeters, 0)), 2),
        voltage: round(Math.max(0, asFiniteNumber(t.voltage, 12)), 1),
        gripLevel: asEnum(t.gripLevel, GRIP_LEVELS, 'Gemiddeld'),
        notes: asString(t.notes, 500),
        createdAt: typeof t.createdAt === 'string' ? t.createdAt : stamp,
        updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : stamp,
      };
    });

  const sessions: TestSession[] = obj.sessions
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    .map((s): TestSession | null => {
      const rawLanes = Array.isArray(s.lanes)
        ? s.lanes
            .filter((l): l is Record<string, unknown> => Boolean(l) && typeof l === 'object' && !Array.isArray(l))
            .map((l) => ({
              lane: asFiniteNumber(l.lane, 1),
              bestLapSec: asFiniteNumber(l.bestLapSec, 0),
              avgLapSec: asFiniteNumber(l.avgLapSec, 0),
              deslots: asFiniteNumber(l.deslots, 0),
              note: asString(l.note, 120),
            }))
        : [];
      const validLanes = normalizeLanes(rawLanes);
      if (validLanes.length === 0) return null;

      const bestLaneEntry = validLanes.reduce((best, cur) =>
        cur.bestLapSec < best.bestLapSec ? cur : best
      );
      const worstLap = Math.max(...validLanes.map((l) => l.bestLapSec));
      const avgLapSec =
        validLanes.reduce((sum, l) => sum + l.bestLapSec, 0) / validLanes.length;
      const totalDeslots = validLanes.reduce((sum, l) => sum + l.deslots, 0);

      const rawLaneCount = asFiniteNumber(s.laneCount, 4);
      const laneCount = (LANE_COUNTS as readonly number[]).includes(rawLaneCount)
        ? (rawLaneCount as 2 | 4 | 6 | 8)
        : 4;

      const snap =
        s.setupSnapshot && typeof s.setupSnapshot === 'object' && !Array.isArray(s.setupSnapshot)
          ? (s.setupSnapshot as Record<string, unknown>)
          : {};

      return {
        id: asString(s.id, 120) || generateId(),
        ownerId: LOCAL_OWNER_ID,
        carId: asString(s.carId, 120),
        carName: asString(s.carName, 80, isEn ? 'Unnamed car' : 'Naamloze auto'),
        carBrand: asString(s.carBrand, 50),
        trackId: asString(s.trackId, 120),
        trackName: asString(s.trackName, 80, isEn ? 'Unnamed track' : 'Naamloze baan'),
        trackType: asEnum(s.trackType, TRACK_TYPES, 'Overig'),
        laneCount,
        sessionLabel: asString(s.sessionLabel, 80),
        testedAt: asString(s.testedAt, 30, stamp.slice(0, 10)),
        lanes: validLanes,
        bestLapSec: round(bestLaneEntry.bestLapSec, 3),
        avgLapSec: round(avgLapSec, 3),
        bestLane: bestLaneEntry.lane,
        laneSpreadSec: round(worstLap - bestLaneEntry.bestLapSec, 3),
        totalDeslots,
        setupSnapshot: {
          raceClass: asEnum(snap.raceClass, RACE_CLASSES, 'GT3 / GT'),
          podType: asEnum(snap.podType, POD_TYPES, 'Inline'),
          pinionTeeth: Math.max(1, asFiniteNumber(snap.pinionTeeth, 11)),
          gearTeeth: Math.max(1, asFiniteNumber(snap.gearTeeth, 32)),
          rearTireDiameterMm: round(Math.max(1, asFiniteNumber(snap.rearTireDiameterMm, 20)), 2),
          rearTireWidthMm: round(Math.max(0, asFiniteNumber(snap.rearTireWidthMm, 10)), 2),
          magnetDownforceG: round(Math.max(0, asFiniteNumber(snap.magnetDownforceG, 0)), 1),
          ballastPlacement: asEnum(snap.ballastPlacement, BALLAST_PLACEMENTS, 'Geen lood'),
          ...(snap.ballastZones && typeof snap.ballastZones === 'object' && !Array.isArray(snap.ballastZones)
            ? {
                ballastZones: normalizeBallastZones(snap.ballastZones as Record<string, unknown>),
              }
            : {}),
          ...(snap.weightBalanceFrontPct !== undefined &&
          snap.weightBalanceFrontPct !== null &&
          Number.isFinite(Number(snap.weightBalanceFrontPct))
            ? { weightBalanceFrontPct: round(clamp(Number(snap.weightBalanceFrontPct), 1, 99), 1) }
            : {}),
          chassisFloat: asEnum(snap.chassisFloat, CHASSIS_FLOATS, 'Vast (0 slagen)'),
          podFloat: asEnum(snap.podFloat, POD_FLOATS, 'Vast (0 slagen)'),
          frontWheelsContact: asEnum(snap.frontWheelsContact, FRONT_WHEELS_CONTACTS, 'Raken licht (tripod)'),
          motorRpm: Math.max(0, asFiniteNumber(snap.motorRpm, 0)),
          benchMotorRpm: Math.max(0, asFiniteNumber(snap.benchMotorRpm, 0)),
          benchIndexPct: round(Math.max(0, asFiniteNumber(snap.benchIndexPct, 0)), 1),
        },
        notes: asString(s.notes, 500),
        createdAt: typeof s.createdAt === 'string' ? s.createdAt : stamp,
        updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : stamp,
      } satisfies TestSession;
    })
    .filter((item): item is TestSession => item !== null);

  const rawPrefs =
    obj.prefs && typeof obj.prefs === 'object' && !Array.isArray(obj.prefs)
      ? (obj.prefs as Record<string, unknown>)
      : {};
  const roller = asFiniteNumber(rawPrefs.defaultRollerDiameterMm, 25);

  return {
    app: 'SlotLab',
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : stamp,
    cars: cars.sort((a, b) => a.name.localeCompare(b.name, 'nl')),
    tracks: tracks.sort((a, b) => a.name.localeCompare(b.name, 'nl')),
    sessions: sessions.sort((a, b) => b.testedAt.localeCompare(a.testedAt)),
    prefs: {
      defaultRollerDiameterMm: roller > 0 && roller <= 200 ? round(roller, 2) : 25,
      demoSeeded: Boolean(rawPrefs.demoSeeded),
    },
  };
}

export function restoreLocalBackup(backup: SlotLabBackup): {
  cars: Car[];
  tracks: Track[];
  sessions: TestSession[];
  prefs: UserPrefs;
} {
  const cars = [...backup.cars].sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  const tracks = [...backup.tracks].sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  const sessions = [...backup.sessions].sort((a, b) => b.testedAt.localeCompare(a.testedAt));

  writeJson(KEYS.cars, cars);
  writeJson(KEYS.tracks, tracks);
  writeJson(KEYS.sessions, sessions);
  const prefs = saveLocalPrefs({
    defaultRollerDiameterMm: backup.prefs.defaultRollerDiameterMm || 25,
    demoSeeded: backup.prefs.demoSeeded,
  });

  return { cars, tracks, sessions, prefs };
}

export function seedLocalSampleData(): {
  cars: Car[];
  tracks: Track[];
  sessions: TestSession[];
  prefs: UserPrefs;
} {
  const car1Id = 'demo_car_slotit_962';
  const car2Id = 'demo_car_nsr_corvette';
  const car3Id = 'demo_car_sideways_huracan';
  const track1Id = 'demo_track_catalunya';
  const track2Id = 'demo_track_zolder_hout';
  const stamp = nowIso();

  const c1Calc = calculateBenchMetrics({
    rearTireDiameterMm: 20.0,
    pinionTeeth: 11,
    gearTeeth: 36,
    factoryMotorRpm: 23000,
    benchRollerRpm: 5143,
    rollerDiameterMm: 25,
  });

  const c2Calc = calculateBenchMetrics({
    rearTireDiameterMm: 20.5,
    pinionTeeth: 11,
    gearTeeth: 31,
    factoryMotorRpm: 25000,
    benchRollerRpm: 6820,
    rollerDiameterMm: 25,
  });

  const c3Calc = calculateBenchMetrics({
    rearTireDiameterMm: 19.6,
    pinionTeeth: 11,
    gearTeeth: 28,
    factoryMotorRpm: 21500,
    benchRollerRpm: 5890,
    rollerDiameterMm: 25,
  });

  const demoCars: Car[] = [
    {
      id: car1Id,
      ownerId: LOCAL_OWNER_ID,
      name: 'Porsche 962C KH',
      brand: 'Slot.it',
      raceClass: 'Groep C / Classic',
      motorRpm: 23000,
      podType: 'Inline',
      pinionTeeth: 11,
      gearTeeth: 36,
      rearTireDiameterMm: 20.0,
      rearTireWidthMm: 10.0,
      rearTireCompound: 'Slot.it PT1159C1 (C1)',
      magnetDownforceG: 0,
      weightGrams: 76.5,
      bodyWeightGrams: 19.5,
      chassisWeightGrams: 57.0,
      ballastPlacement: 'Zijkanten (L+R)',
      chassisFloat: 'Volle float (1 slag)',
      podFloat: 'Medium float (½ slag)',
      frontWheelsContact: 'Raken licht (tripod)',
      benchRollerRpm: 5143,
      benchRollerDiameterMm: 25,
      benchMotorRpm: round(c1Calc.measuredMotorRpm, 0),
      benchSpeedKmh: round(c1Calc.measuredSpeedKmh, 2),
      benchIndexPct: round(c1Calc.indexPct, 1),
      notes: 'Referentieauto met C1 banden, stabiel op zowel Ninco als hout.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: car2Id,
      ownerId: LOCAL_OWNER_ID,
      name: 'Corvette C7R GT3',
      brand: 'NSR',
      raceClass: 'GT3 / GT',
      motorRpm: 25000,
      podType: 'Anglewinder',
      pinionTeeth: 11,
      gearTeeth: 31,
      rearTireDiameterMm: 20.5,
      rearTireWidthMm: 11.0,
      rearTireCompound: 'NSR Supergrip 20x11',
      magnetDownforceG: 90,
      weightGrams: 81.0,
      bodyWeightGrams: 21.5,
      chassisWeightGrams: 59.5,
      ballastPlacement: 'Voor-midden',
      chassisFloat: 'Medium float (½ slag)',
      podFloat: 'Volle float (1 slag)',
      frontWheelsContact: 'Zero-grip / O-ringen',
      benchRollerRpm: 6820,
      benchRollerDiameterMm: 25,
      benchMotorRpm: round(c2Calc.measuredMotorRpm, 0),
      benchSpeedKmh: round(c2Calc.measuredSpeedKmh, 2),
      benchIndexPct: round(c2Calc.indexPct, 1),
      notes: 'Veel trekkracht uit langzame bochten dankzij Anglewinder.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: car3Id,
      ownerId: LOCAL_OWNER_ID,
      name: 'Lamborghini Huracán GT3',
      brand: 'Sideways',
      raceClass: 'GT3 / GT',
      motorRpm: 21500,
      podType: 'Anglewinder',
      pinionTeeth: 11,
      gearTeeth: 28,
      rearTireDiameterMm: 19.6,
      rearTireWidthMm: 10.5,
      rearTireCompound: 'Sideways Pro Speed',
      magnetDownforceG: 0,
      weightGrams: 79.0,
      bodyWeightGrams: 20.0,
      chassisWeightGrams: 59.0,
      ballastPlacement: 'Midden / Chassis',
      chassisFloat: 'Volle float (1 slag)',
      podFloat: 'Alleen voorste schroeven',
      frontWheelsContact: 'Raken licht (tripod)',
      benchRollerRpm: 5890,
      benchRollerDiameterMm: 25,
      benchMotorRpm: round(c3Calc.measuredMotorRpm, 0),
      benchSpeedKmh: round(c3Calc.measuredSpeedKmh, 2),
      benchIndexPct: round(c3Calc.indexPct, 1),
      notes: 'Baby Raptor motor, erg vloeiend op houten baan.',
      createdAt: stamp,
      updatedAt: stamp,
    },
  ];

  const demoTracks: Track[] = [
    {
      id: track1Id,
      ownerId: LOCAL_OWNER_ID,
      name: 'Catalunya',
      trackType: 'Ninco',
      laneCount: 4,
      lengthMeters: 28.4,
      voltage: 12.0,
      gripLevel: 'Hoog / Rubberlaag',
      notes: 'Typisch Ninco circuit met lang recht stuk en technische haarspeldbochten.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: track2Id,
      ownerId: LOCAL_OWNER_ID,
      name: 'Clubbaan Zolder',
      trackType: 'Hout',
      laneCount: 4,
      lengthMeters: 31.2,
      voltage: 13.0,
      gripLevel: 'Gemiddeld',
      notes: 'Vlakke houten baan met koperen braid, uitsluitend no-mag rijden.',
      createdAt: stamp,
      updatedAt: stamp,
    },
  ];

  const demoSessions: TestSession[] = [
    {
      id: 'demo_test_1',
      ownerId: LOCAL_OWNER_ID,
      carId: car1Id,
      carName: 'Porsche 962C KH',
      carBrand: 'Slot.it',
      trackId: track1Id,
      trackName: 'Catalunya',
      trackType: 'Ninco',
      laneCount: 4,
      sessionLabel: 'Basistest C1 banden',
      testedAt: '2026-12-20',
      lanes: [
        { lane: 1, bestLapSec: 8.421, avgLapSec: 8.59, deslots: 1, note: 'Iets ruwer bij bocht 3' },
        { lane: 2, bestLapSec: 8.214, avgLapSec: 8.38, deslots: 0, note: 'Erg constant' },
        { lane: 3, bestLapSec: 8.289, avgLapSec: 8.44, deslots: 0, note: '' },
        { lane: 4, bestLapSec: 8.512, avgLapSec: 8.69, deslots: 1, note: 'Krappe binnenbocht' },
      ],
      bestLapSec: 8.214,
      avgLapSec: 8.359,
      bestLane: 2,
      laneSpreadSec: 0.298,
      totalDeslots: 2,
      setupSnapshot: {
        podType: 'Inline',
        pinionTeeth: 11,
        gearTeeth: 36,
        rearTireDiameterMm: 20.0,
        rearTireWidthMm: 10.0,
        magnetDownforceG: 0,
        ballastPlacement: 'Zijkanten (L+R)',
        chassisFloat: 'Volle float (1 slag)',
        podFloat: 'Medium float (½ slag)',
        frontWheelsContact: 'Raken licht (tripod)',
        motorRpm: 23000,
        benchMotorRpm: round(c1Calc.measuredMotorRpm, 0),
        benchIndexPct: round(c1Calc.indexPct, 1),
      },
      notes: 'Goede baseline voor Ninco no-mag.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'demo_test_2',
      ownerId: LOCAL_OWNER_ID,
      carId: car2Id,
      carName: 'Corvette C7R GT3',
      carBrand: 'NSR',
      trackId: track1Id,
      trackName: 'Catalunya',
      trackType: 'Ninco',
      laneCount: 4,
      sessionLabel: 'Anglewinder testavond',
      testedAt: '2026-12-22',
      lanes: [
        { lane: 1, bestLapSec: 7.982, avgLapSec: 8.15, deslots: 0, note: '' },
        { lane: 2, bestLapSec: 7.815, avgLapSec: 7.94, deslots: 0, note: 'Topgrip in chicane' },
        { lane: 3, bestLapSec: 7.891, avgLapSec: 8.05, deslots: 0, note: '' },
        { lane: 4, bestLapSec: 8.088, avgLapSec: 8.27, deslots: 1, note: 'Iets grip-roll' },
      ],
      bestLapSec: 7.815,
      avgLapSec: 7.944,
      bestLane: 2,
      laneSpreadSec: 0.273,
      totalDeslots: 1,
      setupSnapshot: {
        podType: 'Anglewinder',
        pinionTeeth: 11,
        gearTeeth: 31,
        rearTireDiameterMm: 20.5,
        rearTireWidthMm: 11.0,
        magnetDownforceG: 90,
        ballastPlacement: 'Voor-midden',
        chassisFloat: 'Medium float (½ slag)',
        podFloat: 'Volle float (1 slag)',
        frontWheelsContact: 'Zero-grip / O-ringen',
        motorRpm: 25000,
        benchMotorRpm: round(c2Calc.measuredMotorRpm, 0),
        benchIndexPct: round(c2Calc.indexPct, 1),
      },
      notes: 'Zeer snel dankzij lichte magneet en bredere achterbanden.',
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'demo_test_3',
      ownerId: LOCAL_OWNER_ID,
      carId: car3Id,
      carName: 'Lamborghini Huracán GT3',
      carBrand: 'Sideways',
      trackId: track1Id,
      trackName: 'Catalunya',
      trackType: 'Ninco',
      laneCount: 4,
      sessionLabel: 'No-mag vergelijking',
      testedAt: '2026-12-24',
      lanes: [
        { lane: 1, bestLapSec: 8.195, avgLapSec: 8.33, deslots: 0, note: '' },
        { lane: 2, bestLapSec: 8.042, avgLapSec: 8.18, deslots: 0, note: '' },
        { lane: 3, bestLapSec: 8.118, avgLapSec: 8.26, deslots: 0, note: '' },
        { lane: 4, bestLapSec: 8.274, avgLapSec: 8.42, deslots: 0, note: 'Geen enkele deslot' },
      ],
      bestLapSec: 8.042,
      avgLapSec: 8.157,
      bestLane: 2,
      laneSpreadSec: 0.232,
      totalDeslots: 0,
      setupSnapshot: {
        podType: 'Anglewinder',
        pinionTeeth: 11,
        gearTeeth: 28,
        rearTireDiameterMm: 19.6,
        rearTireWidthMm: 10.5,
        magnetDownforceG: 0,
        ballastPlacement: 'Midden / Chassis',
        chassisFloat: 'Volle float (1 slag)',
        podFloat: 'Alleen voorste schroeven',
        frontWheelsContact: 'Raken licht (tripod)',
        motorRpm: 21500,
        benchMotorRpm: round(c3Calc.measuredMotorRpm, 0),
        benchIndexPct: round(c3Calc.indexPct, 1),
      },
      notes: 'Super betrouwbaar door losse pod zonder schroeven achter.',
      createdAt: stamp,
      updatedAt: stamp,
    },
  ];

  const existingCars = loadLocalCars();
  const existingTracks = loadLocalTracks();
  const existingSessions = loadLocalTestSessions();

  const mergedCars = [
    ...existingCars,
    ...demoCars.filter((dc) => !existingCars.some((c) => c.id === dc.id)),
  ].sort((a, b) => a.name.localeCompare(b.name, 'nl'));

  const mergedTracks = [
    ...existingTracks,
    ...demoTracks.filter((dt) => !existingTracks.some((t) => t.id === dt.id)),
  ].sort((a, b) => a.name.localeCompare(b.name, 'nl'));

  const mergedSessions = [
    ...existingSessions,
    ...demoSessions.filter((ds) => !existingSessions.some((s) => s.id === ds.id)),
  ].sort((a, b) => b.testedAt.localeCompare(a.testedAt));

  writeJson(KEYS.cars, mergedCars);
  writeJson(KEYS.tracks, mergedTracks);
  writeJson(KEYS.sessions, mergedSessions);
  const prefs = saveLocalPrefs({
    defaultRollerDiameterMm: loadLocalPrefs().defaultRollerDiameterMm || 25,
    demoSeeded: true,
  });

  return {
    cars: mergedCars,
    tracks: mergedTracks,
    sessions: mergedSessions,
    prefs,
  };
}
