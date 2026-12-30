import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Info,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CHASSIS_FLOATS,
  COMMON_BRANDS,
  DEFAULT_RACE_CLASS,
  FRONT_WHEELS_CONTACTS,
  POD_FLOATS,
  POD_TYPES,
  RACE_CLASSES,
  resolveRaceClass,
  type Car,
  type CarInput,
  type PodType,
  type RaceClass,
  type TestSession,
  type Track,
} from '../types';
import {
  EMPTY_BALLAST_ZONES,
  calculateBenchMetrics,
  clamp,
  computeReadyWeightGrams,
  deriveBallastPlacement,
  formatNum,
  formatWeightBalance,
  normalizeBallastZones,
  round,
  sumBallastZones,
} from '../utils/calculations';
import { useLanguage } from '../utils/i18n';
import { generateCarTrackAdvice } from '../utils/setupAdvisor';
import { RaceClassBadge } from './RaceClassBadge';

interface GarageSectionProps {
  cars: Car[];
  tracks: Track[];
  sessions: TestSession[];
  defaultRollerDiameterMm: number;
  externalCreateTrigger: {
    active: boolean;
    prefill?: {
      rearTireDiameterMm: number;
      pinionTeeth: number;
      gearTeeth: number;
      motorRpm: number;
      benchRollerRpm: number;
      benchRollerDiameterMm: number;
      bodyWeightGrams?: number;
      chassisWeightGrams?: number;
    };
  };
  onClearCreateTrigger: () => void;
  onSaveCar: (input: CarInput, existingId?: string) => Promise<void>;
  onDeleteCar: (id: string) => Promise<void>;
}

function emptyCarInput(defaultRoller = 25): CarInput {
  return {
    name: '',
    brand: 'Slot.it',
    raceClass: DEFAULT_RACE_CLASS,
    motorRpm: 21500,
    podType: 'Anglewinder',
    pinionTeeth: 11,
    gearTeeth: 32,
    rearTireDiameterMm: 20.0,
    rearTireWidthMm: 10.0,
    rearTireCompound: '',
    magnetDownforceG: 0,
    weightGrams: 0,
    bodyWeightGrams: 0,
    chassisWeightGrams: 0,
    ballastPlacement: 'Geen lood',
    ballastZones: { ...EMPTY_BALLAST_ZONES },
    weightBalanceFrontPct: undefined,
    chassisFloat: 'Medium float (½ slag)',
    podFloat: 'Medium float (½ slag)',
    frontWheelsContact: 'Raken licht (tripod)',
    benchRollerRpm: 0,
    benchRollerDiameterMm: defaultRoller,
    benchMotorRpm: 0,
    benchSpeedKmh: 0,
    benchIndexPct: 0,
    notes: '',
  };
}

