import { useMemo, useState } from 'react';
import { ArrowRight, Check, Save, SlidersHorizontal } from 'lucide-react';
import { COMMON_RPM_PRESETS, type Car } from '../types';
import {
  buildAccelerationCurve,
  buildGearingMatrix,
  calculateBenchMetrics,
  findCrossoverDistance,
  formatNum,
  round,
  type AccelCurvePoint,
} from '../utils/calculations';
import { useLanguage } from '../utils/i18n';

interface BenchCalculatorProps {
  cars: Car[];
  defaultRollerDiameterMm: number;
  onUpdateDefaultRoller: (val: number) => Promise<void>;
  onSaveBenchToCar: (
    car: Car,
    benchUpdate: {
      rearTireDiameterMm: number;
      pinionTeeth: number;
      gearTeeth: number;
      motorRpm: number;
      benchRollerRpm: number;
      benchRollerDiameterMm: number;
      benchMotorRpm: number;
      benchSpeedKmh: number;
      benchIndexPct: number;
      bodyWeightGrams: number;
      chassisWeightGrams: number;
      weightGrams: number;
    }
  ) => Promise<void>;
  onCreateCarFromBench: (prefill: {
    rearTireDiameterMm: number;
    pinionTeeth: number;
    gearTeeth: number;
    motorRpm: number;
    benchRollerRpm: number;
    benchRollerDiameterMm: number;
    bodyWeightGrams: number;
    chassisWeightGrams: number;
  }) => void;
}

const CHART_W = 640;
const CHART_H = 220;
const PAD_L = 46;
const PAD_R = 16;
const PAD_T = 16;
const PAD_B = 34;
const MAX_DIST_M = 6;

