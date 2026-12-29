import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Car, CarInput, TestSession, TestSessionInput, Track, TrackInput, UserPrefs } from '../types';
import { calculateBenchMetrics, generateId, round } from '../utils/calculations';

const MAX_FETCH = 100;

export async function fetchUserCars(uid: string): Promise<Car[]> {
  const path = 'cars';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(MAX_FETCH));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Car, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCar(uid: string, input: CarInput, existingId?: string): Promise<string> {
  const id = existingId || generateId();
  const path = `cars/${id}`;
  const bodyG = round(Math.max(0, Number(input.bodyWeightGrams ?? 0)), 1);
  const chassisG = round(Math.max(0, Number(input.chassisWeightGrams ?? 0)), 1);
  const totalG = bodyG + chassisG > 0 ? round(bodyG + chassisG, 1) : round(Number(input.weightGrams || 0), 1);

  const safePayload = {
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
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'cars', id), safePayload);
    } else {
      await setDoc(doc(db, 'cars', id), {
        ownerId: uid,
        ...safePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCar(id: string): Promise<void> {
  const path = `cars/${id}`;
  try {
    await deleteDoc(doc(db, 'cars', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchUserTracks(uid: string): Promise<Track[]> {
  const path = 'tracks';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(MAX_FETCH));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Track, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveTrack(uid: string, input: TrackInput, existingId?: string): Promise<string> {
  const id = existingId || generateId();
  const path = `tracks/${id}`;
  const safePayload = {
    name: input.name.trim().slice(0, 80),
    trackType: input.trackType,
    laneCount: Number(input.laneCount) as 2 | 4 | 6 | 8,
    lengthMeters: round(Number(input.lengthMeters || 0), 2),
    voltage: round(Number(input.voltage || 0), 1),
    gripLevel: input.gripLevel,
    notes: input.notes.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'tracks', id), safePayload);
    } else {
      await setDoc(doc(db, 'tracks', id), {
        ownerId: uid,
        ...safePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeTrack(id: string): Promise<void> {
  const path = `tracks/${id}`;
  try {
    await deleteDoc(doc(db, 'tracks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchUserTestSessions(uid: string): Promise<TestSession[]> {
  const path = 'testSessions';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(MAX_FETCH));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TestSession, 'id'>) }))
      .sort((a, b) => b.testedAt.localeCompare(a.testedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createTestSession(uid: string, input: TestSessionInput): Promise<string> {
  const id = generateId();
  const path = `testSessions/${id}`;
  const validLanes = input.lanes
    .filter((l) => Number.isFinite(l.bestLapSec) && l.bestLapSec >= 0.5 && l.bestLapSec <= 300)
    .slice(0, 8)
    .map((l) => ({
      lane: Number(l.lane),
      bestLapSec: round(Number(l.bestLapSec), 3),
      avgLapSec: round(Number(l.avgLapSec || 0), 3),
      deslots: Math.max(0, Math.min(500, Math.round(Number(l.deslots || 0)))),
      note: (l.note || '').trim().slice(0, 120),
    }));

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

  const payload = {
    ownerId: uid,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'testSessions', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTestSession(
  existing: TestSession,
  updates: {
    sessionLabel: string;
    testedAt: string;
    lanes: TestSession['lanes'];
    notes: string;
  }
): Promise<void> {
  const path = `testSessions/${existing.id}`;
  const validLanes = updates.lanes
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

  const payload = {
    carName: existing.carName,
    carBrand: existing.carBrand,
    trackName: existing.trackName,
    trackType: existing.trackType,
    laneCount: existing.laneCount,
    sessionLabel: updates.sessionLabel.trim().slice(0, 80),
    testedAt: updates.testedAt.trim().slice(0, 30),
    lanes: validLanes,
    bestLapSec: round(bestLaneEntry.bestLapSec, 3),
    avgLapSec: round(avgLapSec, 3),
    bestLane: bestLaneEntry.lane,
    laneSpreadSec: round(worstLap - bestLaneEntry.bestLapSec, 3),
    totalDeslots,
    setupSnapshot: existing.setupSnapshot,
    notes: updates.notes.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'testSessions', existing.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeTestSession(id: string): Promise<void> {
  const path = `testSessions/${id}`;
  try {
    await deleteDoc(doc(db, 'testSessions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchUserPrefs(uid: string): Promise<UserPrefs | null> {
  const path = `users/${uid}/meta/prefs`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'meta', 'prefs'));
    return snap.exists() ? (snap.data() as UserPrefs) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserPrefs(
  uid: string,
  updates: { defaultRollerDiameterMm: number; demoSeeded: boolean },
  exists: boolean
): Promise<void> {
  const path = `users/${uid}/meta/prefs`;
  try {
    if (exists) {
      await updateDoc(doc(db, 'users', uid, 'meta', 'prefs'), {
        defaultRollerDiameterMm: round(updates.defaultRollerDiameterMm, 2),
        demoSeeded: updates.demoSeeded,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'meta', 'prefs'), {
        ownerId: uid,
        defaultRollerDiameterMm: round(updates.defaultRollerDiameterMm, 2),
        demoSeeded: updates.demoSeeded,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

/**
 * Explicit user-triggered demo seeding (total 9 docs <= 10 limit, guarded by prefs.demoSeeded).
 */
export async function seedSampleData(uid: string, prefsExist: boolean): Promise<void> {
  const path = 'batch/seed';
  try {
    const batch = writeBatch(db);
    const car1Id = `demo_car_slotit_962`;
    const car2Id = `demo_car_nsr_corvette`;
    const car3Id = `demo_car_sideways_huracan`;
    const track1Id = `demo_track_catalunya`;
    const track2Id = `demo_track_zolder_hout`;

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

    batch.set(doc(db, 'cars', car1Id), {
      ownerId: uid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'cars', car2Id), {
      ownerId: uid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'cars', car3Id), {
      ownerId: uid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'tracks', track1Id), {
      ownerId: uid,
      name: 'Catalunya',
      trackType: 'Ninco',
      laneCount: 4,
      lengthMeters: 28.4,
      voltage: 12.0,
      gripLevel: 'Hoog / Rubberlaag',
      notes: 'Typisch Ninco circuit met lang recht stuk en technische haarspeldbochten.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'tracks', track2Id), {
      ownerId: uid,
      name: 'Clubbaan Zolder',
      trackType: 'Hout',
      laneCount: 4,
      lengthMeters: 31.2,
      voltage: 13.0,
      gripLevel: 'Gemiddeld',
      notes: 'Vlakke houten baan met koperen braid, uitsluitend no-mag rijden.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const sessionsBatch = writeBatch(db);

    // 3 realistic sessions referencing already-committed cars and tracks
    sessionsBatch.set(doc(db, 'testSessions', 'demo_test_1'), {
      ownerId: uid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    sessionsBatch.set(doc(db, 'testSessions', 'demo_test_2'), {
      ownerId: uid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    sessionsBatch.set(doc(db, 'testSessions', 'demo_test_3'), {
      ownerId: uid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Mark demoSeeded flag (total docs written across both batches = 9)
    const prefsRef = doc(db, 'users', uid, 'meta', 'prefs');
    if (prefsExist) {
      sessionsBatch.update(prefsRef, {
        defaultRollerDiameterMm: 25,
        demoSeeded: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      sessionsBatch.set(prefsRef, {
        ownerId: uid,
        defaultRollerDiameterMm: 25,
        demoSeeded: true,
        updatedAt: serverTimestamp(),
      });
    }

    await sessionsBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
