import type {
  Car,
  CarInput,
  TestSession,
  TestSessionInput,
  Track,
  TrackInput,
  UserPrefs,
} from '../types';
import { calculateBenchMetrics, generateId, round } from '../utils/calculations';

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
  const totalG =
    bodyG + chassisG > 0
      ? round(bodyG + chassisG, 1)
      : round(Number(input.weightGrams || 0), 1);

  const existing = existingId ? current.find((c) => c.id === existingId) : undefined;
  const saved: Car = {
    id,
    ownerId: LOCAL_OWNER_ID,
    name: input.name.trim().slice(0, 80),
    brand: input.brand.trim().slice(0, 50),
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
    ballastPlacement: input.ballastPlacement,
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
      podType: input.car.podType,
      pinionTeeth: input.car.pinionTeeth,
      gearTeeth: input.car.gearTeeth,
      rearTireDiameterMm: input.car.rearTireDiameterMm,
      rearTireWidthMm: input.car.rearTireWidthMm,
      magnetDownforceG: input.car.magnetDownforceG,
      ballastPlacement: input.car.ballastPlacement,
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
