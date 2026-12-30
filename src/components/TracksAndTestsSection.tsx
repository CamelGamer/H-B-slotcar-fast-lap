import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Grid,
  Info,
  List,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  GRIP_LEVELS,
  LANE_COUNTS,
  RACE_CLASSES,
  TRACK_TYPES,
  resolveRaceClass,
  type Car,
  type GripLevel,
  type LaneCount,
  type LaneResult,
  type RaceClass,
  type TestSession,
  type TestSessionInput,
  type Track,
  type TrackInput,
  type TrackType,
} from '../types';
import { avgSpeedKmhFromLap, formatDelta, formatLapTime, formatNum } from '../utils/calculations';
import { useLanguage } from '../utils/i18n';
import {
  groupSessionsIntoMeetings,
  laneGridClass,
  meetingKeyOf,
  type MeetingGroup,
} from '../utils/meetingGroups';
import { generateCarTrackAdvice } from '../utils/setupAdvisor';
import { RaceClassBadge } from './RaceClassBadge';

interface TracksAndTestsSectionProps {
  cars: Car[];
  tracks: Track[];
  sessions: TestSession[];
  externalAction: 'none' | 'newTrack' | 'newTest';
  onClearExternalAction: () => void;
  onSaveTrack: (input: TrackInput, existingId?: string) => Promise<void>;
  onDeleteTrack: (id: string) => Promise<void>;
  onCreateTest: (input: TestSessionInput) => Promise<void>;
  onUpdateTest: (
    existing: TestSession,
    updates: {
      sessionLabel: string;
      testedAt: string;
      lanes: TestSession['lanes'];
      notes: string;
    }
  ) => Promise<void>;
  onDeleteTest: (id: string) => Promise<void>;
}

type EntryMode = 'single' | 'all';

function emptyTrack(): TrackInput {
  return {
    name: '',
    trackType: 'Ninco',
    laneCount: 4,
    lengthMeters: 0,
    voltage: 12.0,
    gripLevel: 'Gemiddeld',
    notes: '',
  };
}

function buildEmptyLanes(count: LaneCount): LaneResult[] {
  return Array.from({ length: count }, (_, idx) => ({
    lane: idx + 1,
    bestLapSec: 0,
    avgLapSec: 0,
    deslots: 0,
    note: '',
  }));
}

function formatSignedDelta(delta: number, isEn: boolean): string {
  if (Math.abs(delta) < 0.0005) return isEn ? '0.000 s' : '0,000 s';
  const sign = delta > 0 ? '+' : '−';
  return `${sign}${formatNum(Math.abs(delta), 3)} s`;
}

