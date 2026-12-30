import { useMemo, useState } from 'react';
import { ArrowRight, Database, Gauge, Layers, Plus, Trophy } from 'lucide-react';
import {
  RACE_CLASSES,
  resolveRaceClass,
  type AppSection,
  type Car,
  type RaceClass,
  type TestSession,
  type Track,
} from '../types';
import { avgSpeedKmhFromLap, formatLapTime, formatNum } from '../utils/calculations';
import { useLanguage } from '../utils/i18n';
import { RaceClassBadge } from './RaceClassBadge';

interface OverviewSectionProps {
  cars: Car[];
  tracks: Track[];
  sessions: TestSession[];
  demoSeeded: boolean;
  onSeedDemo: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
  onOpenNewCar: () => void;
  onOpenNewTrack: () => void;
  onOpenNewTest: () => void;
}

const TRACK_IMG = '/src/assets/images/slotcar_track_curves_1798470944843.jpg';

export function OverviewSection({
  cars,
  tracks,
  sessions,
  demoSeeded,
  onSeedDemo,
  onNavigate,
  onOpenNewCar,
  onOpenNewTrack,
  onOpenNewTest,
}: OverviewSectionProps) {
  const { isEn, tEnum } = useLanguage();
  const [seeding, setSeeding] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [classFilter, setClassFilter] = useState<'Alle' | RaceClass>('Alle');

  const getSessionClass = (s: TestSession): RaceClass => {
    const liveCar = cars.find((c) => c.id === s.carId);
    return resolveRaceClass(liveCar?.raceClass ?? s.setupSnapshot.raceClass);
  };

  const filteredCars = useMemo(
    () =>
      classFilter === 'Alle'
        ? cars
        : cars.filter((c) => resolveRaceClass(c.raceClass) === classFilter),
    [cars, classFilter]
  );

  const filteredSessions = useMemo(
    () =>
      classFilter === 'Alle'
        ? sessions
        : sessions.filter((s) => {
            const liveCar = cars.find((c) => c.id === s.carId);
            return resolveRaceClass(liveCar?.raceClass ?? s.setupSnapshot.raceClass) === classFilter;
          }),
    [sessions, cars, classFilter]
  );

  const measuredCars = filteredCars.filter((c) => c.benchRollerRpm > 0 && c.benchIndexPct > 0);
  const avgIndex =
    measuredCars.length > 0
      ? measuredCars.reduce((s, c) => s + c.benchIndexPct, 0) / measuredCars.length
      : 0;

  const fastestSession =
    filteredSessions.length > 0
      ? [...filteredSessions].sort((a, b) => a.bestLapSec - b.bestLapSec)[0]
      : null;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedDemo();
    } finally {
      setSeeding(false);
    }
  };

  const isEmpty = cars.length === 0 && tracks.length === 0 && sessions.length === 0;
  const speedUnit = isEn ? 'km/h' : 'km/u';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            {isEn ? 'Pitwall Overview' : 'Pitwall Overzicht'}
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            {isEn
              ? 'Summary of your slotcars, H&B Bench index, circuits, and latest lap times.'
              : 'Overzicht van je slotcars, H&B Bench index, circuits en laatste rondetijden.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isEmpty && (
            <select
              aria-label={isEn ? 'Filter overview by race class' : 'Filter overzicht op raceklasse'}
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
          )}
          <button
            type="button"
            onClick={onOpenNewTest}
            disabled={cars.length === 0 || tracks.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'New test' : 'Nieuwe test'}
          </button>
        </div>
      </div>

      {/* Empty State Onboarding */}
      {isEmpty && (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-[#6B7280] mb-2">
                {isEn ? 'Get started' : 'Aan de slag'}
              </p>
              <h2 className="text-2xl font-bold text-[#111827] mb-3">
                {isEn ? 'Your garage is still empty' : 'Je garage is nog leeg'}
              </h2>
              <p className="text-sm text-[#4B5563] leading-relaxed max-w-xl">
                {isEn
                  ? 'Add your first slotcar and track to log lap times per lane and receive tailored setup advice — or load a small sample dataset (3 cars, 2 tracks, and 3 tests at Catalunya) to explore all charts and comparisons right away.'
                  : 'Voeg je eerste slotcar en baan toe om rondetijden per spoor te meten en direct setup-advies te krijgen — of laad een kleine voorbeeldset (3 auto’s, 2 banen en 3 tests op Catalunya) om alle grafieken en vergelijkingen direct te bekijken.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenNewCar}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {isEn ? 'Add first car' : 'Eerste auto toevoegen'}
              </button>
              <button
                type="button"
                onClick={onOpenNewTrack}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-[#111827] text-sm font-medium transition-colors cursor-pointer"
              >
                {isEn ? 'Create track' : 'Baan aanmaken'}
              </button>
              {!demoSeeded && (
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#111827] text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Database className="w-4 h-4 text-[#4B5563]" />
                  {seeding
                    ? isEn
                      ? 'Loading...'
                      : 'Laden...'
                    : isEn
                      ? 'Load sample data'
                      : 'Voorbeelddata laden'}
                </button>
              )}
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[220px] bg-[#E5E7EB]">
            {!imgFailed ? (
              <img
                src={TRACK_IMG}
                alt={isEn ? '4-lane slotcar curve' : '4-spoors slotcar bocht'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full bg-[#1F2937] flex items-center justify-center text-white/80">
                <Layers className="w-10 h-10" />
              </div>
            )}
          </div>
        </section>
      )}

      {/* KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <p className="text-xs text-[#6B7280] mb-1">
            {isEn ? 'Cars in garage' : 'Auto’s in garage'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#111827]">
            {filteredCars.length}
          </p>
          <p className="text-xs text-[#6B7280] mt-1">
            {isEn
              ? `${measuredCars.length} with H&B reading`
              : `${measuredCars.length} met H&B meting`}
          </p>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <p className="text-xs text-[#6B7280] mb-1">
            {isEn ? 'Tracks saved' : 'Banen in database'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#111827]">{tracks.length}</p>
          <p className="text-xs text-[#6B7280] mt-1">
            {Array.from(new Set(tracks.map((t) => tEnum(t.trackType))))
              .slice(0, 2)
              .join(', ') || '—'}
          </p>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <p className="text-xs text-[#6B7280] mb-1">
            {isEn ? 'Avg. H&B Index' : 'Gem. H&B Index'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#111827]">
            {measuredCars.length > 0 ? `${formatNum(avgIndex, 1)}%` : '—'}
          </p>
          <p className="text-xs text-[#6B7280] mt-1">
            {isEn ? 'Vs. rated RPM' : 'T.o.v. fabrieks-RPM'}
          </p>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <p className="text-xs text-[#6B7280] mb-1">
            {isEn ? 'Fastest lap' : 'Snelste rondetijd'}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#111827]">
            {fastestSession ? formatLapTime(fastestSession.bestLapSec) : '—'}
          </p>
          <p className="text-xs text-[#6B7280] mt-1 truncate">
            {fastestSession
              ? `${fastestSession.carName} · ${fastestSession.trackName}`
              : isEn
                ? 'No tests yet'
                : 'Nog geen tests'}
          </p>
        </div>
      </section>

      {/* Main Split: Recent Tests + Quick Actions */}
      {!isEmpty && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Recent test runs */}
          <section className="lg:col-span-8 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-[#111827]">
                {isEn ? 'Recent test sessions' : 'Recente testsessies'}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('tracks')}
                className="text-xs font-medium text-[#C81E24] hover:text-[#A6161C] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'View all' : 'Alles bekijken'} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-[#4B5563] mb-4">
                  {classFilter !== 'Alle'
                    ? isEn
                      ? `No test sessions recorded in class ${tEnum(classFilter)} yet.`
                      : `Nog geen testsessies in de klasse ${tEnum(classFilter)}.`
                    : isEn
                      ? 'No lap times recorded yet. Log your first test to compare lanes and cars.'
                      : 'Nog geen rondetijden vastgelegd. Start een eerste test om sporen en auto’s te vergelijken.'}
                </p>
                {classFilter === 'Alle' && (
                  <button
                    type="button"
                    onClick={onOpenNewTest}
                    disabled={cars.length === 0 || tracks.length === 0}
                    className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isEn ? 'Log first test' : 'Eerste test loggen'}
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-xs text-[#6B7280]">
                      <th className="py-2.5 px-6 text-left font-medium">
                        {isEn ? 'Car' : 'Auto'}
                      </th>
                      <th className="py-2.5 px-4 text-left font-medium">
                        {isEn ? 'Track' : 'Baan'}
                      </th>
                      <th className="py-2.5 px-4 text-right font-medium">
                        {isEn ? 'Best lap' : 'Beste tijd'}
                      </th>
                      <th className="py-2.5 px-4 text-right font-medium">
                        {isEn ? 'Average' : 'Gemiddeld'}
                      </th>
                      <th className="py-2.5 px-4 text-right font-medium">
                        {isEn ? 'Lane' : 'Spoor'}
                      </th>
                      <th className="py-2.5 px-6 text-right font-medium">
                        {isEn ? 'Date' : 'Datum'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSessions.slice(0, 6).map((s) => {
                      const track = tracks.find((t) => t.id === s.trackId);
                      const avgSpeed = track
                        ? avgSpeedKmhFromLap(track.lengthMeters, s.bestLapSec)
                        : 0;
                      return (
                        <tr
                          key={s.id}
                          className="border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB] transition-colors"
                        >
                          <td className="py-3 px-6">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-[#111827]">{s.carName}</span>
                              <RaceClassBadge raceClass={getSessionClass(s)} />
                            </div>
                            <div className="text-xs text-[#6B7280]">
                              {s.carBrand} · {s.setupSnapshot.podType}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-[#111827]">{s.trackName}</div>
                            <div className="text-xs text-[#6B7280]">
                              {tEnum(s.trackType)} · {s.laneCount}{' '}
                              {isEn ? 'lanes' : 'sporen'}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#111827]">
                            {formatLapTime(s.bestLapSec)}
                            {avgSpeed > 0 && (
                              <div className="text-[11px] font-normal text-[#6B7280]">
                                {formatNum(avgSpeed, 1)} {speedUnit}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4B5563]">
                            {formatLapTime(s.avgLapSec)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4B5563]">
                            {s.bestLane}
                          </td>
                          <td className="py-3 px-6 text-right font-mono tabular-nums text-xs text-[#6B7280] whitespace-nowrap">
                            {s.testedAt}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Right rail: Quick links & track photo */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
              <div className="relative h-36 bg-[#E5E7EB]">
                {!imgFailed ? (
                  <img
                    src={TRACK_IMG}
                    alt="Slotcar circuit"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#1F2937] flex items-center justify-center text-white/80">
                    <Trophy className="w-8 h-8" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-end p-4">
                  <span className="text-white text-sm font-semibold">
                    {isEn ? 'Lane Balance & Setup Advice' : 'Spoorbalans & Setup Advies'}
                  </span>
                </div>
              </div>
              <div className="p-5 space-y-3">
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  {isEn
                    ? 'Compare lap times across lanes and find which motor pod, float setting, and magnet downforce runs fastest on your track.'
                    : 'Vergelijk rondetijden tussen sporen en ontdek welke motorpod, float-instelling en magneetkracht het snelste is op jouw baan.'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('compare')}
                  className="w-full inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {isEn ? 'Open comparisons' : 'Open vergelijkingen'}{' '}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[#C81E24]" />
                <h2 className="text-sm font-semibold text-[#111827]">
                  {isEn ? 'H&B Bench shortcut' : 'H&B Bench snelkoppeling'}
                </h2>
              </div>
              <p className="text-xs text-[#4B5563] leading-relaxed">
                {isEn
                  ? 'Measure on the 25 mm rollers and update real motor RPM and efficiency index straight onto your car profile.'
                  : 'Meet op de 25 mm rollers en werk direct de echte motor-RPM en efficiëntie-index bij in je autodatabase.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('bench')}
                className="w-full inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
              >
                {isEn ? 'Open calculator' : 'Open calculator'}{' '}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
