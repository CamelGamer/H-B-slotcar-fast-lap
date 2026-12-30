import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  RACE_CLASSES,
  resolveRaceClass,
  type Car,
  type RaceClass,
  type TestSession,
  type Track,
} from '../types';
import {
  calculateBenchMetrics,
  formatDelta,
  formatLapTime,
  formatNum,
  formatWeightBalance,
  sumBallastZones,
} from '../utils/calculations';
import { useLanguage } from '../utils/i18n';
import {
  generateCarTrackAdvice,
  getTrackGuide,
  groupSessionsBy,
} from '../utils/setupAdvisor';
import { RaceClassBadge } from './RaceClassBadge';

interface CompareSectionProps {
  cars: Car[];
  tracks: Track[];
  sessions: TestSession[];
  onOpenGuide?: () => void;
}

export function CompareSection({ cars, tracks, sessions, onOpenGuide }: CompareSectionProps) {
  const { lang, isEn, tEnum } = useLanguage();
  const [selectedTrackId, setSelectedTrackId] = useState<string>(tracks[0]?.id ?? '');
  const [classFilter, setClassFilter] = useState<'Alle' | RaceClass>('Alle');
  const [laneFilter, setLaneFilter] = useState<'all' | number>('all');
  const [bestPerCarOnly, setBestPerCarOnly] = useState<boolean>(true);
  const [carAId, setCarAId] = useState<string>(cars[0]?.id ?? '');
  const [carBId, setCarBId] = useState<string>(cars[1]?.id ?? cars[0]?.id ?? '');
  const [adviceCarId, setAdviceCarId] = useState<string>(cars[0]?.id ?? '');

  useEffect(() => {
    if (!selectedTrackId && tracks[0]?.id) setSelectedTrackId(tracks[0].id);
  }, [tracks, selectedTrackId]);

  useEffect(() => {
    setLaneFilter('all');
  }, [selectedTrackId]);

  useEffect(() => {
    if (!carAId && cars[0]?.id) setCarAId(cars[0].id);
    if (!carBId && cars[1]?.id) setCarBId(cars[1].id);
    if (!adviceCarId && cars[0]?.id) setAdviceCarId(cars[0].id);
  }, [cars, carAId, carBId, adviceCarId]);

  const getSessionClass = (s: TestSession): RaceClass => {
    const liveCar = cars.find((c) => c.id === s.carId);
    return resolveRaceClass(liveCar?.raceClass ?? s.setupSnapshot.raceClass);
  };

  const activeTrack = tracks.find((t) => t.id === selectedTrackId) ?? tracks[0] ?? null;
  const trackSessions = useMemo(() => {
    if (!activeTrack) return [];
    return sessions.filter((s) => {
      if (s.trackId !== activeTrack.id) return false;
      if (classFilter !== 'Alle') {
        const liveCar = cars.find((c) => c.id === s.carId);
        if (resolveRaceClass(liveCar?.raceClass ?? s.setupSnapshot.raceClass) !== classFilter) {
          return false;
        }
      }
      return true;
    });
  }, [sessions, cars, activeTrack, classFilter]);

  const classCars = useMemo(
    () =>
      classFilter === 'Alle'
        ? cars
        : cars.filter((c) => resolveRaceClass(c.raceClass) === classFilter),
    [cars, classFilter]
  );

  // Keep best-session-per-track list for head-to-head comparison
  const leaderboard = useMemo(
    () => [...trackSessions].sort((a, b) => a.bestLapSec - b.bestLapSec),
    [trackSessions]
  );

  // Per-lane fastest car & lap time across all trackSessions (within active classFilter)
  const laneLeaders = useMemo(() => {
    if (!activeTrack) return [];
    const results: {
      lane: number;
      bestLapSec: number;
      carName: string;
      carBrand: string;
      raceClass: RaceClass;
      runCount: number;
    }[] = [];

    for (let laneNum = 1; laneNum <= activeTrack.laneCount; laneNum++) {
      let bestLap = Infinity;
      let bestCarName = '';
      let bestCarBrand = '';
      let bestRaceClass: RaceClass = 'GT3 / GT';
      let runCount = 0;

      for (const s of trackSessions) {
        for (const l of s.lanes) {
          if (l.lane !== laneNum || l.bestLapSec <= 0) continue;
          runCount += 1;
          if (l.bestLapSec < bestLap) {
            bestLap = l.bestLapSec;
            bestCarName = s.carName;
            bestCarBrand = s.carBrand;
            const liveCar = cars.find((c) => c.id === s.carId);
            bestRaceClass = resolveRaceClass(liveCar?.raceClass ?? s.setupSnapshot.raceClass);
          }
        }
      }

      results.push({
        lane: laneNum,
        bestLapSec: Number.isFinite(bestLap) ? bestLap : 0,
        carName: bestCarName,
        carBrand: bestCarBrand,
        raceClass: bestRaceClass,
        runCount,
      });
    }

    return results;
  }, [activeTrack, trackSessions, cars]);

  // Lane-level qualifying leaderboard entries
  const leaderboardEntries = useMemo(() => {
    const flat: {
      key: string;
      session: TestSession;
      lane: number;
      bestLapSec: number;
      deslots: number;
      raceClass: RaceClass;
    }[] = [];

    for (const s of trackSessions) {
      const liveCar = cars.find((c) => c.id === s.carId);
      const rc = resolveRaceClass(liveCar?.raceClass ?? s.setupSnapshot.raceClass);
      for (const l of s.lanes) {
        if (l.bestLapSec <= 0) continue;
        if (laneFilter !== 'all' && l.lane !== laneFilter) continue;
        flat.push({
          key: `${s.id}-lane-${l.lane}`,
          session: s,
          lane: l.lane,
          bestLapSec: l.bestLapSec,
          deslots: l.deslots,
          raceClass: rc,
        });
      }
    }

    flat.sort((a, b) => a.bestLapSec - b.bestLapSec);

    if (!bestPerCarOnly) return flat;

    const seenCars = new Set<string>();
    const deduped: typeof flat = [];
    for (const entry of flat) {
      const carKey = entry.session.carId || entry.session.carName;
      if (seenCars.has(carKey)) continue;
      seenCars.add(carKey);
      deduped.push(entry);
    }
    return deduped;
  }, [trackSessions, cars, laneFilter, bestPerCarOnly]);

  // Lane Balance Stats across all sessions on activeTrack
  const laneBalance = useMemo(() => {
    if (!activeTrack) return [];
    const buckets = new Map<number, { times: number[]; best: number; deslots: number }>();
    for (let i = 1; i <= activeTrack.laneCount; i++) {
      buckets.set(i, { times: [], best: Infinity, deslots: 0 });
    }
    for (const s of trackSessions) {
      for (const l of s.lanes) {
        const entry = buckets.get(l.lane);
        if (!entry) continue;
        entry.times.push(l.bestLapSec);
        entry.best = Math.min(entry.best, l.bestLapSec);
        entry.deslots += l.deslots;
      }
    }
    return Array.from(buckets.entries())
      .map(([lane, data]) => ({
        lane,
        count: data.times.length,
        avg:
          data.times.length > 0
            ? data.times.reduce((sum, x) => sum + x, 0) / data.times.length
            : 0,
        best: Number.isFinite(data.best) ? data.best : 0,
        deslots: data.deslots,
      }))
      .sort((a, b) => a.lane - b.lane);
  }, [activeTrack, trackSessions]);

  const fastestAvgLane = useMemo(() => {
    const withData = laneBalance.filter((l) => l.avg > 0);
    if (withData.length === 0) return 0;
    return Math.min(...withData.map((l) => l.avg));
  }, [laneBalance]);

  const slowestAvgLane = useMemo(() => {
    const withData = laneBalance.filter((l) => l.avg > 0);
    if (withData.length === 0) return 0;
    return Math.max(...withData.map((l) => l.avg));
  }, [laneBalance]);

  // Setup correlations
  const podStats = useMemo(() => groupSessionsBy(trackSessions, 'podType'), [trackSessions]);
  const floatStats = useMemo(() => groupSessionsBy(trackSessions, 'chassisFloat'), [trackSessions]);
  const ballastStats = useMemo(
    () => groupSessionsBy(trackSessions, 'ballastPlacement'),
    [trackSessions]
  );

  // Head-to-Head latest best session per selected car on active track
  const carA = cars.find((c) => c.id === carAId) ?? null;
  const carB = cars.find((c) => c.id === carBId) ?? null;
  const bestSessionA = useMemo(
    () => leaderboard.find((s) => s.carId === carAId) ?? null,
    [leaderboard, carAId]
  );
  const bestSessionB = useMemo(
    () => leaderboard.find((s) => s.carId === carBId) ?? null,
    [leaderboard, carBId]
  );

  // Track guide & advice
  const adviceCar = cars.find((c) => c.id === adviceCarId) ?? cars[0] ?? null;
  const trackGuide = activeTrack ? getTrackGuide(activeTrack.trackType, lang) : null;
  const carAdvice = useMemo(() => {
    if (!adviceCar || !activeTrack) return [];
    return generateCarTrackAdvice(adviceCar, activeTrack, sessions, lang);
  }, [adviceCar, activeTrack, sessions, lang]);

  const speedUnit = isEn ? 'km/h' : 'km/u';
  const revUnit = isEn ? 'rev/m' : 'omw/m';

  if (tracks.length === 0) {
    return (
      <div className="space-y-6">
        <div className="pb-6 border-b border-[#E4E7EC]">
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            {isEn ? 'Compare & Advice' : 'Vergelijken & Advies'}
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            {isEn
              ? 'Create a track and log a test session first to compare lanes, cars, and setups.'
              : 'Maak eerst een baan aan en log een testsessie om sporen, auto’s en afstellingen te vergelijken.'}
          </p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center text-sm text-[#4B5563]">
          {isEn
            ? 'No tracks available to analyze yet.'
            : 'Er zijn nog geen banen beschikbaar om te analyseren.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header + Track Picker */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            {isEn ? 'Compare & Setup Advice' : 'Vergelijken & Afsteladvies'}
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            {isEn
              ? 'Spot lane differences, compare setups head-to-head, and get tailored advice per track surface.'
              : 'Ontdek spoorverschillen, vergelijk setups onderling en krijg gericht advies per baantype.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label={isEn ? 'Filter comparison by race class' : 'Filter vergelijking op raceklasse'}
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'Alle' | RaceClass)}
            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs font-medium text-[#111827]"
          >
            <option value="Alle">{isEn ? 'All classes' : 'Alle klassen'}</option>
            {RACE_CLASSES.map((rc) => (
              <option key={rc} value={rc}>
                {tEnum(rc)}
              </option>
            ))}
          </select>
          <label
            htmlFor="compare-track"
            className="text-xs font-medium text-[#4B5563] whitespace-nowrap ml-1"
          >
            {isEn ? 'Analyze track:' : 'Analyseer baan:'}
          </label>
          <select
            id="compare-track"
            value={activeTrack?.id ?? ''}
            onChange={(e) => setSelectedTrackId(e.target.value)}
            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#111827]"
          >
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({tEnum(t.trackType)} · {t.laneCount} {isEn ? 'lanes' : 'sporen'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Fastest per Track Overview Cards */}
      {activeTrack && laneLeaders.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">
                {isEn
                  ? `Fastest per Track — ${activeTrack.name}`
                  : `Snelste per Spoor — ${activeTrack.name}`}
              </h2>
              <p className="text-xs text-[#6B7280]">
                {isEn
                  ? 'Click a Track card to filter the qualifying leaderboard below.'
                  : 'Klik op een spoor-kaartje om de ranglijst direct op dat spoor te filteren.'}
              </p>
            </div>
            {laneFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setLaneFilter('all')}
                className="text-xs font-medium text-[#C81E24] hover:text-[#A6161C] cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Show all tracks' : 'Toon alle sporen'}
              </button>
            )}
          </div>

          <div
            className={`grid gap-3 ${
              laneLeaders.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : laneLeaders.length === 6
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
                  : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {laneLeaders.map((item) => {
              const selected = laneFilter === item.lane;
              return (
                <button
                  key={item.lane}
                  type="button"
                  onClick={() => setLaneFilter(selected ? 'all' : item.lane)}
                  aria-pressed={selected}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#FEF2F2] border-[#C81E24] ring-1 ring-[#C81E24]/30'
                      : 'bg-white border-[#E4E7EC] hover:border-[#D0D5DD] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold font-mono ${
                        selected ? 'text-[#C81E24]' : 'text-[#111827]'
                      }`}
                    >
                      Track {item.lane}
                    </span>
                    {item.runCount > 0 && (
                      <span className="text-[10px] font-mono tabular-nums text-[#6B7280]">
                        {item.runCount} run{item.runCount === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  {item.bestLapSec > 0 ? (
                    <>
                      <div className="text-lg font-bold font-mono tabular-nums text-[#15803D] mt-1.5 leading-tight">
                        {formatLapTime(item.bestLapSec)}
                      </div>
                      <div className="text-xs font-medium text-[#374151] mt-1 truncate">
                        {item.carName}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-[#9CA3AF] mt-2 font-medium">
                      {isEn ? 'No time yet' : 'Nog geen tijd'}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Track Leaderboard + Lane Balance Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E7EC] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">
                  {isEn
                    ? `Leaderboard at ${activeTrack?.name}`
                    : `Ranglijst op ${activeTrack?.name}`}
                  {laneFilter !== 'all' && (
                    <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#C81E24] border border-[#FECACA] text-[11px] font-mono font-semibold">
                      Track {laneFilter}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {isEn
                    ? `${leaderboardEntries.length} ${bestPerCarOnly ? 'qualified car(s)' : 'lap run(s)'}${classFilter !== 'Alle' ? ` · ${tEnum(classFilter)}` : ''}.`
                    : `${leaderboardEntries.length} ${bestPerCarOnly ? "gekwalificeerde auto('s)" : 'testrun(s)'}${classFilter !== 'Alle' ? ` · ${tEnum(classFilter)}` : ''}.`}
                </p>
              </div>

              {/* Best per car vs All test runs toggle */}
              <div
                className="inline-flex p-0.5 bg-[#F3F4F6] rounded-lg self-start shrink-0"
                role="group"
                aria-label={isEn ? 'Qualifying display mode' : 'Weergave ranglijst'}
              >
                <button
                  type="button"
                  onClick={() => setBestPerCarOnly(true)}
                  aria-pressed={bestPerCarOnly}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    bestPerCarOnly
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {isEn ? 'Best time per car' : 'Alleen beste tijd per auto'}
                </button>
                <button
                  type="button"
                  onClick={() => setBestPerCarOnly(false)}
                  aria-pressed={!bestPerCarOnly}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    !bestPerCarOnly
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {isEn ? 'All test runs' : 'Alle testruns tonen'}
                </button>
              </div>
            </div>

            {/* Track (Lane) filter pills */}
            {activeTrack && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLaneFilter('all')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    laneFilter === 'all'
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-white text-[#4B5563] border-[#D0D5DD] hover:bg-[#F9FAFB]'
                  }`}
                >
                  {isEn ? 'All tracks' : 'Alle sporen'}
                </button>
                {Array.from({ length: activeTrack.laneCount }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setLaneFilter(n)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      laneFilter === n
                        ? 'bg-[#C81E24] text-white border-[#C81E24]'
                        : 'bg-white text-[#4B5563] border-[#D0D5DD] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    Track {n}
                  </button>
                ))}
              </div>
            )}
          </div>

          {leaderboardEntries.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4B5563]">
              {laneFilter !== 'all'
                ? isEn
                  ? `No lap times logged on Track ${laneFilter}${classFilter !== 'Alle' ? ` for ${tEnum(classFilter)}` : ''} yet.`
                  : `Nog geen rondetijden op Track ${laneFilter}${classFilter !== 'Alle' ? ` in ${tEnum(classFilter)}` : ''}.`
                : isEn
                  ? `No test sessions at ${activeTrack?.name} yet.`
                  : `Nog geen testsessies op ${activeTrack?.name}.`}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-[#6B7280]">
                    <th className="py-2.5 px-4 text-left font-medium">#</th>
                    <th className="py-2.5 px-3 text-left font-medium">
                      {isEn ? 'Car' : 'Auto'}
                    </th>
                    <th className="py-2.5 px-3 text-left font-medium">
                      {isEn ? 'Track' : 'Spoor'}
                    </th>
                    <th className="py-2.5 px-3 text-left font-medium">Setup</th>
                    <th className="py-2.5 px-3 text-right font-medium">Index</th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      {isEn ? 'Best' : 'Beste'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      {isEn ? 'Gap' : 'Verschil'}
                    </th>
                    <th className="py-2.5 px-4 text-right font-medium">
                      {isEn ? 'Off' : 'Uit'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboardEntries.map((entry, idx) => {
                    const s = entry.session;
                    const gap = entry.bestLapSec - leaderboardEntries[0].bestLapSec;
                    return (
                      <tr
                        key={entry.key}
                        className="border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB]"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#4B5563]">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#111827]">{s.carName}</span>
                            <RaceClassBadge raceClass={entry.raceClass} />
                          </div>
                          <div className="text-[11px] text-[#6B7280]">{s.carBrand}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F3F4F6] border border-[#D1D5DB] text-[#111827] font-mono text-[10px] font-semibold">
                            Track {entry.lane}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#4B5563]">
                          <div>
                            {s.setupSnapshot.podType} · {s.setupSnapshot.pinionTeeth}/
                            {s.setupSnapshot.gearTeeth}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            {s.setupSnapshot.magnetDownforceG} g ·{' '}
                            {tEnum(s.setupSnapshot.chassisFloat)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4B5563]">
                          {s.setupSnapshot.benchIndexPct > 0
                            ? `${formatNum(s.setupSnapshot.benchIndexPct, 1)}%`
                            : '—'}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-bold ${
                            idx === 0 ? 'text-[#15803D]' : 'text-[#111827]'
                          }`}
                        >
                          {formatLapTime(entry.bestLapSec)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#6B7280]">
                          {idx === 0 ? (isEn ? 'Leader' : 'Leider') : formatDelta(gap)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4B5563]">
                          {entry.deslots}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Lane Balance Visualization */}
        <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111827]">
              {isEn
                ? `Lane balance (${activeTrack?.laneCount} lanes)`
                : `Spoor-balans (${activeTrack?.laneCount} sporen)`}
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {isEn
                ? 'Average best lap per lane across all tests on this track.'
                : 'Gemiddelde beste rondetijd per spoor op basis van alle tests op deze baan.'}
            </p>
          </div>

          {fastestAvgLane === 0 ? (
            <p className="text-xs text-[#6B7280] py-6 text-center">
              {isEn ? 'Log a test to see lane balance.' : 'Log een test om de spoorbalans te zien.'}
            </p>
          ) : (
            <div className="space-y-3.5 pt-2">
              {laneBalance.map((l) => {
                const span = Math.max(0.05, slowestAvgLane - fastestAvgLane);
                const ratio = l.avg > 0 ? 55 + ((l.avg - fastestAvgLane) / span) * 45 : 0;
                const isFastest = l.avg > 0 && Math.abs(l.avg - fastestAvgLane) < 0.001;
                return (
                  <div key={l.lane} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#111827]">
                        {isEn ? `Lane ${l.lane}` : `Spoor ${l.lane}`}
                        <span className="font-sans font-normal text-[#6B7280] ml-2">
                          ({l.count} {l.count === 1 ? 'run' : 'runs'} · {l.deslots}{' '}
                          {isEn ? 'off' : 'uit'})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#111827]">
                        {l.avg > 0 ? formatLapTime(l.avg) : '—'}
                        {l.avg > 0 && !isFastest && (
                          <span className="text-[#6B7280] font-normal ml-1.5">
                            ({formatDelta(l.avg - fastestAvgLane)})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#F3F4F6] rounded-full overflow-hidden">
                      {l.avg > 0 && (
                        <div
                          className={`h-full rounded-full ${
                            isFastest ? 'bg-[#15803D]' : 'bg-[#374151]'
                          }`}
                          style={{ width: `${Math.min(100, ratio)}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              <p className="text-xs text-[#4B5563] pt-2 border-t border-[#E4E7EC]">
                {isEn
                  ? 'Gap between fastest and slowest lane:'
                  : 'Verschil tussen snelste en traagste spoor:'}{' '}
                <span className="font-mono tabular-nums font-semibold text-[#111827]">
                  {formatDelta(slowestAvgLane - fastestAvgLane)}
                </span>
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Head-to-Head Car Comparison */}
      {cars.length >= 2 && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E7EC]">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">
                {isEn ? 'Head-to-head car comparison' : 'Auto’s naast elkaar vergelijken'}
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                {isEn
                  ? `Compare setup and lap times per lane at ${activeTrack?.name}.`
                  : `Vergelijk afstelling en rondetijden per spoor op ${activeTrack?.name}.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={isEn ? 'Select car A' : 'Selecteer auto A'}
                value={carAId}
                onChange={(e) => setCarAId(e.target.value)}
                className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs text-[#111827]"
              >
                {(classCars.length >= 1 ? classCars : cars).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.brand} {c.name} ({tEnum(resolveRaceClass(c.raceClass))})
                  </option>
                ))}
              </select>
              <span className="text-xs font-medium text-[#6B7280]">vs</span>
              <select
                aria-label={isEn ? 'Select car B' : 'Selecteer auto B'}
                value={carBId}
                onChange={(e) => setCarBId(e.target.value)}
                className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs text-[#111827]"
              >
                {(classCars.length >= 1 ? classCars : cars).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.brand} {c.name} ({tEnum(resolveRaceClass(c.raceClass))})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {carA &&
            carB &&
            (() => {
              const mA = calculateBenchMetrics({
                rearTireDiameterMm: carA.rearTireDiameterMm,
                pinionTeeth: carA.pinionTeeth,
                gearTeeth: carA.gearTeeth,
                factoryMotorRpm: carA.motorRpm,
                benchRollerRpm: carA.benchRollerRpm,
                rollerDiameterMm: carA.benchRollerDiameterMm || 25,
                carWeightGrams: carA.weightGrams > 0 ? carA.weightGrams : 80,
              });
              const mB = calculateBenchMetrics({
                rearTireDiameterMm: carB.rearTireDiameterMm,
                pinionTeeth: carB.pinionTeeth,
                gearTeeth: carB.gearTeeth,
                factoryMotorRpm: carB.motorRpm,
                benchRollerRpm: carB.benchRollerRpm,
                rollerDiameterMm: carB.benchRollerDiameterMm || 25,
                carWeightGrams: carB.weightGrams > 0 ? carB.weightGrams : 80,
              });
              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-[#6B7280]">
                        <th className="py-2.5 px-4 text-left font-medium">
                          {isEn ? 'Spec' : 'Eigenschap'}
                        </th>
                        <th className="py-2.5 px-4 text-right font-semibold text-[#111827]">
                          {carA.name}
                        </th>
                        <th className="py-2.5 px-4 text-right font-semibold text-[#111827]">
                          {carB.name}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        [isEn ? 'Manufacturer' : 'Fabrikant', carA.brand, carB.brand],
                        [
                          isEn ? 'Race class' : 'Raceklasse',
                          tEnum(resolveRaceClass(carA.raceClass)),
                          tEnum(resolveRaceClass(carB.raceClass)),
                        ],
                        [isEn ? 'Motor pod' : 'Motorpod', carA.podType, carB.podType],
                        [
                          isEn ? 'Gearing (ratio)' : 'Tandwielen (ratio)',
                          `${carA.pinionTeeth}/${carA.gearTeeth} (${formatNum(carA.gearTeeth / carA.pinionTeeth, 2)})`,
                          `${carB.pinionTeeth}/${carB.gearTeeth} (${formatNum(carB.gearTeeth / carB.pinionTeeth, 2)})`,
                        ],
                        [
                          isEn ? `Speed (m/s · ${speedUnit})` : `Snelheid (m/s · ${speedUnit})`,
                          `${formatNum(mA.effectiveSpeedMs, 2)} m/s (${formatNum(mA.effectiveSpeedMs * 3.6, 1)} ${speedUnit})`,
                          `${formatNum(mB.effectiveSpeedMs, 2)} m/s (${formatNum(mB.effectiveSpeedMs * 3.6, 1)} ${speedUnit})`,
                        ],
                        [
                          isEn ? 'Acceleration (est.)' : 'Acceleratie (indicatief)',
                          `${formatNum(mA.accelMs2, 1)} m/s² · 0–3m: ${formatNum(mA.timeTo3mSec, 2)} s`,
                          `${formatNum(mB.accelMs2, 1)} m/s² · 0–3m: ${formatNum(mB.timeTo3mSec, 2)} s`,
                        ],
                        [
                          isEn ? `Drive leverage (${revUnit})` : `Trekkracht (${revUnit})`,
                          `${formatNum(mA.revsPerMeter, 1)} (${tEnum(mA.trackCharacter)})`,
                          `${formatNum(mB.revsPerMeter, 1)} (${tEnum(mB.trackCharacter)})`,
                        ],
                        [
                          isEn ? 'Rear tire' : 'Achterband',
                          `${formatNum(carA.rearTireDiameterMm, 1)} × ${formatNum(carA.rearTireWidthMm, 1)} mm`,
                          `${formatNum(carB.rearTireDiameterMm, 1)} × ${formatNum(carB.rearTireWidthMm, 1)} mm`,
                        ],
                        [
                          'H&B Motor RPM',
                          carA.benchRollerRpm > 0 ? formatNum(carA.benchMotorRpm, 0) : '—',
                          carB.benchRollerRpm > 0 ? formatNum(carB.benchMotorRpm, 0) : '—',
                        ],
                        [
                          'H&B Index',
                          carA.benchRollerRpm > 0 ? `${formatNum(carA.benchIndexPct, 1)}%` : '—',
                          carB.benchRollerRpm > 0 ? `${formatNum(carB.benchIndexPct, 1)}%` : '—',
                        ],
                        [
                          'Magnet Marshal',
                          `${carA.magnetDownforceG} g`,
                          `${carB.magnetDownforceG} g`,
                        ],
                        [
                          isEn ? 'Weight (body + chassis)' : 'Gewicht (body + chassis)',
                          carA.weightGrams > 0
                            ? (carA.bodyWeightGrams ?? 0) + (carA.chassisWeightGrams ?? 0) > 0
                              ? `${formatNum(carA.weightGrams, 1)} g (${formatNum(carA.bodyWeightGrams ?? 0, 1)} + ${formatNum(carA.chassisWeightGrams ?? 0, 1)})`
                              : `${formatNum(carA.weightGrams, 1)} g`
                            : '—',
                          carB.weightGrams > 0
                            ? (carB.bodyWeightGrams ?? 0) + (carB.chassisWeightGrams ?? 0) > 0
                              ? `${formatNum(carB.weightGrams, 1)} g (${formatNum(carB.bodyWeightGrams ?? 0, 1)} + ${formatNum(carB.chassisWeightGrams ?? 0, 1)})`
                              : `${formatNum(carB.weightGrams, 1)} g`
                            : '—',
                        ],
                        [
                          isEn ? 'Ballast' : 'Loodverdeling',
                          sumBallastZones(carA.ballastZones) > 0
                            ? `${formatNum(sumBallastZones(carA.ballastZones), 1)} g`
                            : tEnum(carA.ballastPlacement),
                          sumBallastZones(carB.ballastZones) > 0
                            ? `${formatNum(sumBallastZones(carB.ballastZones), 1)} g`
                            : tEnum(carB.ballastPlacement),
                        ],
                        [
                          isEn ? 'Weight balance (F / R)' : 'Gewichtsbalans (V / A)',
                          formatWeightBalance(carA.weightBalanceFrontPct, lang),
                          formatWeightBalance(carB.weightBalanceFrontPct, lang),
                        ],
                        [
                          isEn ? 'Chassis float' : 'Chassis float',
                          tEnum(carA.chassisFloat),
                          tEnum(carB.chassisFloat),
                        ],
                        [
                          isEn ? 'Motor pod float' : 'Motorpod float',
                          tEnum(carA.podFloat),
                          tEnum(carB.podFloat),
                        ],
                        [
                          isEn ? 'Front wheels' : 'Voorwielen',
                          tEnum(carA.frontWheelsContact),
                          tEnum(carB.frontWheelsContact),
                        ],
                        [
                          isEn
                            ? `Best lap (${activeTrack?.name})`
                            : `Beste tijd (${activeTrack?.name})`,
                          bestSessionA
                            ? formatLapTime(bestSessionA.bestLapSec)
                            : isEn
                              ? 'No test'
                              : 'Geen test',
                          bestSessionB
                            ? formatLapTime(bestSessionB.bestLapSec)
                            : isEn
                              ? 'No test'
                              : 'Geen test',
                        ],
                        [
                          isEn ? 'Lane spread' : 'Spoorverschil',
                          bestSessionA ? formatDelta(bestSessionA.laneSpreadSec) : '—',
                          bestSessionB ? formatDelta(bestSessionB.laneSpreadSec) : '—',
                        ],
                      ].map(([label, a, b]) => (
                        <tr key={label} className="border-b border-[#E4E7EC] last:border-b-0">
                          <td className="py-2.5 px-4 text-[#4B5563]">{label}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#111827]">
                            {a}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#111827]">
                            {b}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
        </section>
      )}

      {/* Setup Correlations from Real Data */}
      {trackSessions.length >= 2 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: isEn ? 'Best by motor pod' : 'Beste per Motorpod',
              rows: podStats,
            },
            {
              title: isEn ? 'Best by chassis float' : 'Beste per Chassis-float',
              rows: floatStats,
            },
            {
              title: isEn ? 'Best by ballast placement' : 'Beste per Loodplaatsing',
              rows: ballastStats,
            },
          ].map((group) => (
            <div key={group.title} className="bg-white border border-[#E4E7EC] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#111827] mb-3">{group.title}</h3>
              <div className="space-y-2.5">
                {group.rows.map((r, i) => (
                  <div
                    key={r.label}
                    className="flex items-center justify-between gap-2 text-xs pb-2 border-b border-[#E4E7EC] last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#111827] truncate">{tEnum(r.label)}</p>
                      <p className="text-[11px] text-[#6B7280]">{r.count} test(s)</p>
                    </div>
                    <div
                      className={`font-mono tabular-nums font-semibold shrink-0 ${
                        i === 0 ? 'text-[#15803D]' : 'text-[#4B5563]'
                      }`}
                    >
                      {formatLapTime(r.bestLap)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Domain-Specific Track Guide + Personal Car Advice */}
      {activeTrack && trackGuide && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E4E7EC]">
            <div>
              <p className="text-xs font-medium text-[#6B7280]">
                {isEn
                  ? `Track guide & personal advice · ${tEnum(activeTrack.trackType)}`
                  : `Baangids & persoonlijk advies · ${activeTrack.trackType}`}
              </p>
              <h2 className="text-xl font-bold text-[#111827] mt-1">
                {isEn
                  ? `Optimal setup for ${activeTrack.name}`
                  : `Optimale afstelling voor ${activeTrack.name}`}
              </h2>
              <p className="text-sm text-[#4B5563] mt-1 max-w-2xl">{trackGuide.surfaceSummary}</p>
            </div>
            <div className="flex flex-wrap items-end gap-3 shrink-0">
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="h-9 px-3 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-xs font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                >
                  {isEn ? 'Open full Setup Guide →' : 'Open volledige Afstel-gids →'}
                </button>
              )}
              {cars.length > 0 && (
                <div>
                  <label htmlFor="adv-car-pick" className="block text-[11px] text-[#6B7280] mb-1">
                    {isEn ? 'Check advice for car:' : 'Toets advies aan auto:'}
                  </label>
                  <select
                    id="adv-car-pick"
                    value={adviceCar?.id ?? ''}
                    onChange={(e) => setAdviceCarId(e.target.value)}
                    className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs text-[#111827]"
                  >
                    {cars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.brand} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
            <div>
              <p className="font-semibold text-[#111827] mb-1">
                {isEn ? 'Motor pod' : 'Motorpod'}
              </p>
              <p className="text-[#4B5563] leading-relaxed">{trackGuide.recommendedPod}</p>
            </div>
            <div>
              <p className="font-semibold text-[#111827] mb-1">
                {isEn ? 'Chassis screws (float)' : 'Chassis schroeven (float)'}
              </p>
              <p className="text-[#4B5563] leading-relaxed">{trackGuide.recommendedChassisFloat}</p>
            </div>
            <div>
              <p className="font-semibold text-[#111827] mb-1">
                {isEn ? 'Motor pod float' : 'Motorpod float'}
              </p>
              <p className="text-[#4B5563] leading-relaxed">{trackGuide.recommendedPodFloat}</p>
            </div>
            <div>
              <p className="font-semibold text-[#111827] mb-1">
                {isEn ? 'Front wheels' : 'Voorwielen'}
              </p>
              <p className="text-[#4B5563] leading-relaxed">{trackGuide.recommendedFrontWheels}</p>
            </div>
            <div>
              <p className="font-semibold text-[#111827] mb-1">
                {isEn ? 'Magnet downforce' : 'Magneetkracht'}
              </p>
              <p className="text-[#4B5563] leading-relaxed">{trackGuide.recommendedMagnetRange}</p>
            </div>
            <div>
              <p className="font-semibold text-[#111827] mb-1">
                {isEn ? 'Ballast & Tires' : 'Lood & Banden'}
              </p>
              <p className="text-[#4B5563] leading-relaxed">
                {trackGuide.recommendedBallast} {trackGuide.recommendedTires}
              </p>
            </div>
          </div>

          {adviceCar && carAdvice.length > 0 && (
            <div className="pt-5 border-t border-[#E4E7EC]">
              <h3 className="text-sm font-semibold text-[#111827] mb-3">
                {isEn
                  ? `Specific advice for ${adviceCar.brand} ${adviceCar.name} at ${activeTrack.name}`
                  : `Concreet advies voor ${adviceCar.brand} ${adviceCar.name} op ${activeTrack.name}`}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {carAdvice.map((item, i) => (
                  <div
                    key={`${item.category}-${i}`}
                    className="p-4 rounded-lg bg-[#F9FAFB] border border-[#E4E7EC] flex items-start gap-2.5"
                  >
                    {item.severity === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                    ) : item.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-[#C81E24] shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-[11px] font-medium text-[#6B7280]">{item.category}</p>
                      <p className="text-xs font-semibold text-[#111827] mt-0.5">{item.title}</p>
                      <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
