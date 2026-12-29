import type { LaneCount, LaneResult, SetupSnapshot, TestSession, TrackType } from '../types';

export interface LaneRunEntry {
  session: TestSession;
  laneResult: LaneResult;
}

export interface LaneAggregate {
  lane: number;
  bestLapSec: number;
  avgLapSec: number;
  deslots: number;
  runCount: number;
  entries: LaneRunEntry[];
  fastestSession: TestSession;
  fastestNote: string;
}

export interface MeetingGroup {
  key: string;
  carId: string;
  carName: string;
  carBrand: string;
  trackId: string;
  trackName: string;
  trackType: TrackType;
  laneCount: LaneCount;
  testedAt: string;
  sessions: TestSession[];
  lanesByNum: Map<number, LaneAggregate>;
  filledLanes: LaneAggregate[];
  filledLaneCount: number;
  bestLapSec: number;
  bestLane: number;
  worstLapSec: number;
  worstLane: number;
  avgAcrossLanesSec: number;
  laneSpreadSec: number;
  totalDeslots: number;
  uniqueLabels: string[];
  uniqueNotes: string[];
  hasDifferentSetups: boolean;
  referenceSetup: SetupSnapshot;
}

function setupSignature(s: SetupSnapshot): string {
  return [
    s.podType,
    s.pinionTeeth,
    s.gearTeeth,
    s.rearTireDiameterMm,
    s.rearTireWidthMm,
    s.magnetDownforceG,
    s.ballastPlacement,
    s.chassisFloat,
    s.podFloat,
    s.frontWheelsContact,
    s.motorRpm,
  ].join('|');
}

export function meetingKeyOf(carId: string, trackId: string, testedAt: string): string {
  return `${carId}__${trackId}__${testedAt}`;
}

/**
 * Groepeert alle losse én volledige testsessies van dezelfde auto + baan + datum
 * tot één overzichtelijke meeting, zonder enige data te verwijderen of samen te voegen.
 */
export function groupSessionsIntoMeetings(sessions: TestSession[]): MeetingGroup[] {
  const map = new Map<string, TestSession[]>();

  for (const s of sessions) {
    const key = meetingKeyOf(s.carId, s.trackId, s.testedAt);
    const list = map.get(key) ?? [];
    list.push(s);
    map.set(key, list);
  }

  const meetings: MeetingGroup[] = [];

  for (const [key, groupSessions] of map.entries()) {
    // Sort sessions consistently so oldest-to-newest stays readable inside the meeting
    const sortedSessions = [...groupSessions].sort((a, b) => {
      const la = a.lanes[0]?.lane ?? 99;
      const lb = b.lanes[0]?.lane ?? 99;
      if (la !== lb) return la - lb;
      return (a.sessionLabel || '').localeCompare(b.sessionLabel || '', 'nl');
    });

    const first = sortedSessions[0];
    const maxLaneSeen = sortedSessions.reduce(
      (max, s) => Math.max(max, s.laneCount, ...s.lanes.map((l) => l.lane)),
      first.laneCount as number
    );
    const laneCount = ([2, 4, 6, 8].find((c) => c >= maxLaneSeen) ?? 8) as LaneCount;

    const lanesByNum = new Map<number, LaneAggregate>();
    let totalDeslots = 0;

    for (const session of sortedSessions) {
      for (const laneResult of session.lanes) {
        totalDeslots += laneResult.deslots || 0;
        const existing = lanesByNum.get(laneResult.lane);
        if (!existing) {
          lanesByNum.set(laneResult.lane, {
            lane: laneResult.lane,
            bestLapSec: laneResult.bestLapSec,
            avgLapSec: laneResult.avgLapSec > 0 ? laneResult.avgLapSec : 0,
            deslots: laneResult.deslots || 0,
            runCount: 1,
            entries: [{ session, laneResult }],
            fastestSession: session,
            fastestNote: laneResult.note || '',
          });
        } else {
          existing.entries.push({ session, laneResult });
          existing.runCount += 1;
          existing.deslots += laneResult.deslots || 0;
          if (laneResult.bestLapSec < existing.bestLapSec) {
            existing.bestLapSec = laneResult.bestLapSec;
            existing.fastestSession = session;
            existing.fastestNote = laneResult.note || existing.fastestNote;
          }
          // Compute average of reported avgLapSec values when present
          const avgVals = existing.entries
            .map((e) => e.laneResult.avgLapSec)
            .filter((v) => v > 0);
          existing.avgLapSec =
            avgVals.length > 0 ? avgVals.reduce((sum, v) => sum + v, 0) / avgVals.length : 0;
        }
      }
    }

    const filledLanes = Array.from(lanesByNum.values()).sort((a, b) => a.lane - b.lane);
    const bestEntry = filledLanes.reduce((best, cur) =>
      cur.bestLapSec < best.bestLapSec ? cur : best
    );
    const worstEntry = filledLanes.reduce((worst, cur) =>
      cur.bestLapSec > worst.bestLapSec ? cur : worst
    );
    const avgAcrossLanesSec =
      filledLanes.reduce((sum, l) => sum + l.bestLapSec, 0) / filledLanes.length;

    const signatures = new Set(sortedSessions.map((s) => setupSignature(s.setupSnapshot)));
    const uniqueLabels = Array.from(
      new Set(sortedSessions.map((s) => s.sessionLabel.trim()).filter(Boolean))
    );
    const uniqueNotes = Array.from(
      new Set(sortedSessions.map((s) => s.notes.trim()).filter(Boolean))
    );

    meetings.push({
      key,
      carId: first.carId,
      carName: first.carName,
      carBrand: first.carBrand,
      trackId: first.trackId,
      trackName: first.trackName,
      trackType: first.trackType,
      laneCount,
      testedAt: first.testedAt,
      sessions: sortedSessions,
      lanesByNum,
      filledLanes,
      filledLaneCount: filledLanes.length,
      bestLapSec: bestEntry.bestLapSec,
      bestLane: bestEntry.lane,
      worstLapSec: worstEntry.bestLapSec,
      worstLane: worstEntry.lane,
      avgAcrossLanesSec,
      laneSpreadSec: worstEntry.bestLapSec - bestEntry.bestLapSec,
      totalDeslots,
      uniqueLabels,
      uniqueNotes,
      hasDifferentSetups: signatures.size > 1,
      referenceSetup: bestEntry.fastestSession.setupSnapshot,
    });
  }

  return meetings.sort((a, b) => {
    const dateCmp = b.testedAt.localeCompare(a.testedAt);
    if (dateCmp !== 0) return dateCmp;
    return a.carName.localeCompare(b.carName, 'nl');
  });
}

export function laneGridClass(laneCount: LaneCount): string {
  switch (laneCount) {
    case 2:
      return 'grid-cols-1 sm:grid-cols-2';
    case 6:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    case 8:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
    case 4:
    default:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  }
}