export function TracksAndTestsSection({
  cars,
  tracks,
  sessions,
  externalAction,
  onClearExternalAction,
  onSaveTrack,
  onDeleteTrack,
  onCreateTest,
  onUpdateTest,
  onDeleteTest,
}: TracksAndTestsSectionProps) {
  const { lang, isEn, tEnum } = useLanguage();
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [editingTrackId, setEditingTrackId] = useState<string | undefined>(undefined);
  const [trackForm, setTrackForm] = useState<TrackInput>(emptyTrack());
  const [trackError, setTrackError] = useState<string | null>(null);
  const [savingTrack, setSavingTrack] = useState(false);
  const [confirmDeleteTrackId, setConfirmDeleteTrackId] = useState<string | null>(null);

  const [testModalOpen, setTestModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<TestSession | null>(null);
  const [entryMode, setEntryMode] = useState<EntryMode>('all');
  const [activeSingleLane, setActiveSingleLane] = useState<number>(1);
  const [selectedCarId, setSelectedCarId] = useState<string>(cars[0]?.id ?? '');
  const [selectedTrackId, setSelectedTrackId] = useState<string>(tracks[0]?.id ?? '');
  const [testedAt, setTestedAt] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [sessionLabel, setSessionLabel] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [laneInputs, setLaneInputs] = useState<LaneResult[]>(buildEmptyLanes(4));
  const [testError, setTestError] = useState<string | null>(null);
  const [savingTest, setSavingTest] = useState(false);

  const [trackFilterId, setTrackFilterId] = useState<string>('alle');
  const [carFilterId, setCarFilterId] = useState<string>('alle');
  const [classFilter, setClassFilter] = useState<'alle' | RaceClass>('alle');
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);

  const [openMatrices, setOpenMatrices] = useState<Record<string, boolean>>({});
  const [openSessionsLists, setOpenSessionsLists] = useState<Record<string, boolean>>({});

  const speedUnit = isEn ? 'km/h' : 'km/u';
  const laneWord = isEn ? 'Lane' : 'Spoor';
  const lanesWord = isEn ? 'lanes' : 'sporen';

  useEffect(() => {
    if (externalAction === 'newTrack') {
      setEditingTrackId(undefined);
      setTrackForm(emptyTrack());
      setTrackError(null);
      setTrackModalOpen(true);
      onClearExternalAction();
    } else if (externalAction === 'newTest') {
      openNewTest();
      onClearExternalAction();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAction]);

  const getCarRaceClass = (carId: string, fallbackClass?: string): RaceClass => {
    const liveCar = cars.find((c) => c.id === carId);
    return resolveRaceClass(liveCar?.raceClass ?? fallbackClass);
  };

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (trackFilterId !== 'alle' && s.trackId !== trackFilterId) return false;
      if (carFilterId !== 'alle' && s.carId !== carFilterId) return false;
      if (classFilter !== 'alle') {
        const liveCar = cars.find((c) => c.id === s.carId);
        if (resolveRaceClass(liveCar?.raceClass ?? s.setupSnapshot.raceClass) !== classFilter) {
          return false;
        }
      }
      return true;
    });
  }, [sessions, cars, trackFilterId, carFilterId, classFilter]);

  const meetings = useMemo(
    () => groupSessionsIntoMeetings(filteredSessions),
    [filteredSessions]
  );

  const allMeetingsByKey = useMemo(() => {
    const map = new Map<string, MeetingGroup>();
    for (const m of groupSessionsIntoMeetings(sessions)) {
      map.set(m.key, m);
    }
    return map;
  }, [sessions]);

  const openNewTrack = () => {
    setEditingTrackId(undefined);
    setTrackForm(emptyTrack());
    setTrackError(null);
    setTrackModalOpen(true);
  };

  const openEditTrack = (track: Track) => {
    setEditingTrackId(track.id);
    setTrackForm({
      name: track.name,
      trackType: track.trackType,
      laneCount: track.laneCount,
      lengthMeters: track.lengthMeters,
      voltage: track.voltage,
      gripLevel: track.gripLevel,
      notes: track.notes,
    });
    setTrackError(null);
    setTrackModalOpen(true);
  };

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackForm.name.trim()) {
      setTrackError(isEn ? 'Enter a track name.' : 'Vul een baannaam in.');
      return;
    }
    setSavingTrack(true);
    setTrackError(null);
    try {
      await onSaveTrack(trackForm, editingTrackId);
      setTrackModalOpen(false);
    } catch (err) {
      setTrackError(
        err instanceof Error ? err.message : isEn ? 'Failed to save.' : 'Opslaan mislukt.'
      );
    } finally {
      setSavingTrack(false);
    }
  };

  const openNewTest = (opts?: {
    carId?: string;
    trackId?: string;
    date?: string;
    mode?: EntryMode;
    lane?: number;
  }) => {
    const carId = opts?.carId || cars[0]?.id || '';
    const tId = opts?.trackId || tracks[0]?.id || '';
    const track = tracks.find((t) => t.id === tId);
    const laneCount = track?.laneCount ?? 4;
    setEditingSession(null);
    setEntryMode(opts?.mode ?? 'all');
    setActiveSingleLane(opts?.lane && opts.lane <= laneCount ? opts.lane : 1);
    setSelectedCarId(carId);
    setSelectedTrackId(tId);
    setTestedAt(opts?.date || new Date().toISOString().slice(0, 10));
    setSessionLabel('');
    setSessionNotes('');
    setLaneInputs(buildEmptyLanes(laneCount));
    setTestError(null);
    setTestModalOpen(true);
  };

  const openEditTest = (session: TestSession) => {
    const merged = buildEmptyLanes(session.laneCount).map((empty) => {
      const existingLane = session.lanes.find((l) => l.lane === empty.lane);
      return existingLane ? { ...existingLane } : empty;
    });
    setEditingSession(session);
    const single = session.lanes.length === 1;
    setEntryMode(single ? 'single' : 'all');
    setActiveSingleLane(session.lanes[0]?.lane ?? 1);
    setSelectedCarId(session.carId);
    setSelectedTrackId(session.trackId);
    setTestedAt(session.testedAt);
    setSessionLabel(session.sessionLabel);
    setSessionNotes(session.notes);
    setLaneInputs(merged);
    setTestError(null);
    setTestModalOpen(true);
  };

  const handleTrackChangeInTest = (newTrackId: string) => {
    setSelectedTrackId(newTrackId);
    const track = tracks.find((t) => t.id === newTrackId);
    if (track) {
      setLaneInputs(buildEmptyLanes(track.laneCount));
      setActiveSingleLane((prev) => (prev <= track.laneCount ? prev : 1));
    }
  };

  const updateLaneField = (
    laneNum: number,
    field: keyof LaneResult,
    value: number | string
  ) => {
    setLaneInputs((prev) =>
      prev.map((l) => (l.lane === laneNum ? { ...l, [field]: value } : l))
    );
  };

  const activeModalMeeting = useMemo(() => {
    if (!selectedCarId || !selectedTrackId || !testedAt) return null;
    return allMeetingsByKey.get(meetingKeyOf(selectedCarId, selectedTrackId, testedAt)) ?? null;
  }, [allMeetingsByKey, selectedCarId, selectedTrackId, testedAt]);

  const effectiveModalLanes = useMemo(() => {
    if (entryMode === 'single') {
      return laneInputs.filter((l) => l.lane === activeSingleLane);
    }
    return laneInputs;
  }, [entryMode, laneInputs, activeSingleLane]);

  const liveModalStats = useMemo(() => {
    const validInput = effectiveModalLanes.filter(
      (l) => Number.isFinite(l.bestLapSec) && l.bestLapSec >= 0.5 && l.bestLapSec <= 300
    );

    const combinedByLane = new Map<number, number>();
    if (activeModalMeeting) {
      for (const agg of activeModalMeeting.filledLanes) {
        if (
          editingSession &&
          editingSession.id === agg.fastestSession.id &&
          agg.runCount === 1
        ) {
          continue;
        }
        combinedByLane.set(agg.lane, agg.bestLapSec);
      }
    }
    for (const l of validInput) {
      const prev = combinedByLane.get(l.lane);
      if (prev === undefined || l.bestLapSec < prev) {
        combinedByLane.set(l.lane, l.bestLapSec);
      }
    }

    const inputValidCount = validInput.length;
    if (combinedByLane.size === 0) {
      return { inputValidCount, totalMeetingLanes: 0, best: 0, bestLane: 0, spread: 0 };
    }
    let best = Infinity;
    let bestLane = 0;
    let worst = -Infinity;
    for (const [lane, time] of combinedByLane.entries()) {
      if (time < best) {
        best = time;
        bestLane = lane;
      }
      if (time > worst) worst = time;
    }
    return {
      inputValidCount,
      totalMeetingLanes: combinedByLane.size,
      best,
      bestLane,
      spread: worst - best,
    };
  }, [effectiveModalLanes, activeModalMeeting, editingSession]);

  const handleTestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (liveModalStats.inputValidCount === 0) {
      setTestError(
        entryMode === 'single'
          ? isEn
            ? `Enter a valid lap time for lane ${activeSingleLane} (e.g. 11.500).`
            : `Vul een geldige rondetijd in voor spoor ${activeSingleLane} (bijv. 11.500).`
          : isEn
            ? 'Enter at least one valid lap time (e.g. 11.500).'
            : 'Vul minimaal één geldige rondetijd in (bijv. 11.500).'
      );
      return;
    }

    setSavingTest(true);
    setTestError(null);
    try {
      if (editingSession) {
        await onUpdateTest(editingSession, {
          sessionLabel: sessionLabel || editingSession.sessionLabel,
          testedAt,
          lanes: effectiveModalLanes,
          notes: sessionNotes,
        });
      } else {
        const car = cars.find((c) => c.id === selectedCarId);
        const track = tracks.find((t) => t.id === selectedTrackId);
        if (!car || !track) {
          setTestError(
            isEn ? 'Select both a car and a track.' : 'Selecteer zowel een auto als een baan.'
          );
          setSavingTest(false);
          return;
        }
        const defaultLabel =
          entryMode === 'single'
            ? `${laneWord} ${activeSingleLane} · ${testedAt}`
            : `Test ${testedAt}`;
        await onCreateTest({
          car,
          track,
          sessionLabel: sessionLabel || defaultLabel,
          testedAt,
          lanes: effectiveModalLanes,
          notes: sessionNotes,
        });
      }
      setTestModalOpen(false);
      setEditingSession(null);
    } catch (err) {
      setTestError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to save test.'
            : 'Test opslaan mislukt.'
      );
    } finally {
      setSavingTest(false);
    }
  };

  const singleLaneObj = laneInputs.find((l) => l.lane === activeSingleLane) ?? laneInputs[0];

  const isMatrixOpen = (key: string, idx: number, filledLaneCount: number) => {
    if (filledLaneCount < 2) return false;
    if (openMatrices[key] !== undefined) return openMatrices[key];
    return idx === 0 && meetings.length <= 3;
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            {isEn ? 'Tracks & Lap Times' : 'Banen & Rondetijden'}
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            {isEn
              ? 'Log 1 lane per session or all lanes at once. Every run for the same car, track, and date appears side-by-side on one page without losing any data.'
              : 'Log 1 spoor per sessie of alle sporen ineens. Alle ritten van dezelfde auto, baan en datum verschijnen direct naast elkaar op één pagina zonder verlies van gegevens.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openNewTrack}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-[#111827] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'New track' : 'Nieuwe baan'}
          </button>
          <button
            type="button"
            onClick={() => openNewTest({ mode: 'single' })}
            disabled={cars.length === 0 || tracks.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'Log test' : 'Test loggen'}
          </button>
        </div>
      </div>

      {/* Tracks Grid */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#111827]">
          {isEn ? `Saved tracks (${tracks.length})` : `Opgeslagen banen (${tracks.length})`}
        </h2>
        {tracks.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 text-center">
            <p className="text-sm text-[#4B5563] mb-4">
              {isEn
                ? 'No tracks created yet. Add e.g. Catalunya (Ninco, 4 lanes).'
                : 'Nog geen banen aangemaakt. Voeg bijvoorbeeld Catalunya (Ninco, 4 sporen) toe.'}
            </p>
            <button
              type="button"
              onClick={openNewTrack}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {isEn ? 'Create first track' : 'Eerste baan aanmaken'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {tracks.map((track) => {
              const tSessions = sessions.filter((s) => s.trackId === track.id);
              const bestRecord =
                tSessions.length > 0
                  ? [...tSessions].sort((a, b) => a.bestLapSec - b.bestLapSec)[0]
                  : null;
              return (
                <div
                  key={track.id}
                  className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#6B7280]">
                          {tEnum(track.trackType)} · {track.laneCount} {lanesWord}
                          {track.voltage > 0 ? ` · ${formatNum(track.voltage, 1)} V` : ''}
                        </p>
                        <h3 className="text-base font-bold text-[#111827] mt-0.5">{track.name}</h3>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditTrack(track)}
                          aria-label={isEn ? `Edit ${track.name}` : `Bewerk ${track.name}`}
                          className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteTrackId === track.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteTrack(track.id);
                              setConfirmDeleteTrackId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-semibold bg-[#C81E24] text-white rounded cursor-pointer"
                          >
                            {isEn ? 'Delete' : 'Wis'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTrackId(track.id)}
                            aria-label={isEn ? `Delete ${track.name}` : `Verwijder ${track.name}`}
                            className="p-1.5 text-[#6B7280] hover:text-[#C81E24] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 text-xs text-[#4B5563] space-y-1">
                      <div>
                        Grip:{' '}
                        <span className="font-medium text-[#111827]">
                          {tEnum(track.gripLevel)}
                        </span>
                        {track.lengthMeters > 0 && (
                          <>
                            {' '}
                            · {isEn ? 'Length:' : 'Lengte:'}{' '}
                            <span className="font-mono tabular-nums">
                              {formatNum(track.lengthMeters, 1)} m
                            </span>
                          </>
                        )}
                      </div>
                      {track.notes && (
                        <p className="text-[#6B7280] line-clamp-2">{track.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E4E7EC] flex items-center justify-between gap-3">
                    <div className="text-xs">
                      {bestRecord ? (
                        <>
                          <span className="text-[#6B7280]">Record: </span>
                          <span className="font-mono tabular-nums font-semibold text-[#111827]">
                            {formatLapTime(bestRecord.bestLapSec)}
                          </span>
                          <span className="text-[#6B7280]"> ({bestRecord.carName})</span>
                        </>
                      ) : (
                        <span className="text-[#6B7280]">
                          {isEn ? 'No tests yet' : 'Nog geen tests'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openNewTest({ trackId: track.id, mode: 'all' })}
                      disabled={cars.length === 0}
                      className="text-xs font-semibold text-[#C81E24] hover:text-[#A6161C] whitespace-nowrap cursor-pointer disabled:opacity-40"
                    >
                      {isEn ? '+ Test on track' : '+ Test op baan'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Meetings & Full-Lane Overview */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#111827]">
              {isEn
                ? `Lane overview per meeting (${meetings.length})`
                : `Spooroverzicht per meeting (${meetings.length})`}
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {filteredSessions.length}{' '}
              {isEn
                ? filteredSessions.length === 1
                  ? 'saved session'
                  : 'saved sessions'
                : filteredSessions.length === 1
                  ? 'opgeslagen sessie'
                  : 'opgeslagen sessies'}{' '}
              —{' '}
              {isEn
                ? 'all individual lap times, notes, and setups remain fully preserved.'
                : 'alle individuele tijden, notities en setups blijven volledig bewaard.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={isEn ? 'Filter meetings by race class' : 'Filter meetings op raceklasse'}
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as 'alle' | RaceClass)}
              className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs text-[#111827]"
            >
              <option value="alle">{isEn ? 'All classes' : 'Alle klassen'}</option>
              {RACE_CLASSES.map((rc) => (
                <option key={rc} value={rc}>
                  {tEnum(rc)}
                </option>
              ))}
            </select>
            {cars.length > 0 && (
              <select
                aria-label={isEn ? 'Filter meetings by car' : 'Filter meetings op auto'}
                value={carFilterId}
                onChange={(e) => setCarFilterId(e.target.value)}
                className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs text-[#111827]"
              >
                <option value="alle">{isEn ? 'All cars' : "Alle auto's"}</option>
                {cars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.brand} {c.name}
                  </option>
                ))}
              </select>
            )}
            {tracks.length > 0 && (
              <select
                aria-label={isEn ? 'Filter meetings by track' : 'Filter meetings op baan'}
                value={trackFilterId}
                onChange={(e) => setTrackFilterId(e.target.value)}
                className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs text-[#111827]"
              >
                <option value="alle">{isEn ? 'All tracks' : 'Alle banen'}</option>
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({tEnum(t.trackType)})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {meetings.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 text-center text-sm text-[#4B5563]">
            {isEn ? (
              <>
                No test sessions found yet. Click <span className="font-medium">Log test</span> to
                record 1 lane per session or all lanes at once.
              </>
            ) : (
              <>
                Nog geen testsessies gevonden. Klik op{' '}
                <span className="font-medium">Test loggen</span> om 1 spoor per sessie of alle
                sporen tegelijk vast te leggen.
              </>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {meetings.map((meeting, idx) => {
              const track = tracks.find((t) => t.id === meeting.trackId);
              const isPartial = meeting.filledLaneCount < meeting.laneCount;
              const matrixOpen = isMatrixOpen(meeting.key, idx, meeting.filledLaneCount);
              const sessionsOpen = Boolean(openSessionsLists[meeting.key]);
              const laneNumbers = Array.from({ length: meeting.laneCount }, (_, i) => i + 1);
              const firstMissingLane = laneNumbers.find((n) => !meeting.lanesByNum.has(n));

              return (
                <article
                  key={meeting.key}
                  className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden"
                >
                  {/* Meeting Header & Key Metrics */}
                  <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h3 className="text-base font-bold text-[#111827]">
                          {meeting.carBrand} {meeting.carName}
                        </h3>
                        <RaceClassBadge
                          raceClass={getCarRaceClass(
                            meeting.carId,
                            meeting.sessions[0]?.setupSnapshot.raceClass
                          )}
                        />
                        <span className="text-[#9CA3AF]">·</span>
                        <span className="text-sm font-medium text-[#374151]">
                          {meeting.trackName}
                        </span>
                        <span className="text-[#9CA3AF]">·</span>
                        <span className="text-xs text-[#6B7280]">
                          {tEnum(meeting.trackType)} · {meeting.laneCount} {lanesWord}
                        </span>
                      </div>
                      <p className="text-xs text-[#6B7280] font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{meeting.testedAt}</span>
                        <span>·</span>
                        <span
                          className={
                            isPartial ? 'text-[#B45309] font-medium' : 'text-[#15803D] font-medium'
                          }
                        >
                          {meeting.filledLaneCount}/{meeting.laneCount}{' '}
                          {isEn ? 'lanes filled' : 'sporen ingevuld'}
                        </span>
                        <span>·</span>
                        <span>
                          {meeting.sessions.length}{' '}
                          {isEn
                            ? meeting.sessions.length === 1
                              ? 'session'
                              : 'sessions'
                            : meeting.sessions.length === 1
                              ? 'sessie'
                              : 'sessies'}
                        </span>
                        <span>·</span>
                        <span>
                          {meeting.referenceSetup.podType}{' '}
                          {meeting.referenceSetup.pinionTeeth}/{meeting.referenceSetup.gearTeeth} ·{' '}
                          {meeting.referenceSetup.magnetDownforceG} g
                        </span>
                        {meeting.hasDifferentSetups && (
                          <>
                            <span>·</span>
                            <span className="text-[#B45309] font-medium">
                              {isEn ? 'Mixed setups' : 'Wisselende setups'}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-5 shrink-0">
                      <div className="text-left sm:text-right">
                        <div className="text-[11px] text-[#6B7280]">
                          {isEn
                            ? `Fastest (lane ${meeting.bestLane})`
                            : `Snelste (spoor ${meeting.bestLane})`}
                        </div>
                        <div className="font-mono tabular-nums text-sm font-bold text-[#15803D]">
                          {formatLapTime(meeting.bestLapSec)}
                        </div>
                      </div>
                      {meeting.filledLaneCount >= 2 && (
                        <div className="text-left sm:text-right">
                          <div className="text-[11px] text-[#6B7280]">
                            {isEn
                              ? `Slowest (lane ${meeting.worstLane})`
                              : `Langzaamste (spoor ${meeting.worstLane})`}
                          </div>
                          <div className="font-mono tabular-nums text-sm font-semibold text-[#111827]">
                            {formatLapTime(meeting.worstLapSec)}
                          </div>
                        </div>
                      )}
                      <div className="text-left sm:text-right">
                        <div className="text-[11px] text-[#6B7280]">
                          {isEn ? 'Lane spread' : 'Spoorverschil'}
                        </div>
                        <div
                          className={`font-mono tabular-nums text-sm font-bold ${
                            meeting.filledLaneCount < 2
                              ? 'text-[#9CA3AF]'
                              : meeting.laneSpreadSec >= 0.5
                                ? 'text-[#C81E24]'
                                : 'text-[#111827]'
                          }`}
                        >
                          {meeting.filledLaneCount >= 2
                            ? formatDelta(meeting.laneSpreadSec)
                            : '—'}
                        </div>
                      </div>
                      {meeting.filledLaneCount >= 2 && (
                        <div className="text-left sm:text-right hidden sm:block">
                          <div className="text-[11px] text-[#6B7280]">
                            {isEn ? 'Lane avg.' : 'Gem. sporen'}
                          </div>
                          <div className="font-mono tabular-nums text-xs font-medium text-[#4B5563]">
                            {formatLapTime(meeting.avgAcrossLanesSec)}
                          </div>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openNewTest({
                            carId: meeting.carId,
                            trackId: meeting.trackId,
                            date: meeting.testedAt,
                            mode: 'single',
                            lane: firstMissingLane ?? 1,
                          })
                        }
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-xs font-semibold text-[#111827] whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {firstMissingLane
                          ? `${laneWord} ${firstMissingLane}`
                          : isEn
                            ? 'Add run'
                            : 'Rit toevoegen'}
                      </button>
                    </div>
                  </div>

                  {/* All Lanes Side-by-Side Overview Grid */}
                  <div className="p-5">
                    <div className={`grid ${laneGridClass(meeting.laneCount)} gap-3`}>
                      {laneNumbers.map((laneNum) => {
                        const agg = meeting.lanesByNum.get(laneNum);
                        if (!agg) {
                          return (
                            <div
                              key={laneNum}
                              className="rounded-lg border border-dashed border-[#D0D5DD] bg-[#F9FAFB] p-3.5 flex flex-col justify-between gap-3"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-mono font-semibold text-[#6B7280]">
                                  {laneWord} {laneNum}
                                </span>
                                <span className="text-[11px] text-[#9CA3AF]">
                                  {isEn ? 'Empty' : 'Nog leeg'}
                                </span>
                              </div>
                              <div className="font-mono tabular-nums text-lg font-semibold text-[#9CA3AF]">
                                —
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  openNewTest({
                                    carId: meeting.carId,
                                    trackId: meeting.trackId,
                                    date: meeting.testedAt,
                                    mode: 'single',
                                    lane: laneNum,
                                  })
                                }
                                className="inline-flex items-center justify-center gap-1 h-8 rounded-md border border-[#D0D5DD] bg-white hover:bg-[#F3F4F6] text-xs font-medium text-[#111827] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                {isEn ? `Fill lane ${laneNum}` : `Spoor ${laneNum} invullen`}
                              </button>
                            </div>
                          );
                        }

                        const delta = agg.bestLapSec - meeting.bestLapSec;
                        const isBest =
                          meeting.filledLaneCount >= 2 && laneNum === meeting.bestLane;
                        const isWorst =
                          meeting.filledLaneCount >= 2 &&
                          laneNum === meeting.worstLane &&
                          meeting.laneSpreadSec > 0;
                        const barPct =
                          meeting.filledLaneCount >= 2 && meeting.laneSpreadSec > 0
                            ? Math.max(
                                28,
                                Math.round((1 - delta / meeting.laneSpreadSec) * 72 + 28)
                              )
                            : 100;

                        return (
                          <div
                            key={laneNum}
                            className={`rounded-lg border p-3.5 flex flex-col justify-between gap-2.5 ${
                              isBest
                                ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                                : isWorst
                                  ? 'border-[#FECACA] bg-[#FEF2F2]/60'
                                  : 'border-[#E4E7EC] bg-white'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-mono font-bold text-[#111827]">
                                {laneWord} {laneNum}
                              </span>
                              <span
                                className={`text-[11px] font-mono tabular-nums font-semibold ${
                                  isBest
                                    ? 'text-[#15803D]'
                                    : isWorst
                                      ? 'text-[#C81E24]'
                                      : 'text-[#4B5563]'
                                }`}
                              >
                                {meeting.filledLaneCount < 2
                                  ? isEn
                                    ? '1 lane'
                                    : '1 spoor'
                                  : isBest
                                    ? isEn
                                      ? 'Fastest'
                                      : 'Snelste'
                                    : formatSignedDelta(delta, isEn)}
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <div className="font-mono tabular-nums text-xl font-bold text-[#111827]">
                                {formatLapTime(agg.bestLapSec)}
                              </div>
                              {meeting.filledLaneCount >= 2 && (
                                <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      isBest
                                        ? 'bg-[#15803D]'
                                        : isWorst
                                          ? 'bg-[#C81E24]'
                                          : 'bg-[#4B5563]'
                                    }`}
                                    style={{ width: `${barPct}%` }}
                                  />
                                </div>
                              )}
                            </div>

                            <div className="text-[11px] text-[#4B5563] space-y-0.5 font-mono tabular-nums">
                              <div className="flex flex-wrap items-center gap-x-2">
                                {agg.avgLapSec > 0 && (
                                  <span>
                                    {isEn ? 'Avg.' : 'Gem.'} {formatLapTime(agg.avgLapSec)}
                                  </span>
                                )}
                                {track && track.lengthMeters > 0 && (
                                  <span>
                                    {formatNum(
                                      avgSpeedKmhFromLap(track.lengthMeters, agg.bestLapSec),
                                      1
                                    )}{' '}
                                    {speedUnit}
                                  </span>
                                )}
                                <span>{agg.deslots} deslots</span>
                              </div>
                              {agg.runCount > 1 && (
                                <div className="text-[#6B7280] font-sans">
                                  {isEn
                                    ? `${agg.runCount} runs kept (fastest shown)`
                                    : `${agg.runCount} ritten bewaard (snelste getoond)`}
                                </div>
                              )}
                              {agg.fastestNote && (
                                <div className="text-[#374151] font-sans line-clamp-1">
                                  {agg.fastestNote}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Toggle Bar for Pairwise Matrix & Underlying Individual Sessions */}
                    <div className="mt-4 pt-3 border-t border-[#E4E7EC] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {meeting.filledLaneCount >= 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMatrices((prev) => ({
                                ...prev,
                                [meeting.key]: !matrixOpen,
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                              matrixOpen
                                ? 'border-[#111827] bg-[#111827] text-white'
                                : 'border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-[#111827]'
                            }`}
                          >
                            <Grid className="w-3.5 h-3.5" />
                            <span>
                              {isEn ? 'Pairwise differences' : 'Onderlinge verschillen'}
                            </span>
                            {matrixOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setOpenSessionsLists((prev) => ({
                              ...prev,
                              [meeting.key]: !sessionsOpen,
                            }))
                          }
                          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            sessionsOpen
                              ? 'border-[#111827] bg-[#111827] text-white'
                              : 'border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-[#111827]'
                          }`}
                        >
                          <List className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? `All sessions & setups (${meeting.sessions.length})`
                              : `Alle sessies & setups (${meeting.sessions.length})`}
                          </span>
                          {sessionsOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {meeting.uniqueNotes.length > 0 && (
                        <p className="text-[11px] text-[#6B7280] truncate max-w-md">
                          {isEn ? 'Note:' : 'Notitie:'} {meeting.uniqueNotes[0]}
                          {meeting.uniqueNotes.length > 1
                            ? ` (+${meeting.uniqueNotes.length - 1})`
                            : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Pairwise Lane Difference Matrix */}
                  {matrixOpen && meeting.filledLaneCount >= 2 && (
                    <div className="px-5 py-4 bg-[#F9FAFB] border-t border-[#E4E7EC] space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[#111827]">
                          {isEn
                            ? 'Difference between lanes (row vs. column)'
                            : 'Verschil tussen de sporen onderling (rij t.o.v. kolom)'}
                        </h4>
                        <span className="text-[11px] text-[#6B7280]">
                          {isEn
                            ? 'Green (−) = faster than column · Red (+) = slower than column'
                            : 'Groen (−) = sneller dan kolom · Rood (+) = langzamer dan kolom'}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
                          <thead>
                            <tr className="bg-[#F4F5F7] text-[#4B5563] border-b border-[#E4E7EC]">
                              <th className="py-2 px-3 text-left font-medium whitespace-nowrap">
                                {isEn ? 'Lane ↓ vs →' : 'Spoor ↓ vs →'}
                              </th>
                              {meeting.filledLanes.map((col) => (
                                <th
                                  key={col.lane}
                                  className="py-2 px-3 text-right font-mono font-semibold whitespace-nowrap"
                                >
                                  {laneWord} {col.lane}
                                  <div className="text-[10px] font-normal text-[#6B7280]">
                                    {formatLapTime(col.bestLapSec)}
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {meeting.filledLanes.map((row) => (
                              <tr
                                key={row.lane}
                                className="border-b border-[#E4E7EC] last:border-b-0"
                              >
                                <td className="py-2 px-3 font-mono font-semibold text-[#111827] whitespace-nowrap bg-[#F9FAFB]">
                                  {laneWord} {row.lane}
                                  <span className="ml-2 text-[11px] font-normal text-[#6B7280]">
                                    {formatLapTime(row.bestLapSec)}
                                  </span>
                                </td>
                                {meeting.filledLanes.map((col) => {
                                  if (row.lane === col.lane) {
                                    return (
                                      <td
                                        key={col.lane}
                                        className="py-2 px-3 text-right font-mono text-[#9CA3AF]"
                                      >
                                        —
                                      </td>
                                    );
                                  }
                                  const diff = row.bestLapSec - col.bestLapSec;
                                  const isFaster = diff < -0.0005;
                                  const isSlower = diff > 0.0005;
                                  return (
                                    <td
                                      key={col.lane}
                                      className={`py-2 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                                        isFaster
                                          ? 'text-[#15803D] bg-[#F0FDF4]/60'
                                          : isSlower
                                            ? 'text-[#C81E24] bg-[#FEF2F2]/40'
                                            : 'text-[#4B5563]'
                                      }`}
                                    >
                                      {formatSignedDelta(diff, isEn)}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Full Individual Sessions Drawer */}
                  {sessionsOpen && (
                    <div className="bg-[#F9FAFB] border-t border-[#E4E7EC] divide-y divide-[#E4E7EC]">
                      {meeting.sessions.map((s) => (
                        <div key={s.id} className="px-5 py-4 space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-x-2 text-xs">
                                <span className="font-semibold text-[#111827]">
                                  {s.sessionLabel ||
                                    `${isEn ? 'Session' : 'Sessie'} ${s.testedAt}`}
                                </span>
                                <span className="text-[#9CA3AF]">·</span>
                                <span className="font-mono text-[#4B5563]">
                                  {isEn ? 'Lanes:' : 'Sporen:'}{' '}
                                  {s.lanes.map((l) => l.lane).join(', ')}
                                </span>
                                <span className="text-[#9CA3AF]">·</span>
                                <span className="font-mono text-[#6B7280]">{s.testedAt}</span>
                              </div>
                              <p className="text-[11px] text-[#6B7280]">
                                {s.setupSnapshot.podType} {s.setupSnapshot.pinionTeeth}/
                                {s.setupSnapshot.gearTeeth} · {s.setupSnapshot.magnetDownforceG} g ·
                                Chassis: {tEnum(s.setupSnapshot.chassisFloat)} · Pod:{' '}
                                {tEnum(s.setupSnapshot.podFloat)} ·{' '}
                                {isEn ? 'Front:' : 'Voorwielen:'}{' '}
                                {tEnum(s.setupSnapshot.frontWheelsContact)} ·{' '}
                                {isEn ? 'Ballast:' : 'Lood:'}{' '}
                                {tEnum(s.setupSnapshot.ballastPlacement)} ·{' '}
                                {isEn ? 'Tire:' : 'Band:'}{' '}
                                {formatNum(s.setupSnapshot.rearTireDiameterMm, 1)}×
                                {formatNum(s.setupSnapshot.rearTireWidthMm, 1)} mm
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditTest(s)}
                                className="px-2.5 py-1 inline-flex items-center gap-1 text-xs font-medium text-[#374151] hover:text-[#111827] bg-white border border-[#D0D5DD] hover:bg-[#F3F4F6] rounded-md cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                {isEn ? 'Edit' : 'Bewerk'}
                              </button>
                              {confirmDeleteSessionId === s.id ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteTest(s.id);
                                    setConfirmDeleteSessionId(null);
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold bg-[#C81E24] text-white rounded-md cursor-pointer"
                                >
                                  {isEn ? 'Confirm' : 'Bevestig wis'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSessionId(s.id)}
                                  aria-label={isEn ? 'Delete session' : 'Verwijder sessie'}
                                  className="p-1.5 text-[#6B7280] hover:text-[#C81E24] hover:bg-[#FEF2F2] rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="text-[#6B7280] border-b border-[#E4E7EC]">
                                  <th className="py-1.5 text-left font-medium">{laneWord}</th>
                                  <th className="py-1.5 text-right font-medium">
                                    {isEn ? 'Best lap' : 'Beste tijd'}
                                  </th>
                                  <th className="py-1.5 text-right font-medium">
                                    {isEn ? 'Avg. lap' : 'Gem. tijd'}
                                  </th>
                                  <th className="py-1.5 text-right font-medium">Deslots</th>
                                  <th className="py-1.5 pl-4 text-left font-medium">
                                    {isEn ? 'Lane note' : 'Spoornotitie'}
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {s.lanes.map((lane) => (
                                  <tr
                                    key={lane.lane}
                                    className="border-b border-[#E4E7EC]/60 last:border-b-0"
                                  >
                                    <td className="py-1.5 font-mono font-semibold text-[#111827]">
                                      {laneWord} {lane.lane}
                                    </td>
                                    <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-[#111827]">
                                      {formatLapTime(lane.bestLapSec)}
                                    </td>
                                    <td className="py-1.5 text-right font-mono tabular-nums text-[#4B5563]">
                                      {lane.avgLapSec > 0 ? formatLapTime(lane.avgLapSec) : '—'}
                                    </td>
                                    <td className="py-1.5 text-right font-mono tabular-nums text-[#4B5563]">
                                      {lane.deslots}
                                    </td>
                                    <td className="py-1.5 pl-4 text-[#4B5563]">
                                      {lane.note || '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {s.notes && (
                            <p className="text-xs text-[#4B5563]">
                              <span className="font-medium text-[#111827]">
                                {isEn ? 'Session note:' : 'Sessienotitie:'}
                              </span>{' '}
                              {s.notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Track Add/Edit Modal */}
      {trackModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E4E7EC] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#111827]">
                {editingTrackId
                  ? isEn
                    ? 'Edit track'
                    : 'Baan bewerken'
                  : isEn
                    ? 'Create new track'
                    : 'Nieuwe baan aanmaken'}
              </h2>
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                aria-label={isEn ? 'Close' : 'Sluiten'}
                className="p-2 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleTrackSubmit} className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="track-name"
                  className="block text-xs font-medium text-[#4B5563] mb-1"
                >
                  {isEn ? 'Track name *' : 'Baannaam *'}
                </label>
                <input
                  id="track-name"
                  type="text"
                  required
                  maxLength={80}
                  placeholder={isEn ? 'E.g. Catalunya' : 'Bijv. Catalunya'}
                  value={trackForm.name}
                  onChange={(e) => setTrackForm({ ...trackForm, name: e.target.value })}
                  className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="track-type"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Track type' : 'Type baan'}
                  </label>
                  <select
                    id="track-type"
                    value={trackForm.trackType}
                    onChange={(e) =>
                      setTrackForm({ ...trackForm, trackType: e.target.value as TrackType })
                    }
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                  >
                    {TRACK_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {tEnum(t)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="track-lanes"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Number of lanes' : 'Aantal sporen'}
                  </label>
                  <select
                    id="track-lanes"
                    value={trackForm.laneCount}
                    onChange={(e) =>
                      setTrackForm({
                        ...trackForm,
                        laneCount: Number(e.target.value) as LaneCount,
                      })
                    }
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white font-mono"
                  >
                    {LANE_COUNTS.map((n) => (
                      <option key={n} value={n}>
                        {n} {lanesWord}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="track-len"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Length (meters, optional)' : 'Lengte (meter, optioneel)'}
                  </label>
                  <input
                    id="track-len"
                    type="number"
                    step="0.1"
                    min="0"
                    max="200"
                    value={trackForm.lengthMeters || ''}
                    onChange={(e) =>
                      setTrackForm({ ...trackForm, lengthMeters: Number(e.target.value) })
                    }
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="track-volt"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Voltage (V, optional)' : 'Voltage (V, optioneel)'}
                  </label>
                  <input
                    id="track-volt"
                    type="number"
                    step="0.5"
                    min="0"
                    max="30"
                    value={trackForm.voltage || ''}
                    onChange={(e) =>
                      setTrackForm({ ...trackForm, voltage: Number(e.target.value) })
                    }
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="track-grip"
                  className="block text-xs font-medium text-[#4B5563] mb-1"
                >
                  {isEn ? 'Grip level' : 'Gripniveau'}
                </label>
                <select
                  id="track-grip"
                  value={trackForm.gripLevel}
                  onChange={(e) =>
                    setTrackForm({ ...trackForm, gripLevel: e.target.value as GripLevel })
                  }
                  className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                >
                  {GRIP_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      {tEnum(g)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="track-notes"
                  className="block text-xs font-medium text-[#4B5563] mb-1"
                >
                  {isEn ? 'Characteristics / notes' : 'Karakteristiek / notities'}
                </label>
                <textarea
                  id="track-notes"
                  rows={2}
                  maxLength={500}
                  value={trackForm.notes}
                  onChange={(e) => setTrackForm({ ...trackForm, notes: e.target.value })}
                  placeholder={
                    isEn
                      ? 'E.g. long straight, tight hairpins, rubbered-in lanes 2 & 3...'
                      : 'Bijv. lang recht stuk, krappe hairpins, rubberlaag op spoor 2 & 3...'
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] px-3 py-2 text-sm"
                />
              </div>

              {trackError && <p className="text-xs font-medium text-[#C81E24]">{trackError}</p>}

              <div className="flex justify-end gap-3 pt-2 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setTrackModalOpen(false)}
                  className="h-10 px-4 rounded-lg border border-[#D0D5DD] bg-white text-sm font-medium text-[#111827] cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Annuleren'}
                </button>
                <button
                  type="submit"
                  disabled={savingTrack}
                  className="h-10 px-5 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingTrack
                    ? isEn
                      ? 'Saving...'
                      : 'Opslaan...'
                    : editingTrackId
                      ? isEn
                        ? 'Update'
                        : 'Bijwerken'
                      : isEn
                        ? 'Save track'
                        : 'Baan opslaan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Test Session Modal */}
      {testModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E4E7EC] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between z-10">
              <h2 className="text-lg font-bold text-[#111827]">
                {editingSession
                  ? isEn
                    ? `Edit session — ${editingSession.carName}`
                    : `Sessie bewerken — ${editingSession.carName}`
                  : isEn
                    ? 'Log lap times'
                    : 'Rondetijden loggen'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setTestModalOpen(false);
                  setEditingSession(null);
                }}
                aria-label={isEn ? 'Close' : 'Sluiten'}
                className="p-2 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleTestSubmit} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="test-car"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Car *' : 'Auto *'}
                  </label>
                  <select
                    id="test-car"
                    value={selectedCarId}
                    disabled={Boolean(editingSession)}
                    onChange={(e) => setSelectedCarId(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white disabled:bg-[#F9FAFB] disabled:text-[#6B7280]"
                  >
                    {cars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.brand} — {c.name} ({c.podType})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="test-track"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Track *' : 'Baan *'}
                  </label>
                  <select
                    id="test-track"
                    value={selectedTrackId}
                    disabled={Boolean(editingSession)}
                    onChange={(e) => handleTrackChangeInTest(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white disabled:bg-[#F9FAFB] disabled:text-[#6B7280]"
                  >
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({tEnum(t.trackType)} · {t.laneCount} {lanesWord})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Smart Ballast & Balance Check for selected car + track */}
              {(() => {
                const activeCar = cars.find((c) => c.id === selectedCarId);
                const activeTrack = tracks.find((t) => t.id === selectedTrackId);
                if (!activeCar || !activeTrack) return null;
                const checks = generateCarTrackAdvice(activeCar, activeTrack, sessions, lang).filter(
                  (item) =>
                    item.category === 'Weight Balance' ||
                    item.category === 'Gewichtsbalans' ||
                    item.category === 'Ballast & Balance' ||
                    item.category === 'Lood & Balans'
                );
                if (checks.length === 0) return null;
                return (
                  <div className="space-y-2">
                    {checks.map((chk, idx) => (
                      <div
                        key={`${chk.category}-${idx}`}
                        className={`rounded-lg border px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${
                          chk.severity === 'warning'
                            ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                            : chk.severity === 'ok'
                              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                        }`}
                      >
                        {chk.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-[#C81E24] shrink-0 mt-0.5" />
                        ) : chk.severity === 'ok' ? (
                          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <span className="font-semibold">{chk.title}</span>
                          <span className="block text-[11px] opacity-90 mt-0.5 leading-snug">
                            {chk.detail}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="test-label"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Session label (optional)' : 'Sessie-label (optioneel)'}
                  </label>
                  <input
                    id="test-label"
                    type="text"
                    maxLength={80}
                    placeholder={
                      isEn ? 'E.g. Trued tires, 18g magnet' : 'Bijv. Banden geschuurd, 18g magneet'
                    }
                    value={sessionLabel}
                    onChange={(e) => setSessionLabel(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="test-date"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Date (meeting)' : 'Datum (meeting)'}
                  </label>
                  <input
                    id="test-date"
                    type="date"
                    value={testedAt}
                    onChange={(e) => setTestedAt(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E4E7EC] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  {!editingSession || editingSession.lanes.length <= 1 ? (
                    <div className="inline-flex rounded-lg border border-[#D0D5DD] bg-[#F4F5F7] p-0.5 self-start">
                      <button
                        type="button"
                        onClick={() => setEntryMode('single')}
                        className={`h-8 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          entryMode === 'single'
                            ? 'bg-white text-[#111827] shadow-xs'
                            : 'text-[#4B5563] hover:text-[#111827]'
                        }`}
                      >
                        {isEn ? '1 lane at a time' : '1 spoor tegelijk'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEntryMode('all')}
                        className={`h-8 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          entryMode === 'all'
                            ? 'bg-white text-[#111827] shadow-xs'
                            : 'text-[#4B5563] hover:text-[#111827]'
                        }`}
                      >
                        {isEn
                          ? `All ${laneInputs.length} lanes at once`
                          : `Alle ${laneInputs.length} sporen ineens`}
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-[#111827]">
                      {isEn
                        ? `All ${laneInputs.length} lanes in this session`
                        : `Alle ${laneInputs.length} sporen in deze sessie`}
                    </p>
                  )}

                  <p className="text-[11px] font-mono tabular-nums text-[#4B5563]">
                    {liveModalStats.totalMeetingLanes >= 2
                      ? isEn
                        ? `Meeting: ${liveModalStats.totalMeetingLanes}/${laneInputs.length} · Best ${formatLapTime(liveModalStats.best)} (lane ${liveModalStats.bestLane}) · Spread ${formatDelta(liveModalStats.spread)}`
                        : `Meeting: ${liveModalStats.totalMeetingLanes}/${laneInputs.length} · Beste ${formatLapTime(liveModalStats.best)} (spoor ${liveModalStats.bestLane}) · Verschil ${formatDelta(liveModalStats.spread)}`
                      : liveModalStats.totalMeetingLanes === 1
                        ? isEn
                          ? 'Meeting: 1 lane logged'
                          : 'Meeting: 1 spoor bekend'
                        : isEn
                          ? 'Enter 1 lane or all lanes'
                          : 'Vul 1 spoor of alle sporen in'}
                  </p>
                </div>

                {entryMode === 'single' && singleLaneObj ? (
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-medium text-[#4B5563] mb-2">
                        {isEn ? 'Choose lane' : 'Kies spoor'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {laneInputs.map((l) => {
                          const existing = activeModalMeeting?.lanesByNum.get(l.lane);
                          const selected = activeSingleLane === l.lane;
                          return (
                            <button
                              key={l.lane}
                              type="button"
                              onClick={() => setActiveSingleLane(l.lane)}
                              className={`h-10 px-3.5 rounded-lg border text-xs font-mono tabular-nums transition-colors cursor-pointer flex items-center gap-2 ${
                                selected
                                  ? 'border-[#C81E24] bg-[#FEF2F2] text-[#C81E24] font-bold'
                                  : 'border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-[#111827]'
                              }`}
                            >
                              <span>
                                {laneWord} {l.lane}
                              </span>
                              {existing && (
                                <span
                                  className={`text-[10px] ${
                                    selected ? 'text-[#C81E24]/80' : 'text-[#15803D]'
                                  }`}
                                >
                                  {formatLapTime(existing.bestLapSec)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F9FAFB] border border-[#E4E7EC] rounded-xl p-4">
                      <div>
                        <label
                          htmlFor="single-best"
                          className="block text-xs font-medium text-[#4B5563] mb-1"
                        >
                          {isEn ? 'Best lap (s) *' : 'Beste tijd (s) *'}
                        </label>
                        <input
                          id="single-best"
                          type="number"
                          step="0.001"
                          min="0.5"
                          max="300"
                          placeholder="11.500"
                          value={singleLaneObj.bestLapSec || ''}
                          onChange={(e) =>
                            updateLaneField(
                              singleLaneObj.lane,
                              'bestLapSec',
                              Number(e.target.value)
                            )
                          }
                          className="w-full h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="single-avg"
                          className="block text-xs font-medium text-[#4B5563] mb-1"
                        >
                          {isEn ? 'Avg. lap (s)' : 'Gem. tijd (s)'}
                        </label>
                        <input
                          id="single-avg"
                          type="number"
                          step="0.001"
                          min="0"
                          max="300"
                          placeholder="11.720"
                          value={singleLaneObj.avgLapSec || ''}
                          onChange={(e) =>
                            updateLaneField(
                              singleLaneObj.lane,
                              'avgLapSec',
                              Number(e.target.value)
                            )
                          }
                          className="w-full h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="single-deslots"
                          className="block text-xs font-medium text-[#4B5563] mb-1"
                        >
                          Deslots
                        </label>
                        <input
                          id="single-deslots"
                          type="number"
                          min="0"
                          max="100"
                          placeholder="0"
                          value={singleLaneObj.deslots || ''}
                          onChange={(e) =>
                            updateLaneField(
                              singleLaneObj.lane,
                              'deslots',
                              Number(e.target.value)
                            )
                          }
                          className="w-full h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label
                          htmlFor="single-note"
                          className="block text-xs font-medium text-[#4B5563] mb-1"
                        >
                          {isEn
                            ? `Note for lane ${singleLaneObj.lane}`
                            : `Opmerking bij spoor ${singleLaneObj.lane}`}
                        </label>
                        <input
                          id="single-note"
                          type="text"
                          maxLength={120}
                          placeholder={
                            isEn
                              ? 'E.g. strong grip, slight drift in turn 3...'
                              : 'Bijv. veel grip, lichte drift in bocht 3...'
                          }
                          value={singleLaneObj.note}
                          onChange={(e) =>
                            updateLaneField(singleLaneObj.lane, 'note', e.target.value)
                          }
                          className="w-full h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="hidden sm:grid grid-cols-12 gap-2 px-2.5 pb-1.5 text-[11px] font-medium text-[#6B7280]">
                      <div className="col-span-2">{laneWord}</div>
                      <div className="col-span-3">{isEn ? 'Best lap (s)' : 'Beste tijd (s)'}</div>
                      <div className="col-span-2">{isEn ? 'Avg. lap (s)' : 'Gem. tijd (s)'}</div>
                      <div className="col-span-2">Deslots</div>
                      <div className="col-span-3">{isEn ? 'Note' : 'Opmerking'}</div>
                    </div>

                    <div className="space-y-2">
                      {laneInputs.map((lane) => (
                        <div
                          key={lane.lane}
                          className="grid grid-cols-12 gap-2 items-center bg-[#F9FAFB] border border-[#E4E7EC] rounded-lg p-2.5"
                        >
                          <div className="col-span-3 sm:col-span-2 text-xs font-mono font-semibold text-[#111827] pl-1">
                            {laneWord} {lane.lane}
                          </div>
                          <div className="col-span-4 sm:col-span-3">
                            <input
                              type="number"
                              step="0.001"
                              min="0.5"
                              max="300"
                              aria-label={
                                isEn
                                  ? `Best lap lane ${lane.lane}`
                                  : `Beste tijd spoor ${lane.lane}`
                              }
                              placeholder={isEn ? 'Best (s)' : 'Beste (s)'}
                              value={lane.bestLapSec || ''}
                              onChange={(e) =>
                                updateLaneField(
                                  lane.lane,
                                  'bestLapSec',
                                  Number(e.target.value)
                                )
                              }
                              className="w-full h-9 rounded border border-[#D0D5DD] bg-white px-2.5 text-xs font-mono tabular-nums"
                            />
                          </div>
                          <div className="col-span-3 sm:col-span-2">
                            <input
                              type="number"
                              step="0.001"
                              min="0"
                              max="300"
                              aria-label={
                                isEn
                                  ? `Average lap lane ${lane.lane}`
                                  : `Gemiddelde tijd spoor ${lane.lane}`
                              }
                              placeholder={isEn ? 'Avg. (s)' : 'Gem. (s)'}
                              value={lane.avgLapSec || ''}
                              onChange={(e) =>
                                updateLaneField(
                                  lane.lane,
                                  'avgLapSec',
                                  Number(e.target.value)
                                )
                              }
                              className="w-full h-9 rounded border border-[#D0D5DD] bg-white px-2 text-xs font-mono tabular-nums"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-2">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              aria-label={`Deslots ${laneWord} ${lane.lane}`}
                              placeholder={isEn ? 'Off' : 'Uit'}
                              value={lane.deslots || ''}
                              onChange={(e) =>
                                updateLaneField(lane.lane, 'deslots', Number(e.target.value))
                              }
                              className="w-full h-9 rounded border border-[#D0D5DD] bg-white px-2 text-xs font-mono tabular-nums"
                            />
                          </div>
                          <div className="col-span-12 sm:col-span-3">
                            <input
                              type="text"
                              maxLength={120}
                              aria-label={
                                isEn ? `Note lane ${lane.lane}` : `Notitie spoor ${lane.lane}`
                              }
                              placeholder={isEn ? 'Note...' : 'Opmerking...'}
                              value={lane.note}
                              onChange={(e) =>
                                updateLaneField(lane.lane, 'note', e.target.value)
                              }
                              className="w-full h-9 rounded border border-[#D0D5DD] bg-white px-2.5 text-xs"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-[#6B7280]">
                  {isEn
                    ? 'Each entry is saved separately with an automatic snapshot of the current car setup and appears automatically alongside the other lanes of this meeting.'
                    : 'Elke meting wordt los bewaard met een automatische snapshot van de huidige auto-afstelling en verschijnt automatisch samen met de andere sporen van deze meeting.'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="test-notes"
                  className="block text-xs font-medium text-[#4B5563] mb-1"
                >
                  {isEn ? 'General note (optional)' : 'Algemene notitie (optioneel)'}
                </label>
                <textarea
                  id="test-notes"
                  rows={2}
                  maxLength={500}
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder={
                    isEn
                      ? 'E.g. track temperature, tires trued after lap 20...'
                      : 'Bijv. baantemperatuur, banden geschuurd na ronde 20...'
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] px-3 py-2 text-sm"
                />
              </div>

              {testError && <p className="text-xs font-medium text-[#C81E24]">{testError}</p>}

              <div className="flex justify-end gap-3 pt-2 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setTestModalOpen(false)}
                  className="h-10 px-4 rounded-lg border border-[#D0D5DD] bg-white text-sm font-medium text-[#111827] cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Annuleren'}
                </button>
                <button
                  type="submit"
                  disabled={savingTest}
                  className="h-10 px-5 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingTest
                    ? isEn
                      ? 'Saving...'
                      : 'Opslaan...'
                    : editingSession
                      ? isEn
                        ? 'Save changes'
                        : 'Wijzigingen opslaan'
                      : entryMode === 'single'
                        ? isEn
                          ? `Save lane ${activeSingleLane}`
                          : `Spoor ${activeSingleLane} opslaan`
                        : isEn
                          ? 'Save test session'
                          : 'Testsessie opslaan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