function toSvgPath(points: AccelCurvePoint[], maxV: number): string {
  if (points.length === 0 || maxV <= 0) return '';
  const innerW = CHART_W - PAD_L - PAD_R;
  const innerH = CHART_H - PAD_T - PAD_B;
  return points
    .map((pt, idx) => {
      const x = PAD_L + (pt.distanceM / MAX_DIST_M) * innerW;
      const y = PAD_T + innerH - (pt.speedMs / maxV) * innerH;
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function BenchCalculator({
  cars,
  defaultRollerDiameterMm,
  onUpdateDefaultRoller,
  onSaveBenchToCar,
  onCreateCarFromBench,
}: BenchCalculatorProps) {
  const { lang, isEn, tEnum } = useLanguage();
  const [selectedCarId, setSelectedCarId] = useState<string>(cars[0]?.id ?? '');
  const [compareCarId, setCompareCarId] = useState<string>(cars[1]?.id ?? '');
  const [rearTireDiameterMm, setRearTireDiameterMm] = useState<number>(
    cars[0]?.rearTireDiameterMm ?? 20.0
  );
  const [pinionTeeth, setPinionTeeth] = useState<number>(cars[0]?.pinionTeeth ?? 11);
  const [gearTeeth, setGearTeeth] = useState<number>(cars[0]?.gearTeeth ?? 36);
  const [factoryMotorRpm, setFactoryMotorRpm] = useState<number>(cars[0]?.motorRpm ?? 21500);
  const [benchRollerRpm, setBenchRollerRpm] = useState<number>(
    cars[0]?.benchRollerRpm || 5143
  );
  const [rollerDiameterMm, setRollerDiameterMm] = useState<number>(
    cars[0]?.benchRollerDiameterMm || defaultRollerDiameterMm || 25
  );
  const [bodyWeightGrams, setBodyWeightGrams] = useState<number>(
    cars[0]?.bodyWeightGrams && cars[0].bodyWeightGrams > 0
      ? cars[0].bodyWeightGrams
      : cars[0]?.weightGrams && cars[0].weightGrams > 0
        ? round(cars[0].weightGrams * 0.25, 1)
        : 20
  );
  const [chassisWeightGrams, setChassisWeightGrams] = useState<number>(
    cars[0]?.chassisWeightGrams && cars[0].chassisWeightGrams > 0
      ? cars[0].chassisWeightGrams
      : cars[0]?.weightGrams && cars[0].weightGrams > 0
        ? round(cars[0].weightGrams * 0.75, 1)
        : 60
  );
  const [motorTorqueGcm, setMotorTorqueGcm] = useState<number>(180);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const carWeightGrams = round(
    Math.max(0, Number(bodyWeightGrams) || 0) + Math.max(0, Number(chassisWeightGrams) || 0),
    1
  );
  const bodySharePct =
    carWeightGrams > 0 ? (Math.max(0, bodyWeightGrams) / carWeightGrams) * 100 : 0;

  const selectedCar = cars.find((c) => c.id === selectedCarId) ?? null;
  const compareCar = cars.find((c) => c.id === compareCarId && c.id !== selectedCarId) ?? null;

  const speedUnit = isEn ? 'km/h' : 'km/u';
  const revUnit = isEn ? 'rev/m' : 'omw/m';

  const handleSelectCar = (carId: string) => {
    setSelectedCarId(carId);
    setSavedNotice(null);
    const car = cars.find((c) => c.id === carId);
    if (car) {
      setRearTireDiameterMm(car.rearTireDiameterMm);
      setPinionTeeth(car.pinionTeeth);
      setGearTeeth(car.gearTeeth);
      setFactoryMotorRpm(car.motorRpm);
      setBenchRollerRpm(car.benchRollerRpm || 0);
      setRollerDiameterMm(car.benchRollerDiameterMm || defaultRollerDiameterMm || 25);
      const hasSplit = (car.bodyWeightGrams ?? 0) + (car.chassisWeightGrams ?? 0) > 0;
      if (hasSplit) {
        setBodyWeightGrams(car.bodyWeightGrams ?? 0);
        setChassisWeightGrams(car.chassisWeightGrams ?? 0);
      } else if (car.weightGrams > 0) {
        setBodyWeightGrams(0);
        setChassisWeightGrams(car.weightGrams);
      } else {
        setBodyWeightGrams(20);
        setChassisWeightGrams(60);
      }
      if (compareCarId === carId) {
        const other = cars.find((c) => c.id !== carId);
        setCompareCarId(other?.id ?? '');
      }
    }
  };

  const calcInput = useMemo(
    () => ({
      rearTireDiameterMm,
      pinionTeeth,
      gearTeeth,
      factoryMotorRpm,
      benchRollerRpm,
      rollerDiameterMm,
      carWeightGrams,
      motorTorqueGcm,
    }),
    [
      rearTireDiameterMm,
      pinionTeeth,
      gearTeeth,
      factoryMotorRpm,
      benchRollerRpm,
      rollerDiameterMm,
      carWeightGrams,
      motorTorqueGcm,
    ]
  );

  const metrics = useMemo(() => calculateBenchMetrics(calcInput), [calcInput]);
  const matrix = useMemo(() => buildGearingMatrix(calcInput), [calcInput]);

  // Formula preview recomputed on language switch
  const formulaPreview = metrics.isBenchValid
    ? `${formatNum(benchRollerRpm, 0, lang)} × ${formatNum(rollerDiameterMm, 1, lang)} / ${formatNum(rearTireDiameterMm, 1, lang)} × ${gearTeeth} / ${pinionTeeth} = ${formatNum(metrics.measuredMotorRpm, 0, lang)} RPM`
    : isEn
      ? 'Enter an H&B Bench wheel/roller RPM to calculate motor RPM'
      : 'Vul een H&B Bench wiel/roller RPM in om de motor-RPM te berekenen';

  // Comparison curves: either another saved car OR -1T / +1T pinion alternatives
  const shorterPinionMetrics = useMemo(() => {
    const p = Math.max(5, Math.round(pinionTeeth) - 1);
    const ratio = gearTeeth / p;
    return calculateBenchMetrics({
      ...calcInput,
      pinionTeeth: p,
      benchRollerRpm: metrics.isBenchValid ? benchRollerRpm * (metrics.gearRatio / ratio) : 0,
    });
  }, [calcInput, pinionTeeth, gearTeeth, benchRollerRpm, metrics.isBenchValid, metrics.gearRatio]);

  const tallerPinionMetrics = useMemo(() => {
    const p = Math.min(30, Math.round(pinionTeeth) + 1);
    const ratio = gearTeeth / p;
    return calculateBenchMetrics({
      ...calcInput,
      pinionTeeth: p,
      benchRollerRpm: metrics.isBenchValid ? benchRollerRpm * (metrics.gearRatio / ratio) : 0,
    });
  }, [calcInput, pinionTeeth, gearTeeth, benchRollerRpm, metrics.isBenchValid, metrics.gearRatio]);

  const compareCarMetrics = useMemo(() => {
    if (!compareCar) return null;
    return calculateBenchMetrics({
      rearTireDiameterMm: compareCar.rearTireDiameterMm,
      pinionTeeth: compareCar.pinionTeeth,
      gearTeeth: compareCar.gearTeeth,
      factoryMotorRpm: compareCar.motorRpm,
      benchRollerRpm: compareCar.benchRollerRpm,
      rollerDiameterMm: compareCar.benchRollerDiameterMm || 25,
      carWeightGrams: compareCar.weightGrams > 0 ? compareCar.weightGrams : 80,
      motorTorqueGcm,
    });
  }, [compareCar, motorTorqueGcm]);

  const curveSeries = useMemo(() => {
    const main = buildAccelerationCurve(metrics.effectiveSpeedMs, metrics.accelMs2, MAX_DIST_M);
    if (compareCar && compareCarMetrics) {
      const other = buildAccelerationCurve(
        compareCarMetrics.effectiveSpeedMs,
        compareCarMetrics.accelMs2,
        MAX_DIST_M
      );
      const maxV = Math.max(metrics.effectiveSpeedMs, compareCarMetrics.effectiveSpeedMs, 1) * 1.1;
      const crossover = findCrossoverDistance(
        metrics.effectiveSpeedMs,
        metrics.accelMs2,
        compareCarMetrics.effectiveSpeedMs,
        compareCarMetrics.accelMs2,
        12
      );
      return {
        maxV,
        crossoverLabel: crossover
          ? isEn
            ? `Crossover between both cars at approx. ${formatNum(crossover, 1, lang)} m`
            : `Inhaalpunt tussen beide auto's na ca. ${formatNum(crossover, 1, lang)} m`
          : null,
        lines: [
          {
            label: selectedCar
              ? `${selectedCar.name} (${pinionTeeth}/${gearTeeth})`
              : `${isEn ? 'Current' : 'Huidig'} (${pinionTeeth}/${gearTeeth})`,
            color: '#C81E24',
            dash: undefined,
            points: main,
            vMax: metrics.effectiveSpeedMs,
            accel: metrics.accelMs2,
          },
          {
            label: `${compareCar.name} (${compareCar.pinionTeeth}/${compareCar.gearTeeth})`,
            color: '#111827',
            dash: '6 4',
            points: other,
            vMax: compareCarMetrics.effectiveSpeedMs,
            accel: compareCarMetrics.accelMs2,
          },
        ],
      };
    }

    const shorter = buildAccelerationCurve(
      shorterPinionMetrics.effectiveSpeedMs,
      shorterPinionMetrics.accelMs2,
      MAX_DIST_M
    );
    const taller = buildAccelerationCurve(
      tallerPinionMetrics.effectiveSpeedMs,
      tallerPinionMetrics.accelMs2,
      MAX_DIST_M
    );
    const maxV =
      Math.max(
        metrics.effectiveSpeedMs,
        shorterPinionMetrics.effectiveSpeedMs,
        tallerPinionMetrics.effectiveSpeedMs,
        1
      ) * 1.1;
    const crossover = findCrossoverDistance(
      metrics.effectiveSpeedMs,
      metrics.accelMs2,
      tallerPinionMetrics.effectiveSpeedMs,
      tallerPinionMetrics.accelMs2,
      12
    );

    return {
      maxV,
      crossoverLabel:
        pinionTeeth < 30 && crossover
          ? isEn
            ? `Pinion ${pinionTeeth + 1}T overtakes ${pinionTeeth}T at approx. ${formatNum(crossover, 1, lang)} m`
            : `Pinion ${pinionTeeth + 1}T haalt ${pinionTeeth}T in na ca. ${formatNum(crossover, 1, lang)} m`
          : null,
      lines: [
        ...(pinionTeeth > 5
          ? [
              {
                label: `${isEn ? 'Shorter' : 'Korter'} (${Math.max(5, Math.round(pinionTeeth) - 1)}/${gearTeeth})`,
                color: '#15803D',
                dash: '5 4',
                points: shorter,
                vMax: shorterPinionMetrics.effectiveSpeedMs,
                accel: shorterPinionMetrics.accelMs2,
              },
            ]
          : []),
        {
          label: `${isEn ? 'Current' : 'Huidig'} (${pinionTeeth}/${gearTeeth})`,
          color: '#C81E24',
          dash: undefined,
          points: main,
          vMax: metrics.effectiveSpeedMs,
          accel: metrics.accelMs2,
        },
        ...(pinionTeeth < 30
          ? [
              {
                label: `${isEn ? 'Taller' : 'Langer'} (${Math.min(30, Math.round(pinionTeeth) + 1)}/${gearTeeth})`,
                color: '#374151',
                dash: '5 4',
                points: taller,
                vMax: tallerPinionMetrics.effectiveSpeedMs,
                accel: tallerPinionMetrics.accelMs2,
              },
            ]
          : []),
      ],
    };
  }, [
    metrics,
    shorterPinionMetrics,
    tallerPinionMetrics,
    compareCar,
    compareCarMetrics,
    selectedCar,
    pinionTeeth,
    gearTeeth,
    isEn,
    lang,
  ]);

  const handleSaveToCar = async () => {
    if (!selectedCar) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      await onSaveBenchToCar(selectedCar, {
        rearTireDiameterMm,
        pinionTeeth,
        gearTeeth,
        motorRpm: factoryMotorRpm,
        benchRollerRpm,
        benchRollerDiameterMm: rollerDiameterMm,
        benchMotorRpm: round(metrics.measuredMotorRpm, 0),
        benchSpeedKmh: round(metrics.measuredSpeedKmh, 2),
        benchIndexPct: round(metrics.indexPct, 1),
        bodyWeightGrams: round(bodyWeightGrams, 1),
        chassisWeightGrams: round(chassisWeightGrams, 1),
        weightGrams: carWeightGrams,
      });
      if (rollerDiameterMm !== defaultRollerDiameterMm) {
        await onUpdateDefaultRoller(rollerDiameterMm);
      }
      setSavedNotice(
        isEn
          ? `Reading saved to ${selectedCar.name}`
          : `Meting opgeslagen bij ${selectedCar.name}`
      );
    } finally {
      setSaving(false);
    }
  };

  const indexColorClass = !metrics.isBenchValid
    ? 'text-[#6B7280]'
    : metrics.indexPct >= 92
      ? 'text-[#15803D]'
      : metrics.indexPct >= 82
        ? 'text-[#B45309]'
        : 'text-[#C81E24]';

  const indexLabel = !metrics.isBenchValid
    ? isEn
      ? 'No bench RPM entered'
      : 'Geen bench RPM ingevuld'
    : metrics.indexPct >= 92
      ? isEn
        ? 'Excellent efficiency'
        : 'Uitstekende efficiëntie'
      : metrics.indexPct >= 82
        ? isEn
          ? 'Normal loss / light drag'
          : 'Normaal verlies / lichte weerstand'
        : isEn
          ? 'Notably low — check slip, bearings, or mesh'
          : 'Opvallend laag — controleer slip, lagers of mesh';

  const indexBarPct = metrics.isBenchValid
    ? Math.min(100, Math.max(0, (metrics.indexPct / 120) * 100))
    : 0;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => curveSeries.maxV * f);
  const innerW = CHART_W - PAD_L - PAD_R;
  const innerH = CHART_H - PAD_T - PAD_B;

  return (
    <div className="space-y-8">
      {/* Header & Quick Car Selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            {isEn
              ? 'H&B Bench Speed & RPM Calculator'
              : 'H&B Bench Snelheids- & RPM-Calculator'}
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            {isEn
              ? 'Calculate motor RPM, speed in km/h and m/s, index, and acceleration profile per gear ratio.'
              : 'Bereken motor-RPM, snelheid in km/u én m/s, index en het acceleratieprofiel per gear ratio.'}
          </p>
        </div>

        {cars.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="bench-car-select"
              className="text-xs font-medium text-[#4B5563] whitespace-nowrap"
            >
              {isEn ? 'Load car:' : 'Auto laden:'}
            </label>
            <select
              id="bench-car-select"
              value={selectedCarId}
              onChange={(e) => handleSelectCar(e.target.value)}
              className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
            >
              <option value="">{isEn ? 'Free calculation' : 'Vrije berekening'}</option>
              {cars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.brand} — {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main 2-column Calculator Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Inputs */}
        <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E4E7EC]">
            <SlidersHorizontal className="w-4 h-4 text-[#C81E24]" />
            <h2 className="text-sm font-semibold text-[#111827]">
              {isEn ? 'Input values' : 'Invoergegevens'}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="rear-tire"
                className="block text-xs font-medium text-[#4B5563] mb-1.5"
              >
                {isEn ? 'Rear tire Ø (mm)' : 'Achterband Ø (mm)'}
              </label>
              <input
                id="rear-tire"
                type="number"
                step="0.1"
                min="10"
                max="35"
                value={rearTireDiameterMm}
                onChange={(e) => setRearTireDiameterMm(Number(e.target.value))}
                className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
              />
            </div>

            <div>
              <label
                htmlFor="roller-diam"
                className="block text-xs font-medium text-[#4B5563] mb-1.5"
              >
                {isEn ? 'Bench roller Ø (mm)' : 'Bench roller Ø (mm)'}
              </label>
              <input
                id="roller-diam"
                type="number"
                step="0.5"
                min="5"
                max="100"
                value={rollerDiameterMm}
                onChange={(e) => setRollerDiameterMm(Number(e.target.value))}
                className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
              />
            </div>

            <div>
              <label htmlFor="pinion" className="block text-xs font-medium text-[#4B5563] mb-1.5">
                {isEn ? 'Pinion (teeth)' : 'Pinion (tanden)'}
              </label>
              <input
                id="pinion"
                type="number"
                step="1"
                min="5"
                max="30"
                value={pinionTeeth}
                onChange={(e) => setPinionTeeth(Number(e.target.value))}
                className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
              />
            </div>

            <div>
              <label htmlFor="gear" className="block text-xs font-medium text-[#4B5563] mb-1.5">
                {isEn ? 'Spur / Crown gear (teeth)' : 'Tandwiel / Gear (tanden)'}
              </label>
              <input
                id="gear"
                type="number"
                step="1"
                min="15"
                max="60"
                value={gearTeeth}
                onChange={(e) => setGearTeeth(Number(e.target.value))}
                className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="factory-rpm"
              className="block text-xs font-medium text-[#4B5563] mb-1.5"
            >
              {isEn ? 'Rated motor RPM (factory)' : 'Opgegeven motor RPM (fabriek)'}
            </label>
            <input
              id="factory-rpm"
              type="number"
              step="100"
              min="1000"
              max="80000"
              value={factoryMotorRpm}
              onChange={(e) => setFactoryMotorRpm(Number(e.target.value))}
              className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {COMMON_RPM_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFactoryMotorRpm(preset)}
                  className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                    factoryMotorRpm === preset
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-[#F9FAFB] text-[#4B5563] border-[#E4E7EC] hover:border-[#9CA3AF]'
                  }`}
                >
                  {formatNum(preset / 1000, preset % 1000 === 0 ? 0 : 1)}k
                </button>
              ))}
            </div>
          </div>

          {/* Body + Chassis Weight & Torque */}
          <div className="space-y-3 pt-3 border-t border-[#E4E7EC]">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="body-weight-calc"
                  className="block text-xs font-medium text-[#4B5563] mb-1.5"
                >
                  {isEn ? 'Body weight (g)' : 'Body gewicht (g)'}
                </label>
                <input
                  id="body-weight-calc"
                  type="number"
                  step="0.5"
                  min="0"
                  max="300"
                  value={bodyWeightGrams}
                  onChange={(e) => setBodyWeightGrams(Number(e.target.value))}
                  className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
                />
              </div>
              <div>
                <label
                  htmlFor="chassis-weight-calc"
                  className="block text-xs font-medium text-[#4B5563] mb-1.5"
                >
                  {isEn ? 'Chassis weight (g)' : 'Chassis gewicht (g)'}
                </label>
                <input
                  id="chassis-weight-calc"
                  type="number"
                  step="0.5"
                  min="0"
                  max="300"
                  value={chassisWeightGrams}
                  onChange={(e) => setChassisWeightGrams(Number(e.target.value))}
                  className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 items-end">
              <div className="bg-[#F9FAFB] border border-[#E4E7EC] rounded-lg px-3 py-2">
                <p className="text-[11px] text-[#6B7280]">
                  {isEn ? 'Total car weight' : 'Totaal autogewicht'}
                </p>
                <p className="font-mono tabular-nums text-sm font-semibold text-[#111827]">
                  {formatNum(carWeightGrams, 1)} g
                  {carWeightGrams > 0 && (
                    <span className="font-normal text-[11px] text-[#6B7280] ml-1.5">
                      ({formatNum(bodySharePct, 0)}% body)
                    </span>
                  )}
                </p>
              </div>
              <div>
                <label
                  htmlFor="motor-torque"
                  className="block text-xs font-medium text-[#4B5563] mb-1.5"
                >
                  {isEn ? 'Torque estimate (g·cm)' : 'Koppel schatting (g·cm)'}
                </label>
                <input
                  id="motor-torque"
                  type="number"
                  step="5"
                  min="50"
                  max="400"
                  value={motorTorqueGcm}
                  onChange={(e) => setMotorTorqueGcm(Number(e.target.value))}
                  className="w-full h-10 rounded-lg border border-[#D0D5DD] px-3 font-mono tabular-nums text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/25 focus:border-[#C81E24]"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E4E7EC]">
            <label
              htmlFor="bench-rpm"
              className="block text-xs font-semibold text-[#111827] mb-1.5"
            >
              {isEn
                ? 'H&B Bench reading — Roller/Wheel RPM'
                : 'H&B Bench uitkomst — Roller/Wiel RPM'}
            </label>
            <input
              id="bench-rpm"
              type="number"
              step="1"
              min="0"
              max="40000"
              placeholder={isEn ? 'E.g. 5143' : 'Bijv. 5143'}
              value={benchRollerRpm || ''}
              onChange={(e) => setBenchRollerRpm(Number(e.target.value))}
              className="w-full h-12 rounded-lg border border-[#111827] bg-[#F9FAFB] px-3.5 font-mono tabular-nums text-lg font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#C81E24]/30 focus:border-[#C81E24]"
            />
            <p className="text-xs text-[#6B7280] mt-2 leading-relaxed">
              {isEn ? 'Formula:' : 'Formule:'}{' '}
              <span className="font-mono text-[#111827]">
                {isEn
                  ? 'Bench RPM × roller Ø ÷ rear tire Ø × gear ÷ pinion'
                  : 'Bench RPM × Ø roller ÷ Ø achterband × gear ÷ pinion'}
              </span>
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            {selectedCar ? (
              <button
                type="button"
                onClick={handleSaveToCar}
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {saving
                  ? isEn
                    ? 'Saving...'
                    : 'Opslaan...'
                  : isEn
                    ? `Save to ${selectedCar.name}`
                    : `Opslaan bij ${selectedCar.name}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onCreateCarFromBench({
                    rearTireDiameterMm,
                    pinionTeeth,
                    gearTeeth,
                    motorRpm: factoryMotorRpm,
                    benchRollerRpm,
                    benchRollerDiameterMm: rollerDiameterMm,
                    bodyWeightGrams: round(bodyWeightGrams, 1),
                    chassisWeightGrams: round(chassisWeightGrams, 1),
                  })
                }
                className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>{isEn ? 'Save as new car' : 'Opslaan als nieuwe auto'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
          {savedNotice && (
            <p className="text-xs font-medium text-[#15803D] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              {savedNotice}
            </p>
          )}
        </section>

        {/* Right: Results */}
        <section className="lg:col-span-7 space-y-6">
          {/* Primary Readout Surface */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-[#E4E7EC]">
              <div>
                <p className="text-xs font-medium text-[#6B7280] mb-1">
                  {isEn
                    ? 'Measured Motor RPM (H&B Bench)'
                    : 'Werkelijke Motor-RPM (H&B Bench)'}
                </p>
                <p className="text-4xl font-bold font-mono tabular-nums text-[#111827]">
                  {metrics.isBenchValid ? formatNum(metrics.measuredMotorRpm, 0) : '—'}
                  <span className="text-base font-medium text-[#6B7280] ml-1.5">RPM</span>
                </p>
                <p className="text-xs font-mono tabular-nums text-[#4B5563] mt-2">
                  {metrics.isBenchValid
                    ? `${metrics.rpmDiff >= 0 ? '+' : '−'}${formatNum(Math.abs(metrics.rpmDiff), 0)} RPM ${isEn ? 'vs. rated' : 't.o.v. opgave'}`
                    : isEn
                      ? 'Enter Bench RPM'
                      : 'Vul Bench RPM in'}
                </p>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-medium text-[#6B7280] mb-1">
                  {isEn ? 'Index vs. theoretical' : 'Index t.o.v. theorie'}
                </p>
                <p className={`text-4xl font-bold font-mono tabular-nums ${indexColorClass}`}>
                  {metrics.isBenchValid ? `${formatNum(metrics.indexPct, 1)}%` : '—'}
                </p>
                <p className={`text-xs font-medium mt-2 ${indexColorClass}`}>{indexLabel}</p>
              </div>
            </div>

            {/* Clean horizontal efficiency gauge */}
            <div className="py-5 border-b border-[#E4E7EC]">
              <div className="flex items-center justify-between text-xs text-[#6B7280] font-mono tabular-nums mb-2">
                <span>0%</span>
                <span>{isEn ? '82% floor' : '82% grens'}</span>
                <span>{isEn ? '100% rated' : '100% fabriek'}</span>
                <span>120%</span>
              </div>
              <div className="relative h-2.5 bg-[#E5E7EB] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    !metrics.isBenchValid
                      ? 'bg-[#9CA3AF]'
                      : metrics.indexPct >= 92
                        ? 'bg-[#15803D]'
                        : metrics.indexPct >= 82
                          ? 'bg-[#B45309]'
                          : 'bg-[#C81E24]'
                  }`}
                  style={{ width: `${indexBarPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#111827]/70"
                  style={{ left: `${(100 / 120) * 100}%` }}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-3 text-xs font-mono tabular-nums text-[#4B5563]">
                {formulaPreview}
              </p>
            </div>

            {/* Secondary Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5 pt-6 pb-6 border-b border-[#E4E7EC]">
              <div>
                <p className="text-xs text-[#6B7280] mb-1">
                  {isEn ? 'Theoretical speed' : 'Theoretische snelheid'}
                </p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#111827]">
                  {formatNum(metrics.theoreticalSpeedMs, 2)} m/s
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                  {formatNum(metrics.theoreticalSpeedKmh, 2)} {speedUnit} ·{' '}
                  {formatNum(metrics.theoreticalScaleSpeedKmh, 0)} (1:32)
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">
                  {isEn ? 'H&B Measured' : 'H&B Gemeten'}
                </p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#111827]">
                  {metrics.isBenchValid ? `${formatNum(metrics.measuredSpeedMs, 2)} m/s` : '—'}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                  {metrics.isBenchValid
                    ? `${formatNum(metrics.measuredSpeedKmh, 2)} ${speedUnit} · ${metrics.speedDiffMs >= 0 ? '+' : '−'}${formatNum(Math.abs(metrics.speedDiffMs), 2)} m/s`
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">
                  {isEn ? 'Gear ratio' : 'Overbrenging'}
                </p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#111827]">
                  {formatNum(metrics.gearRatio, 2)} : 1
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                  {isEn ? 'Wheel' : 'Wiel'} {formatNum(metrics.theoreticalWheelRpm, 0)} RPM
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Rollout</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#111827]">
                  {formatNum(metrics.rolloutMmPerRev, 2)} mm
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                  {isEn ? 'Circumf.' : 'Omtrek'} {formatNum(metrics.wheelCircumferenceMm, 1)} mm
                </p>
              </div>
            </div>

            {/* Acceleration & Sprint Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 pt-5">
              <div>
                <p className="text-xs text-[#6B7280] mb-1">
                  {isEn ? 'Acceleration (est.)' : 'Acceleratie (indicatief)'}
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#C81E24]">
                  {formatNum(metrics.accelMs2, 1)} m/s²
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  {formatNum(metrics.accelMs2 / 9.81, 2)} G{' '}
                  {isEn ? 'launch force' : 'startkracht'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">
                  {isEn ? 'Drive leverage' : 'Trekkracht-hefboom'}
                </p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#111827]">
                  {formatNum(metrics.revsPerMeter, 1)}
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  {isEn ? 'motor rev per meter' : 'motoromw. per meter'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Sprint 0–3 m / 0–5 m</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#111827]">
                  {formatNum(metrics.timeTo3mSec, 2)} s
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                  5 m: {formatNum(metrics.timeTo5mSec, 2)} s · 80%:{' '}
                  {formatNum(metrics.timeTo80PctSec, 2)} s
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">
                  {isEn ? 'Track character' : 'Baankarakter'}
                </p>
                <p className="text-sm font-semibold text-[#111827] leading-snug mt-0.5">
                  {tEnum(metrics.trackCharacter)}
                </p>
                <p className="text-[11px] text-[#6B7280] mt-0.5">
                  {metrics.revsPerMeter >= 52
                    ? isEn
                      ? 'Strong torque & braking'
                      : 'Veel koppel & motorrem'
                    : metrics.revsPerMeter <= 41
                      ? isEn
                        ? 'High top speed'
                        : 'Hoge topsnelheid'
                      : isEn
                        ? 'Balanced punch & top speed'
                        : 'Balans trekkracht & top'}
                </p>
              </div>
            </div>
          </div>

          {/* Acceleration Curve SVG Chart */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">
                  {isEn
                    ? 'Acceleration curve (0 – 6 meters)'
                    : 'Acceleratiecurve (0 – 6 meter)'}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {isEn
                    ? 'Compare how speed (m/s) builds on a short straight versus a long straight.'
                    : 'Vergelijk hoe snelheid (m/s) opbouwt op een kort recht stuk versus een lang recht stuk.'}
                </p>
              </div>
              {cars.length >= 2 && (
                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor="curve-compare"
                    className="text-[11px] text-[#6B7280] whitespace-nowrap"
                  >
                    {isEn ? 'Compare with:' : 'Vergelijk met:'}
                  </label>
                  <select
                    id="curve-compare"
                    value={compareCar ? compareCar.id : ''}
                    onChange={(e) => setCompareCarId(e.target.value)}
                    className="h-8 rounded-lg border border-[#D0D5DD] bg-white px-2.5 text-xs text-[#111827]"
                  >
                    <option value="">{isEn ? '±1 tooth pinion' : '±1 tand pinion'}</option>
                    {cars
                      .filter((c) => c.id !== selectedCarId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.pinionTeeth}/{c.gearTeeth})
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                className="w-full h-auto min-w-[420px]"
                role="img"
                aria-label={
                  isEn
                    ? 'Acceleration curve in meters per second over 6 meters'
                    : 'Acceleratiecurve in meter per seconde over 6 meter'
                }
              >
                {yTicks.map((val, idx) => {
                  const y = PAD_T + innerH - (val / curveSeries.maxV) * innerH;
                  return (
                    <g key={idx}>
                      <line
                        x1={PAD_L}
                        y1={y}
                        x2={CHART_W - PAD_R}
                        y2={y}
                        stroke="#E4E7EC"
                        strokeWidth={1}
                      />
                      <text
                        x={PAD_L - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-[#6B7280] text-[10px]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatNum(val, 1)}
                      </text>
                    </g>
                  );
                })}

                {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                  const x = PAD_L + (d / MAX_DIST_M) * innerW;
                  return (
                    <g key={d}>
                      <line
                        x1={x}
                        y1={PAD_T}
                        x2={x}
                        y2={PAD_T + innerH}
                        stroke="#F3F4F6"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={CHART_H - 12}
                        textAnchor="middle"
                        className="fill-[#6B7280] text-[10px]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {d} m
                      </text>
                    </g>
                  );
                })}

                <text
                  x={12}
                  y={PAD_T + innerH / 2}
                  transform={`rotate(-90, 12, ${PAD_T + innerH / 2})`}
                  textAnchor="middle"
                  className="fill-[#6B7280] text-[10px]"
                >
                  m/s
                </text>

                {curveSeries.lines.map((line) => (
                  <path
                    key={line.label}
                    d={toSvgPath(line.points, curveSeries.maxV)}
                    fill="none"
                    stroke={line.color}
                    strokeWidth={line.dash ? 2 : 2.75}
                    strokeDasharray={line.dash}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E4E7EC]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                {curveSeries.lines.map((line) => (
                  <div key={line.label} className="inline-flex items-center gap-2">
                    <span
                      className="inline-block w-4 h-0.5 rounded"
                      style={{ backgroundColor: line.color }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[#111827]">{line.label}</span>
                    <span className="font-mono tabular-nums text-[#6B7280]">
                      {formatNum(line.vMax, 2)} m/s · {formatNum(line.accel, 1)} m/s²
                    </span>
                  </div>
                ))}
              </div>
              {curveSeries.crossoverLabel && (
                <p className="text-xs font-medium text-[#4B5563]">{curveSeries.crossoverLabel}</p>
              )}
            </div>
            <p className="text-[11px] text-[#6B7280]">
              {isEn
                ? `Acceleration is an estimated comparison value based on gearing, tire diameter, weight (${formatNum(carWeightGrams, 0)} g), torque (${formatNum(motorTorqueGcm, 0)} g·cm), and H&B index.`
                : `Acceleratie is een berekende vergelijkingswaarde op basis van overbrenging, banddiameter, gewicht (${formatNum(carWeightGrams, 0)} g), koppel (${formatNum(motorTorqueGcm, 0)} g·cm) en H&B index.`}
            </p>
          </div>

          {/* Gearing Matrix */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">
                  {isEn
                    ? 'Gear & Pinion Ratio Matrix'
                    : 'Tandwiel- & Pinion Verhoudingsmatrix'}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {isEn
                    ? `Click any combination to recalculate speed (m/s & ${speedUnit}) and acceleration (m/s²).`
                    : 'Klik op een combinatie om direct snelheid (m/s & km/u) en acceleratie (m/s²) door te rekenen.'}
                </p>
              </div>
              <span className="text-xs text-[#6B7280] font-mono tabular-nums">
                {metrics.isBenchValid
                  ? isEn
                    ? 'With H&B index'
                    : 'Met H&B index'
                  : isEn
                    ? 'Theoretical'
                    : 'Theoretisch'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC]">
                    <th className="py-2.5 px-4 text-left text-xs font-medium text-[#6B7280]">
                      Gear \ Pinion
                    </th>
                    {matrix.pinions.map((p) => (
                      <th
                        key={p}
                        className="py-2.5 px-4 text-right text-xs font-mono font-semibold text-[#111827]"
                      >
                        {p}T
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.rows.map((row, rIdx) => (
                    <tr
                      key={matrix.gears[rIdx]}
                      className="border-b border-[#E4E7EC] last:border-b-0"
                    >
                      <td className="py-2.5 px-4 text-xs font-mono font-semibold text-[#111827] bg-[#F9FAFB]">
                        {matrix.gears[rIdx]}T
                      </td>
                      {row.map((cell) => (
                        <td key={`${cell.gear}-${cell.pinion}`} className="p-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setPinionTeeth(cell.pinion);
                              setGearTeeth(cell.gear);
                            }}
                            className={`w-full rounded-lg px-3 py-2 text-right transition-colors cursor-pointer ${
                              cell.isCurrent
                                ? 'bg-[#FEF2F2] ring-1 ring-[#C81E24] text-[#111827]'
                                : 'hover:bg-[#F4F5F7] text-[#111827]'
                            }`}
                          >
                            <div className="font-mono tabular-nums text-xs font-semibold">
                              {formatNum(
                                metrics.isBenchValid ? cell.estimatedBenchSpeedMs : cell.speedMs,
                                2
                              )}{' '}
                              m/s
                              <span className="font-normal text-[#6B7280] ml-1.5">
                                (
                                {formatNum(
                                  metrics.isBenchValid
                                    ? cell.estimatedBenchSpeedKmh
                                    : cell.speedKmh,
                                  1
                                )}{' '}
                                {speedUnit})
                              </span>
                            </div>
                            <div className="font-mono tabular-nums text-[11px] text-[#6B7280]">
                              {formatNum(cell.accelMs2, 1)} m/s² · {formatNum(cell.revsPerMeter, 1)}{' '}
                              {revUnit} · {formatNum(cell.rollout, 1)} mm
                            </div>
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