export function GarageSection({
  cars,
  tracks,
  sessions,
  defaultRollerDiameterMm,
  externalCreateTrigger,
  onClearCreateTrigger,
  onSaveCar,
  onDeleteCar,
}: GarageSectionProps) {
  const { lang, isEn, tEnum } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [podFilter, setPodFilter] = useState<'Alle' | PodType>('Alle');
  const [classFilter, setClassFilter] = useState<'Alle' | RaceClass>('Alle');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<CarInput>(emptyCarInput(defaultRollerDiameterMm));
  const [customBrand, setCustomBrand] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [adviceCarId, setAdviceCarId] = useState<string | null>(null);
  const [adviceTrackId, setAdviceTrackId] = useState<string>(tracks[0]?.id ?? '');

  useEffect(() => {
    if (externalCreateTrigger.active) {
      const base = emptyCarInput(defaultRollerDiameterMm);
      if (externalCreateTrigger.prefill) {
        const p = externalCreateTrigger.prefill;
        Object.assign(base, {
          rearTireDiameterMm: p.rearTireDiameterMm,
          pinionTeeth: p.pinionTeeth,
          gearTeeth: p.gearTeeth,
          motorRpm: p.motorRpm,
          benchRollerRpm: p.benchRollerRpm,
          benchRollerDiameterMm: p.benchRollerDiameterMm,
          bodyWeightGrams: p.bodyWeightGrams ?? 0,
          chassisWeightGrams: p.chassisWeightGrams ?? 0,
          weightGrams: round((p.bodyWeightGrams ?? 0) + (p.chassisWeightGrams ?? 0), 1),
        });
      }
      setEditingId(undefined);
      setForm(base);
      setCustomBrand('');
      setFormError(null);
      setEditorOpen(true);
      onClearCreateTrigger();
    }
  }, [externalCreateTrigger, defaultRollerDiameterMm, onClearCreateTrigger]);

  useEffect(() => {
    if (!adviceTrackId && tracks[0]?.id) {
      setAdviceTrackId(tracks[0].id);
    }
  }, [tracks, adviceTrackId]);

  const filteredCars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cars.filter((c) => {
      if (podFilter !== 'Alle' && c.podType !== podFilter) return false;
      if (classFilter !== 'Alle' && resolveRaceClass(c.raceClass) !== classFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.brand.toLowerCase().includes(q) ||
        c.rearTireCompound.toLowerCase().includes(q) ||
        resolveRaceClass(c.raceClass).toLowerCase().includes(q)
      );
    });
  }, [cars, searchQuery, podFilter, classFilter]);

  const liveBench = useMemo(
    () =>
      calculateBenchMetrics({
        rearTireDiameterMm: form.rearTireDiameterMm,
        pinionTeeth: form.pinionTeeth,
        gearTeeth: form.gearTeeth,
        factoryMotorRpm: form.motorRpm,
        benchRollerRpm: form.benchRollerRpm,
        rollerDiameterMm: form.benchRollerDiameterMm || 25,
      }),
    [form]
  );

  const openNew = () => {
    setEditingId(undefined);
    setForm(emptyCarInput(defaultRollerDiameterMm));
    setCustomBrand('');
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (car: Car) => {
    setEditingId(car.id);
    const isKnownBrand = COMMON_BRANDS.includes(car.brand as (typeof COMMON_BRANDS)[number]);
    setForm({
      name: car.name,
      brand: isKnownBrand ? car.brand : 'Overig',
      raceClass: resolveRaceClass(car.raceClass),
      motorRpm: car.motorRpm,
      podType: car.podType,
      pinionTeeth: car.pinionTeeth,
      gearTeeth: car.gearTeeth,
      rearTireDiameterMm: car.rearTireDiameterMm,
      rearTireWidthMm: car.rearTireWidthMm,
      rearTireCompound: car.rearTireCompound,
      magnetDownforceG: car.magnetDownforceG,
      weightGrams: car.weightGrams,
      bodyWeightGrams: car.bodyWeightGrams ?? 0,
      chassisWeightGrams: car.chassisWeightGrams ?? 0,
      ballastPlacement: car.ballastPlacement,
      ballastZones: car.ballastZones
        ? normalizeBallastZones(car.ballastZones)
        : { ...EMPTY_BALLAST_ZONES },
      weightBalanceFrontPct: car.weightBalanceFrontPct,
      chassisFloat: car.chassisFloat,
      podFloat: car.podFloat,
      frontWheelsContact: car.frontWheelsContact,
      benchRollerRpm: car.benchRollerRpm,
      benchRollerDiameterMm: car.benchRollerDiameterMm || 25,
      benchMotorRpm: car.benchMotorRpm,
      benchSpeedKmh: car.benchSpeedKmh,
      benchIndexPct: car.benchIndexPct,
      notes: car.notes,
    });
    setCustomBrand(isKnownBrand ? '' : car.brand);
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError(isEn ? 'Enter a car name.' : 'Vul een autonaam in.');
      return;
    }
    const finalBrand =
      form.brand === 'Overig' && customBrand.trim() ? customBrand.trim() : form.brand;
    setSaving(true);
    setFormError(null);
    try {
      const bodyG = round(Math.max(0, Number(form.bodyWeightGrams ?? 0)), 1);
      const chassisG = round(Math.max(0, Number(form.chassisWeightGrams ?? 0)), 1);
      const zones = normalizeBallastZones(form.ballastZones);
      const ballastG = sumBallastZones(zones);
      const totalG = computeReadyWeightGrams(bodyG, chassisG, zones, form.weightGrams);
      const derivedPlacement =
        ballastG > 0 ? deriveBallastPlacement(zones, form.ballastPlacement) : form.ballastPlacement;
      const frontPct =
        form.weightBalanceFrontPct !== undefined &&
        form.weightBalanceFrontPct !== null &&
        Number.isFinite(Number(form.weightBalanceFrontPct))
          ? round(clamp(Number(form.weightBalanceFrontPct), 1, 99), 1)
          : undefined;
      await onSaveCar(
        {
          ...form,
          brand: finalBrand,
          bodyWeightGrams: bodyG,
          chassisWeightGrams: chassisG,
          ballastZones: zones,
          ballastPlacement: derivedPlacement,
          weightBalanceFrontPct: frontPct,
          weightGrams: totalG,
          benchMotorRpm: round(liveBench.measuredMotorRpm, 0),
          benchSpeedKmh: round(liveBench.measuredSpeedKmh, 2),
          benchIndexPct: round(liveBench.indexPct, 1),
        },
        editingId
      );
      setEditorOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : isEn ? 'Failed to save.' : 'Opslaan mislukt.'
      );
    } finally {
      setSaving(false);
    }
  };

  const adviceCar = cars.find((c) => c.id === adviceCarId) ?? null;
  const adviceTrack = tracks.find((t) => t.id === adviceTrackId) ?? tracks[0] ?? null;
  const adviceList = useMemo(() => {
    if (!adviceCar || !adviceTrack) return [];
    return generateCarTrackAdvice(adviceCar, adviceTrack, sessions, lang);
  }, [adviceCar, adviceTrack, sessions, lang]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            {isEn ? 'Car Database (Garage)' : 'Autodatabase (Garage)'}
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            {isEn
              ? 'Manage motor pods, gearing, tires, Magnet Marshal downforce, ballast, and float.'
              : 'Beheer motorpods, tandwielen, banden, Magnet Marshal downforce, loodplaatsing en float.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {isEn ? 'Add car' : 'Auto toevoegen'}
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search by name, brand, or tire...'
                : 'Zoek op naam, merk of bandtype...'
            }
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D0D5DD] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <select
            aria-label={isEn ? 'Filter by race class' : 'Filter op raceklasse'}
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'Alle' | RaceClass)}
            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs text-[#111827]"
          >
            <option value="Alle">{isEn ? 'All classes' : 'Alle klassen'}</option>
            {RACE_CLASSES.map((rc) => (
              <option key={rc} value={rc}>
                {tEnum(rc)}
              </option>
            ))}
          </select>
          <div className="inline-flex items-center gap-1 p-1 bg-[#E5E7EB]/60 rounded-lg">
            {(['Alle', ...POD_TYPES] as const).map((pod) => (
              <button
                key={pod}
                type="button"
                onClick={() => setPodFilter(pod)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  podFilter === pod
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {pod === 'Alle' ? (isEn ? 'All' : 'Alle') : pod}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cars Table */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        {filteredCars.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#4B5563] mb-4">
              {cars.length === 0
                ? isEn
                  ? 'You have not added any cars yet.'
                  : 'Je hebt nog geen auto’s toegevoegd.'
                : isEn
                  ? 'No cars match this search.'
                  : 'Geen auto’s gevonden met deze zoekopdracht.'}
            </p>
            {cars.length === 0 && (
              <button
                type="button"
                onClick={openNew}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {isEn ? 'Add first car' : 'Eerste auto toevoegen'}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-xs text-[#6B7280]">
                  <th className="py-3 px-5 text-left font-medium">{isEn ? 'Car' : 'Auto'}</th>
                  <th className="py-3 px-3 text-left font-medium">
                    {isEn ? 'Motor pod & Ratio' : 'Motorpod & Ratio'}
                  </th>
                  <th className="py-3 px-3 text-left font-medium">
                    {isEn ? 'Rear tire' : 'Achterband'}
                  </th>
                  <th className="py-3 px-3 text-right font-medium">
                    {isEn ? 'Magnet' : 'Magneet'}
                  </th>
                  <th className="py-3 px-3 text-left font-medium">Float (Ch / Pod)</th>
                  <th className="py-3 px-3 text-right font-medium">H&amp;B Motor</th>
                  <th className="py-3 px-3 text-right font-medium">Index</th>
                  <th className="py-3 px-5 text-right font-medium">
                    {isEn ? 'Actions' : 'Acties'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredCars.map((car) => {
                  const ratio = car.gearTeeth / car.pinionTeeth;
                  const idxClass =
                    car.benchRollerRpm <= 0
                      ? 'text-[#6B7280]'
                      : car.benchIndexPct >= 92
                        ? 'text-[#15803D]'
                        : car.benchIndexPct >= 82
                          ? 'text-[#B45309]'
                          : 'text-[#C81E24]';
                  return (
                    <tr
                      key={car.id}
                      className="border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB] transition-colors align-top"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#111827]">{car.name}</span>
                          <RaceClassBadge raceClass={car.raceClass} />
                        </div>
                        <div className="text-xs text-[#6B7280] mt-0.5">
                          {car.brand} · {formatNum(car.motorRpm, 0)} RPM
                        </div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5">
                          {isEn ? 'Ballast:' : 'Lood:'}{' '}
                          {sumBallastZones(car.ballastZones) > 0
                            ? `${formatNum(sumBallastZones(car.ballastZones), 1)} g`
                            : tEnum(car.ballastPlacement)}
                          {car.weightBalanceFrontPct !== undefined && (
                            <>
                              {' '}
                              ·{' '}
                              <span
                                className={
                                  100 - car.weightBalanceFrontPct > 68
                                    ? 'text-[#C81E24] font-semibold'
                                    : 'font-mono tabular-nums text-[#374151]'
                                }
                              >
                                {formatWeightBalance(car.weightBalanceFrontPct, lang)}
                              </span>
                            </>
                          )}{' '}
                          · {isEn ? 'Front:' : 'Voor:'} {tEnum(car.frontWheelsContact)}
                          {car.weightGrams > 0 && (
                            <>
                              {' '}
                              · <span className="font-mono tabular-nums">{formatNum(car.weightGrams, 1)} g</span>
                              {(car.bodyWeightGrams ?? 0) + (car.chassisWeightGrams ?? 0) > 0 &&
                                ` (${formatNum(car.bodyWeightGrams ?? 0, 1)}+${formatNum(car.chassisWeightGrams ?? 0, 1)}${
                                  sumBallastZones(car.ballastZones) > 0
                                    ? `+${formatNum(sumBallastZones(car.ballastZones), 1)}`
                                    : ''
                                })`}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-[#111827] font-medium">{car.podType}</div>
                        <div className="text-xs font-mono tabular-nums text-[#6B7280]">
                          {car.pinionTeeth}/{car.gearTeeth} ({formatNum(ratio, 2)})
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-mono tabular-nums text-[#111827]">
                          {formatNum(car.rearTireDiameterMm, 1)} ×{' '}
                          {formatNum(car.rearTireWidthMm, 1)} mm
                        </div>
                        {car.rearTireCompound && (
                          <div className="text-xs text-[#6B7280] truncate max-w-[160px]">
                            {car.rearTireCompound}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#111827]">
                        {car.magnetDownforceG} g
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#4B5563]">
                        <div>Ch: {tEnum(car.chassisFloat)}</div>
                        <div className="text-[#6B7280]">Pod: {tEnum(car.podFloat)}</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#111827]">
                        {car.benchRollerRpm > 0 ? formatNum(car.benchMotorRpm, 0) : '—'}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums font-semibold ${idxClass}`}
                      >
                        {car.benchRollerRpm > 0 ? `${formatNum(car.benchIndexPct, 1)}%` : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {tracks.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setAdviceCarId(car.id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#E5E7EB]/60 rounded-md transition-colors cursor-pointer"
                            >
                              {isEn ? 'Advice' : 'Advies'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(car)}
                            aria-label={isEn ? `Edit ${car.name}` : `Bewerk ${car.name}`}
                            className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#E5E7EB]/60 rounded-md transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === car.id ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteCar(car.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-xs font-semibold text-white bg-[#C81E24] rounded cursor-pointer"
                              >
                                {isEn ? 'Delete' : 'Wis'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs text-[#4B5563] bg-[#F3F4F6] rounded cursor-pointer"
                              >
                                {isEn ? 'Cancel' : 'Annuleer'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(car.id)}
                              aria-label={isEn ? `Delete ${car.name}` : `Verwijder ${car.name}`}
                              className="p-1.5 text-[#6B7280] hover:text-[#C81E24] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline Setup Advice Panel */}
      {adviceCar && adviceTrack && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E7EC]">
            <div>
              <p className="text-xs text-[#6B7280]">
                {isEn ? 'Track-Specific Setup Advice' : 'Baanspecifiek Afsteladvies'}
              </p>
              <h2 className="text-lg font-bold text-[#111827] mt-0.5">
                {adviceCar.brand} {adviceCar.name}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="advice-track" className="text-xs text-[#4B5563] whitespace-nowrap">
                {isEn ? 'For track:' : 'Voor baan:'}
              </label>
              <select
                id="advice-track"
                value={adviceTrack.id}
                onChange={(e) => setAdviceTrackId(e.target.value)}
                className="h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#111827]"
              >
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({tEnum(t.trackType)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setAdviceCarId(null)}
                aria-label={isEn ? 'Close advice' : 'Sluit advies'}
                className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-md hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {adviceList.map((item, i) => (
              <div
                key={`${item.category}-${i}`}
                className="p-4 rounded-lg bg-[#F9FAFB] border border-[#E4E7EC]"
              >
                <div className="flex items-start gap-2.5">
                  {item.severity === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  ) : item.severity === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-[#C81E24] shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-[11px] font-medium text-[#6B7280]">{item.category}</p>
                    <p className="text-sm font-semibold text-[#111827] mt-0.5">{item.title}</p>
                    <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Car Add/Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="car-modal-title"
        >
          <div className="bg-white border border-[#E4E7EC] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between z-10">
              <h2 id="car-modal-title" className="text-lg font-bold text-[#111827]">
                {editingId
                  ? isEn
                    ? 'Edit car'
                    : 'Auto bewerken'
                  : isEn
                    ? 'Add new slotcar'
                    : 'Nieuwe slotcar toevoegen'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label={isEn ? 'Close' : 'Sluiten'}
                className="p-2 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Basics */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="car-name"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Car name *' : 'Auto naam *'}
                  </label>
                  <input
                    id="car-name"
                    type="text"
                    required
                    maxLength={80}
                    placeholder={isEn ? 'E.g. Porsche 962C KH' : 'Bijv. Porsche 962C KH'}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="car-brand"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Manufacturer' : 'Fabrikant'}
                  </label>
                  <select
                    id="car-brand"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                  >
                    {COMMON_BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {tEnum(b)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="car-class"
                    className="block text-xs font-medium text-[#4B5563] mb-1"
                  >
                    {isEn ? 'Race class' : 'Raceklasse'}
                  </label>
                  <select
                    id="car-class"
                    value={resolveRaceClass(form.raceClass)}
                    onChange={(e) =>
                      setForm({ ...form, raceClass: e.target.value as RaceClass })
                    }
                    className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                  >
                    {RACE_CLASSES.map((rc) => (
                      <option key={rc} value={rc}>
                        {tEnum(rc)}
                      </option>
                    ))}
                  </select>
                </div>
                {form.brand === 'Overig' && (
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="car-brand-custom"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Manufacturer name' : 'Naam fabrikant'}
                    </label>
                    <input
                      id="car-brand-custom"
                      type="text"
                      maxLength={50}
                      placeholder={isEn ? 'E.g. Avant Slot' : 'Bijv. Avant Slot'}
                      value={customBrand}
                      onChange={(e) => setCustomBrand(e.target.value)}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm"
                    />
                  </div>
                )}
              </div>

              {/* Drivetrain */}
              <div className="pt-4 border-t border-[#E4E7EC]">
                <h3 className="text-xs font-semibold text-[#111827] mb-3">
                  {isEn ? 'Drivetrain & Rear Tires' : 'Aandrijving & Achterbanden'}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor="car-pod"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Motor pod type' : 'Type motorpod'}
                    </label>
                    <select
                      id="car-pod"
                      value={form.podType}
                      onChange={(e) => setForm({ ...form, podType: e.target.value as PodType })}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                    >
                      {POD_TYPES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="car-rpm"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Motor RPM (rated)' : 'Motor RPM (fabriek)'}
                    </label>
                    <input
                      id="car-rpm"
                      type="number"
                      min="1000"
                      max="80000"
                      step="100"
                      value={form.motorRpm}
                      onChange={(e) => setForm({ ...form, motorRpm: Number(e.target.value) })}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-pinion"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Pinion (teeth)' : 'Pinion (tanden)'}
                    </label>
                    <input
                      id="car-pinion"
                      type="number"
                      min="5"
                      max="30"
                      value={form.pinionTeeth}
                      onChange={(e) => setForm({ ...form, pinionTeeth: Number(e.target.value) })}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-gear"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Spur / Crown gear' : 'Tandwiel / Gear'}
                    </label>
                    <input
                      id="car-gear"
                      type="number"
                      min="15"
                      max="60"
                      value={form.gearTeeth}
                      onChange={(e) => setForm({ ...form, gearTeeth: Number(e.target.value) })}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-tire-d"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Rear tire Ø (mm)' : 'Achterband Ø (mm)'}
                    </label>
                    <input
                      id="car-tire-d"
                      type="number"
                      step="0.1"
                      min="10"
                      max="35"
                      value={form.rearTireDiameterMm}
                      onChange={(e) =>
                        setForm({ ...form, rearTireDiameterMm: Number(e.target.value) })
                      }
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-tire-w"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Tire width (mm)' : 'Bandbreedte (mm)'}
                    </label>
                    <input
                      id="car-tire-w"
                      type="number"
                      step="0.1"
                      min="4"
                      max="25"
                      value={form.rearTireWidthMm}
                      onChange={(e) =>
                        setForm({ ...form, rearTireWidthMm: Number(e.target.value) })
                      }
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div className="col-span-2">
                    <label
                      htmlFor="car-tire-comp"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn
                        ? 'Tire compound / type (optional)'
                        : 'Bandcompound / type (optioneel)'}
                    </label>
                    <input
                      id="car-tire-comp"
                      type="text"
                      maxLength={60}
                      placeholder={
                        isEn
                          ? 'E.g. Slot.it C1 / NSR Supergrip'
                          : 'Bijv. Slot.it C1 / NSR Supergrip'
                      }
                      value={form.rearTireCompound}
                      onChange={(e) => setForm({ ...form, rearTireCompound: e.target.value })}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Magnet, Base Weight & Float */}
              <div className="pt-4 border-t border-[#E4E7EC]">
                <h3 className="text-xs font-semibold text-[#111827] mb-3">
                  {isEn
                    ? 'Magnet, Base Weight & Float Setup'
                    : 'Magneet, Basisgewicht & Float-afstelling'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="car-mag"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Magnet Marshal (grams)' : 'Magnet Marshal (gram)'}
                    </label>
                    <input
                      id="car-mag"
                      type="number"
                      min="0"
                      max="1000"
                      step="1"
                      value={form.magnetDownforceG}
                      onChange={(e) =>
                        setForm({ ...form, magnetDownforceG: Number(e.target.value) })
                      }
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-body-weight"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Body weight (g)' : 'Body gewicht (g)'}
                    </label>
                    <input
                      id="car-body-weight"
                      type="number"
                      min="0"
                      max="300"
                      step="0.5"
                      value={form.bodyWeightGrams ?? 0}
                      onChange={(e) => {
                        const nextBody = Number(e.target.value);
                        const nextTotal = computeReadyWeightGrams(
                          nextBody,
                          form.chassisWeightGrams,
                          form.ballastZones,
                          form.weightGrams
                        );
                        setForm({ ...form, bodyWeightGrams: nextBody, weightGrams: nextTotal });
                      }}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-chassis-weight"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Chassis weight (g)' : 'Chassis gewicht (g)'}
                    </label>
                    <input
                      id="car-chassis-weight"
                      type="number"
                      min="0"
                      max="300"
                      step="0.5"
                      value={form.chassisWeightGrams ?? 0}
                      onChange={(e) => {
                        const nextChassis = Number(e.target.value);
                        const nextTotal = computeReadyWeightGrams(
                          form.bodyWeightGrams,
                          nextChassis,
                          form.ballastZones,
                          form.weightGrams
                        );
                        setForm({
                          ...form,
                          chassisWeightGrams: nextChassis,
                          weightGrams: nextTotal,
                        });
                      }}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-cfloat"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Chassis screws (float)' : 'Chassis schroeven (float)'}
                    </label>
                    <select
                      id="car-cfloat"
                      value={form.chassisFloat}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          chassisFloat: e.target.value as CarInput['chassisFloat'],
                        })
                      }
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                    >
                      {CHASSIS_FLOATS.map((f) => (
                        <option key={f} value={f}>
                          {tEnum(f)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="car-pfloat"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Motor pod screws (float)' : 'Motorpod schroeven (float)'}
                    </label>
                    <select
                      id="car-pfloat"
                      value={form.podFloat}
                      onChange={(e) =>
                        setForm({ ...form, podFloat: e.target.value as CarInput['podFloat'] })
                      }
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                    >
                      {POD_FLOATS.map((f) => (
                        <option key={f} value={f}>
                          {tEnum(f)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="car-front"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Front wheel contact' : 'Voorwielen baancontact'}
                    </label>
                    <select
                      id="car-front"
                      value={form.frontWheelsContact}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          frontWheelsContact: e.target.value as CarInput['frontWheelsContact'],
                        })
                      }
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm bg-white"
                    >
                      {FRONT_WHEELS_CONTACTS.map((w) => (
                        <option key={w} value={w}>
                          {tEnum(w)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 4-Zone Ballast Distribution & Weight Balance */}
              {(() => {
                const z = normalizeBallastZones(form.ballastZones);
                const ballastTotal = sumBallastZones(z);
                const readyTotal = computeReadyWeightGrams(
                  form.bodyWeightGrams,
                  form.chassisWeightGrams,
                  z,
                  form.weightGrams
                );
                const frontPct =
                  form.weightBalanceFrontPct !== undefined &&
                  form.weightBalanceFrontPct !== null &&
                  Number.isFinite(Number(form.weightBalanceFrontPct))
                    ? clamp(Number(form.weightBalanceFrontPct), 1, 99)
                    : undefined;
                const rearPct = frontPct !== undefined ? round(100 - frontPct, 1) : undefined;
                const rearTooHeavy = rearPct !== undefined && rearPct > 68;

                const updateZone = (key: keyof typeof z, rawValue: string) => {
                  const nextVal = rawValue === '' ? 0 : Math.max(0, Number(rawValue) || 0);
                  const nextZones = { ...z, [key]: nextVal };
                  const nextTotal = computeReadyWeightGrams(
                    form.bodyWeightGrams,
                    form.chassisWeightGrams,
                    nextZones,
                    form.weightGrams
                  );
                  setForm({
                    ...form,
                    ballastZones: nextZones,
                    ballastPlacement:
                      sumBallastZones(nextZones) > 0
                        ? deriveBallastPlacement(nextZones, form.ballastPlacement)
                        : 'Geen lood',
                    weightGrams: nextTotal,
                  });
                };

                const zoneFields: {
                  id: string;
                  key: keyof typeof z;
                  labelNl: string;
                  labelEn: string;
                  hintNl: string;
                  hintEn: string;
                }[] = [
                  {
                    id: 'ballast-front-guide',
                    key: 'frontGuideG',
                    labelNl: 'Vlak achter sleper / vooras (g)',
                    labelEn: 'Just behind guide / front axle (g)',
                    hintNl: 'Voor neusdruk & strak insturen',
                    hintEn: 'For nose load & sharp turn-in',
                  },
                  {
                    id: 'ballast-chassis-wings',
                    key: 'chassisWingsG',
                    labelNl: 'Hoofdchassis — Buitenranden / Zijvleugels (g)',
                    labelEn: 'Main chassis — Outer edges / Side wings (g)',
                    hintNl: 'Verhoogt roltraagheid tegen omrollen op Ninco',
                    hintEn: 'Raises roll inertia to prevent tipping on Ninco',
                  },
                  {
                    id: 'ballast-chassis-center',
                    key: 'chassisCenterG',
                    labelNl: 'Hoofdchassis — Centraal / Hartlijn (g)',
                    labelEn: 'Main chassis — Central / Centerline (g)',
                    hintNl: 'Laag zwaartepunt zonder extra roltraagheid',
                    hintEn: 'Low CoG without extra roll inertia',
                  },
                  {
                    id: 'ballast-motor-pod',
                    key: 'motorPodG',
                    labelNl: 'Vóór of op de Motorpod (g)',
                    labelEn: 'In front of or on the Motor pod (g)',
                    hintNl: 'Directe ongeveerde bite achter voor Policar',
                    hintEn: 'Direct unsprung rear bite for Policar',
                  },
                ];

                return (
                  <div className="pt-4 border-t border-[#E4E7EC] space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-xs font-semibold text-[#111827]">
                        {isEn
                          ? 'Ballast Distribution (grams) & Weight Balance'
                          : 'Loodverdeling (gram) & Gewichtsbalans'}
                      </h3>
                      <span className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                        {isEn ? 'Ballast total:' : 'Totaal lood:'}{' '}
                        <strong className="text-[#111827]">{formatNum(ballastTotal, 1)} g</strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {zoneFields.map((field) => (
                        <div
                          key={field.key}
                          className="rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-3"
                        >
                          <label
                            htmlFor={field.id}
                            className="block text-xs font-medium text-[#111827]"
                          >
                            {isEn ? field.labelEn : field.labelNl}
                          </label>
                          <p className="text-[11px] text-[#6B7280] mt-0.5 mb-2">
                            {isEn ? field.hintEn : field.hintNl}
                          </p>
                          <input
                            id={field.id}
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            value={z[field.key]}
                            onChange={(e) => updateZone(field.key, e.target.value)}
                            className="w-full h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm font-mono tabular-nums"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Weight Balance % + Total Ready Weight */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor="car-balance-front"
                          className="block text-xs font-medium text-[#4B5563] mb-1"
                        >
                          {isEn ? 'Front Balance (%)' : 'Balans Voor (%)'}
                        </label>
                        <input
                          id="car-balance-front"
                          type="number"
                          min="10"
                          max="90"
                          step="0.5"
                          placeholder={isEn ? 'E.g. 38' : 'Bijv. 38'}
                          value={
                            form.weightBalanceFrontPct !== undefined &&
                            form.weightBalanceFrontPct !== null
                              ? form.weightBalanceFrontPct
                              : ''
                          }
                          onChange={(e) =>
                            setForm({
                              ...form,
                              weightBalanceFrontPct:
                                e.target.value === '' ? undefined : Number(e.target.value),
                            })
                          }
                          className="w-full h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm font-mono tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-4 bg-[#F9FAFB] border border-[#E4E7EC] rounded-lg px-3.5 py-2 flex flex-col justify-center">
                        <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
                          <span>{isEn ? 'Measured balance (F / R)' : 'Balans Voor / Achter'}</span>
                          {rearPct !== undefined && (
                            <span className="font-mono tabular-nums">
                              {isEn ? `Rear ${formatNum(rearPct, rearPct % 1 === 0 ? 0 : 1)}%` : `Achter ${formatNum(rearPct, rearPct % 1 === 0 ? 0 : 1)}%`}
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-sm font-mono tabular-nums font-bold mt-0.5 ${
                            rearTooHeavy ? 'text-[#C81E24]' : 'text-[#111827]'
                          }`}
                        >
                          {frontPct !== undefined ? formatWeightBalance(frontPct, lang) : '— / —'}
                        </div>
                        {frontPct !== undefined && rearPct !== undefined && (
                          <div className="h-1.5 w-full bg-[#E5E7EB] rounded-full overflow-hidden mt-1.5 flex">
                            <div
                              className="h-full bg-[#111827]"
                              style={{ width: `${frontPct}%` }}
                            />
                            <div
                              className={`h-full ${rearTooHeavy ? 'bg-[#C81E24]' : 'bg-[#6B7280]'}`}
                              style={{ width: `${rearPct}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="sm:col-span-4 bg-[#111827] text-white rounded-lg px-3.5 py-2 flex flex-col justify-center">
                        <span className="text-[11px] text-[#D1D5DB]">
                          {isEn ? 'Ready-to-race total' : 'Rijklaar totaalgewicht'}
                        </span>
                        <span className="text-base font-mono tabular-nums font-bold leading-tight mt-0.5">
                          {formatNum(readyTotal, 1)} g
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-[#9CA3AF] mt-0.5">
                          {formatNum(form.bodyWeightGrams ?? 0, 1)} +{' '}
                          {formatNum(form.chassisWeightGrams ?? 0, 1)} + {formatNum(ballastTotal, 1)}{' '}
                          g
                        </span>
                      </div>
                    </div>

                    {rearTooHeavy && (
                      <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                        <AlertTriangle className="w-4 h-4 text-[#C81E24] shrink-0 mt-0.5" />
                        <span>
                          {isEn
                            ? 'Too rear-heavy (>68%): risk of pendulum ("hammer") effect and guide popping out of the slot.'
                            : 'Te zwaar achterin (>68%): risico op hamer-effect en uitwippen van de sleper.'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* H&B Bench Snapshot */}
              <div className="pt-4 border-t border-[#E4E7EC]">
                <h3 className="text-xs font-semibold text-[#111827] mb-3">
                  {isEn ? 'H&B Bench reading (optional)' : 'H&B Bench meting (optioneel)'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label
                      htmlFor="car-bench-rpm"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Roller/Wheel RPM (bench)' : 'Roller/Wiel RPM (bench)'}
                    </label>
                    <input
                      id="car-bench-rpm"
                      type="number"
                      min="0"
                      max="40000"
                      value={form.benchRollerRpm || ''}
                      placeholder={isEn ? 'E.g. 5143' : 'Bijv. 5143'}
                      onChange={(e) => setForm({ ...form, benchRollerRpm: Number(e.target.value) })}
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="car-roller-d"
                      className="block text-xs font-medium text-[#4B5563] mb-1"
                    >
                      {isEn ? 'Roller Ø (mm)' : 'Roller Ø (mm)'}
                    </label>
                    <input
                      id="car-roller-d"
                      type="number"
                      min="5"
                      max="100"
                      step="0.5"
                      value={form.benchRollerDiameterMm}
                      onChange={(e) =>
                        setForm({ ...form, benchRollerDiameterMm: Number(e.target.value) })
                      }
                      className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div className="bg-[#F9FAFB] border border-[#E4E7EC] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-[#111827]">
                    {liveBench.isBenchValid
                      ? `${formatNum(liveBench.measuredMotorRpm, 0)} RPM · ${formatNum(liveBench.indexPct, 1)}%`
                      : isEn
                        ? 'No bench RPM'
                        : 'Geen bench RPM'}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="car-notes"
                  className="block text-xs font-medium text-[#4B5563] mb-1"
                >
                  {isEn ? 'Notes / setup remarks' : 'Opmerkingen / afstelnotities'}
                </label>
                <textarea
                  id="car-notes"
                  rows={2}
                  maxLength={500}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder={
                    isEn
                      ? 'E.g. fresh braids, oiled axle bearings, light ballast ahead of motor...'
                      : 'Bijv. braid vernieuwd, asje gesmeerd, licht lood voor de motor...'
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] px-3 py-2 text-sm"
                />
              </div>

              {formError && <p className="text-xs font-medium text-[#C81E24]">{formError}</p>}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E7EC]">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-10 px-4 rounded-lg border border-[#D0D5DD] bg-white text-sm font-medium text-[#111827] hover:bg-[#F9FAFB] cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Annuleren'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-5 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? isEn
                      ? 'Saving...'
                      : 'Opslaan...'
                    : editingId
                      ? isEn
                        ? 'Save changes'
                        : 'Wijzigingen opslaan'
                      : isEn
                        ? 'Save car'
                        : 'Auto opslaan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
