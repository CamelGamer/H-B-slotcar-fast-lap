import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Info,
  Ruler,
  Stethoscope,
  Wrench,
} from 'lucide-react';
import {
  FIA_GT3_MODELS,
  GT3_TRACK_FILTERS,
  SETUP_DIAGNOSES,
  WORKBENCH_CHECKLIST,
  formatLayoutLabel,
  type Gt3TrackFilterId,
} from '../data/gt3GuideData';
import {
  COG_RACE_WIDTH_MM,
  COG_TEST_WIDTH_MM,
  calculateCogFromAngle,
  calculateMaxCornerG,
  calculateTiltAngleFromCog,
  formatNum,
} from '../utils/calculations';
import { useLanguage } from '../utils/i18n';

type GuideTab = 'cog' | 'gt3' | 'diagnosis';
type CogInputMode = 'direct' | 'angle';

export function SetupGuideSection() {
  const { lang, isEn } = useLanguage();
  const [activeTab, setActiveTab] = useState<GuideTab>('cog');

  // Module 1: CoG & Tilt Threshold Calculator state
  const [cogMode, setCogMode] = useState<CogInputMode>('direct');
  const [directCogMm, setDirectCogMm] = useState<number>(11.0);
  const [tiltAngleDeg, setTiltAngleDeg] = useState<number>(71.6);

  // Module 2: FIA GT3 Matchmaker state
  const [gt3Filter, setGt3Filter] = useState<Gt3TrackFilterId>('all');

  // Module 3: Setup Diagnosis & Collapsible Workbench Checklist state
  const [selectedDiagnosisId, setSelectedDiagnosisId] = useState<string>(SETUP_DIAGNOSES[0].id);
  const [checklistOpen, setChecklistOpen] = useState<boolean>(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const cogResult = useMemo(() => {
    const hMm =
      cogMode === 'direct'
        ? Math.max(1, Number(directCogMm) || 1)
        : calculateCogFromAngle(Number(tiltAngleDeg) || 70, COG_TEST_WIDTH_MM);
    const equivAngleDeg =
      cogMode === 'angle'
        ? Math.min(88, Math.max(10, Number(tiltAngleDeg) || 70))
        : calculateTiltAngleFromCog(hMm, COG_TEST_WIDTH_MM);
    const maxG = calculateMaxCornerG(hMm, COG_RACE_WIDTH_MM);

    let zone: 'ninco_low' | 'ninco_ideal' | 'hybrid' | 'policar_ideal' | 'high_tip' = 'hybrid';
    if (hMm < 10.2) zone = 'ninco_low';
    else if (hMm <= 12.6) zone = 'ninco_ideal';
    else if (hMm < 14.0) zone = 'hybrid';
    else if (hMm <= 16.5) zone = 'policar_ideal';
    else zone = 'high_tip';

    return { hMm, equivAngleDeg, maxG, zone };
  }, [cogMode, directCogMm, tiltAngleDeg]);

  const activeFilterObj =
    GT3_TRACK_FILTERS.find((f) => f.id === gt3Filter) ?? GT3_TRACK_FILTERS[0];

  const filteredGt3 = useMemo(() => {
    if (gt3Filter === 'all') return FIA_GT3_MODELS;
    return FIA_GT3_MODELS.filter(
      (m) => m.factor >= activeFilterObj.minFactor - 0.0001 && m.factor <= activeFilterObj.maxFactor + 0.0001
    );
  }, [gt3Filter, activeFilterObj]);

  const selectedDiagnosis =
    SETUP_DIAGNOSES.find((d) => d.id === selectedDiagnosisId) ?? SETUP_DIAGNOSES[0];

  const completedCount = WORKBENCH_CHECKLIST.filter((c) => checkedIds[c.id]).length;

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Marker position along 8 mm – 18 mm scale bar
  const gaugePct = Math.min(100, Math.max(0, ((cogResult.hMm - 8) / (18 - 8)) * 100));

  // SVG schematic math (subtle visual tilt capped cleanly inside viewBox)
  const visualTiltDeg = Math.min(16, Math.max(4, (90 - cogResult.equivAngleDeg) * 0.55));
  const cogDisplayH = Math.min(58, Math.max(24, cogResult.hMm * 3.1));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="pb-6 border-b border-[#E4E7EC]">
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
          {isEn ? 'Setup Guide (1/32 GT3 Non-Magnet)' : 'Afstel-gids (1/32 GT3 Non-Magnet)'}
        </h1>
        <p className="text-sm text-[#4B5563] mt-1 max-w-2xl">
          {isEn
            ? 'Advanced center-of-gravity physics, FIA GT3 guide lead matching at 63 mm race width, and step-by-step trackside troubleshooting.'
            : 'Geavanceerde zwaartepunt-berekening, FIA GT3 guide-lead matchmaker op 63 mm racebreedte en directe baandiagnose.'}
        </p>
      </div>

      {/* 3 Interactive Module Tabs */}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label={isEn ? 'Setup guide modules' : 'Afstel-gids modules'}
      >
        {(
          [
            {
              id: 'cog' as GuideTab,
              icon: Compass,
              labelNl: 'Zwaartepunt (h) & Kantelgrens',
              labelEn: 'Center of Gravity & Rollover',
            },
            {
              id: 'gt3' as GuideTab,
              icon: Ruler,
              labelNl: 'FIA GT3 Guide Lead Matchmaker',
              labelEn: 'FIA GT3 Guide Lead Matchmaker',
            },
            {
              id: 'diagnosis' as GuideTab,
              icon: Stethoscope,
              labelNl: 'Setup-Diagnose & Checklist',
              labelEn: 'Setup Diagnosis & Checklist',
            },
          ]
        ).map(({ id, icon: Icon, labelNl, labelEn }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#374151] border-[#D0D5DD] hover:bg-[#F9FAFB] hover:text-[#111827]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{isEn ? labelEn : labelNl}</span>
            </button>
          );
        })}
      </div>

      {/* MODULE 1: CoG (h) & Tilt Threshold Calculator */}
      {activeTab === 'cog' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                {isEn
                  ? 'CoG Height (h) at 66 mm Test Width'
                  : 'Zwaartepunt (h) bij 66 mm Testbreedte'}
              </h2>
              <p className="text-xs text-[#6B7280] mt-1">
                {isEn
                  ? 'Choose direct measurement on a knife edge or tilt-table angle (θ).'
                  : 'Kies voor directe meting op een scherpe rand of de hellingproef kantelhoek (θ).'}
              </p>
            </div>

            <div className="inline-flex w-full p-1 bg-[#F3F4F6] rounded-lg">
              <button
                type="button"
                onClick={() => setCogMode('direct')}
                className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  cogMode === 'direct'
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {isEn ? 'a) Direct (mm)' : 'a) Directe meting (mm)'}
              </button>
              <button
                type="button"
                onClick={() => setCogMode('angle')}
                className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  cogMode === 'angle'
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {isEn ? 'b) Tilt angle (θ°)' : 'b) Hellingproef (θ°)'}
              </button>
            </div>

            {cogMode === 'direct' ? (
              <div className="space-y-3">
                <label
                  htmlFor="cog-direct-mm"
                  className="block text-xs font-medium text-[#374151]"
                >
                  {isEn
                    ? 'Measured CoG height h on knife edge (mm)'
                    : 'Gemeten zwaartepunthoogte h op scherpe rand (mm)'}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="cog-direct-mm"
                    type="number"
                    min="5"
                    max="25"
                    step="0.1"
                    value={directCogMm}
                    onChange={(e) => setDirectCogMm(Number(e.target.value))}
                    className="w-28 h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                  />
                  <input
                    type="range"
                    min="7"
                    max="20"
                    step="0.1"
                    value={Math.min(20, Math.max(7, Number(directCogMm) || 11))}
                    onChange={(e) => setDirectCogMm(Number(e.target.value))}
                    aria-label={isEn ? 'CoG height slider' : 'Zwaartepunt schuifregelaar'}
                    className="flex-1 accent-[#C81E24]"
                  />
                </div>
                <p className="text-[11px] text-[#6B7280] font-mono tabular-nums">
                  {isEn ? 'Equivalent tilt angle at 66 mm:' : 'Overeenkomstige kantelhoek bij 66 mm:'}{' '}
                  <strong className="text-[#111827]">{formatNum(cogResult.equivAngleDeg, 1, lang)}°</strong>
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <label
                  htmlFor="cog-angle-deg"
                  className="block text-xs font-medium text-[#374151]"
                >
                  {isEn
                    ? 'Tip-over tilt angle θ at 66 mm test width (°)'
                    : 'Kantelhoek θ bij 66 mm testbreedte (°)'}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="cog-angle-deg"
                    type="number"
                    min="40"
                    max="85"
                    step="0.1"
                    value={tiltAngleDeg}
                    onChange={(e) => setTiltAngleDeg(Number(e.target.value))}
                    className="w-28 h-10 rounded-lg border border-[#D0D5DD] px-3 text-sm font-mono tabular-nums"
                  />
                  <input
                    type="range"
                    min="55"
                    max="82"
                    step="0.1"
                    value={Math.min(82, Math.max(55, Number(tiltAngleDeg) || 71.6))}
                    onChange={(e) => setTiltAngleDeg(Number(e.target.value))}
                    aria-label={isEn ? 'Tilt angle slider' : 'Kantelhoek schuifregelaar'}
                    className="flex-1 accent-[#C81E24]"
                  />
                </div>
                <p className="text-[11px] text-[#6B7280] font-mono tabular-nums">
                  h = 33,0 / tan({formatNum(Number(tiltAngleDeg) || 0, 1, lang)}°) ={' '}
                  <strong className="text-[#111827]">{formatNum(cogResult.hMm, 2, lang)} mm</strong>
                </p>
              </div>
            )}

            <div className="rounded-lg bg-[#F9FAFB] border border-[#E4E7EC] p-3.5 text-[11px] text-[#4B5563] space-y-1">
              <p className="font-semibold text-[#111827]">
                {isEn ? 'Formulas used' : 'Gebruikte formules'}
              </p>
              <p className="font-mono tabular-nums">
                h = 33,0 / tan(θ) &nbsp;·&nbsp; ({isEn ? '66 mm test width' : '66 mm testbreedte'})
              </p>
              <p className="font-mono tabular-nums">
                {isEn ? 'Max G = 63 / (2 × h)' : 'Max. G-kracht = 63 / (2 × h)'} &nbsp;·&nbsp; (
                {isEn ? '63 mm race width' : '63 mm racebreedte'})
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            {/* Key Metric Readout */}
            <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#F9FAFB] border border-[#E4E7EC] p-4">
                  <p className="text-[11px] font-medium text-[#6B7280]">
                    {isEn ? 'CoG Height (h)' : 'Zwaartepunt (h)'}
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#111827] mt-1">
                    {formatNum(cogResult.hMm, 2, lang)} mm
                  </p>
                </div>
                <div className="rounded-xl bg-[#111827] text-white p-4">
                  <p className="text-[11px] font-medium text-[#D1D5DB]">
                    {isEn ? 'Max Cornering Force (63 mm)' : 'Max. G-kracht (63 mm)'}
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                    {formatNum(cogResult.maxG, 2, lang)} G
                  </p>
                </div>
                <div className="rounded-xl bg-[#F9FAFB] border border-[#E4E7EC] p-4">
                  <p className="text-[11px] font-medium text-[#6B7280]">
                    {isEn ? 'Tilt Threshold (θ @ 66 mm)' : 'Kantelgrens (θ @ 66 mm)'}
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#111827] mt-1">
                    {formatNum(cogResult.equivAngleDeg, 1, lang)}°
                  </p>
                </div>
              </div>

              {/* Scale Gauge: Ninco vs Policar zones */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-[11px] text-[#6B7280] font-mono tabular-nums">
                  <span>8 mm</span>
                  <span className="text-[#15803D] font-sans font-semibold">
                    Ninco (10,5–11,5 mm / 2,5–2,8 G)
                  </span>
                  <span className="text-[#B45309] font-sans font-semibold">
                    Policar (~15 mm / ~1,95 G)
                  </span>
                  <span>18 mm</span>
                </div>
                <div className="relative h-3 rounded-full bg-[#E5E7EB] overflow-hidden">
                  {/* Ninco zone 10.5 - 11.5 (25% - 35%) */}
                  <div
                    className="absolute top-0 bottom-0 bg-[#15803D]/30 border-x border-[#15803D]/60"
                    style={{ left: '25%', width: '10%' }}
                  />
                  {/* Policar zone 14.0 - 16.0 (60% - 80%) */}
                  <div
                    className="absolute top-0 bottom-0 bg-[#B45309]/25 border-x border-[#B45309]/60"
                    style={{ left: '60%', width: '20%' }}
                  />
                  {/* Active marker */}
                  <div
                    className="absolute top-0 bottom-0 w-1.5 -ml-[3px] bg-[#C81E24] rounded-full"
                    style={{ left: `${gaugePct}%` }}
                  />
                </div>
              </div>

              {/* Surface-specific Verdict */}
              <div
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  cogResult.zone === 'ninco_ideal' || cogResult.zone === 'ninco_low'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                    : cogResult.zone === 'policar_ideal'
                      ? 'bg-[#FFFBEB] border-[#FDE68A]'
                      : cogResult.zone === 'high_tip'
                        ? 'bg-[#FEF2F2] border-[#FECACA]'
                        : 'bg-[#F9FAFB] border-[#E4E7EC]'
                }`}
              >
                {cogResult.zone === 'ninco_ideal' || cogResult.zone === 'ninco_low' ? (
                  <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                ) : cogResult.zone === 'high_tip' ? (
                  <AlertTriangle className="w-5 h-5 text-[#C81E24] shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#111827]">
                    {cogResult.zone === 'ninco_low'
                      ? isEn
                        ? 'Ultra-low CoG — extreme grip-roll resistance'
                        : 'Extreem laag zwaartepunt — maximale kantelweerstand'
                      : cogResult.zone === 'ninco_ideal'
                        ? isEn
                          ? 'Ideal for high-grip Ninco (~10.5–11.5 mm / 2.5–2.8 G)'
                          : 'Ideaal voor Ninco (~10,5–11,5 mm / 2,5–2,8 G)'
                        : cogResult.zone === 'policar_ideal'
                          ? isEn
                            ? 'Right in the Policar drift zone (~15 mm / ~1.95 G)'
                            : 'Precies in de Policar driftgrens (~15 mm / ~1,95 G)'
                          : cogResult.zone === 'high_tip'
                            ? isEn
                              ? 'High CoG — rollover risk on grippy surfaces'
                              : 'Hoog zwaartepunt — risico op omrollen op gripvol wegdek'
                            : isEn
                              ? 'Balanced hybrid zone between Ninco and Policar'
                              : 'Tussengebied tussen Ninco en Policar'}
                  </p>
                  <p className="text-xs text-[#4B5563] leading-relaxed">
                    {cogResult.zone === 'ninco_low'
                      ? isEn
                        ? 'Very planted on high-grip Ninco tracks. If the car slides unpredictably on smoother Policar, raise ballast slightly or keep mass centered.'
                        : 'Zeer stabiel op gripvol Ninco. Mocht de auto op gladder Policar nerveus aanvoelen, verplaats dan lood iets centraler naar de hartlijn.'
                      : cogResult.zone === 'ninco_ideal'
                        ? isEn
                          ? 'Your car sits right where non-magnet GT3 cars resist tip-over best on Ninco. Pair with side-wing chassis ballast and ~38% / 62% balance.'
                          : 'Ideaal voor non-magnet GT3-wagens op gripvolle Ninco-banen. Combineer met lood op de zijvleugels van het hoofdchassis en ~38% / 62% balans.'
                        : cogResult.zone === 'policar_ideal'
                          ? isEn
                            ? 'Controlled progressive slide limit suited for Policar. On Ninco this height can easily provoke grip-roll in fast sweepers.'
                            : 'Voorspelbare driftgrens passend bij gladder Policar-wegdek. Op Ninco kan deze hoogte sneller grip-roll veroorzaken in snelle bochten.'
                          : cogResult.zone === 'high_tip'
                            ? isEn
                              ? 'Lower the body weight, shave excess interior plastic, and mount ballast as flat as possible on the chassis floor.'
                              : 'Verlaag het bodygewicht, verwijder onnodige massa bovenin en monteer lood zo vlak mogelijk op de bodem van het chassis.'
                            : isEn
                              ? 'Slightly taller than ideal Ninco height (~10.5–11.5 mm) yet lower than classic Policar (~15 mm). Fine-tune with ballast placement.'
                              : 'Iets hoger dan ideaal voor Ninco (~10,5–11,5 mm) maar lager dan de klassieke Policar-richtwaarde (~15 mm). Verfijn via de loodplaatsing.'}
                  </p>
                </div>
              </div>

              {/* Clean Engineering Schematic SVG */}
              <div className="rounded-xl bg-[#F9FAFB] border border-[#E4E7EC] p-4 flex flex-col sm:flex-row items-center gap-4">
                <svg
                  viewBox="0 0 260 110"
                  className="w-full max-w-[260px] h-28 shrink-0"
                  role="img"
                  aria-label={isEn ? 'Center of gravity schematic' : 'Zwaartepunt schema'}
                >
                  {/* Ground line */}
                  <line x1="20" y1="92" x2="240" y2="92" stroke="#9CA3AF" strokeWidth="1.5" />
                  {/* Pivot & tires (63 mm race stance) */}
                  <line x1="72" y1="92" x2="188" y2="92" stroke="#111827" strokeWidth="3" />
                  {/* Car tilted outline preview */}
                  <g transform={`rotate(${-visualTiltDeg.toFixed(1)}, 188, 92)`}>
                    <rect
                      x="72"
                      y="72"
                      width="116"
                      height="16"
                      rx="4"
                      fill="#FFFFFF"
                      stroke="#374151"
                      strokeWidth="1.5"
                    />
                  </g>
                  {/* Vertical CoG line */}
                  <line
                    x1="130"
                    y1={92 - cogDisplayH}
                    x2="130"
                    y2="92"
                    stroke="#C81E24"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                  {/* CoG Dot */}
                  <circle cx="130" cy={92 - cogDisplayH} r="5" fill="#C81E24" />
                  {/* Hypotenuse line to edge */}
                  <line
                    x1="130"
                    y1={92 - cogDisplayH}
                    x2="188"
                    y2="92"
                    stroke="#6B7280"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  {/* Labels */}
                  <text x="130" y="106" textAnchor="middle" fontSize="9.5" fill="#4B5563" fontFamily="monospace">
                    {isEn ? 'Race width 63,0 mm' : 'Racebreedte 63,0 mm'}
                  </text>
                  <text
                    x="122"
                    y={92 - cogDisplayH / 2 + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="#C81E24"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    h={formatNum(cogResult.hMm, 1, lang)}
                  </text>
                  <text
                    x="196"
                    y="87"
                    fontSize="9"
                    fill="#374151"
                    fontFamily="monospace"
                  >
                    θ={formatNum(cogResult.equivAngleDeg, 0, lang)}°
                  </text>
                </svg>

                <div className="text-xs text-[#4B5563] space-y-1.5">
                  <p className="font-semibold text-[#111827]">
                    {isEn ? 'Tip for repeatable measurement' : 'Meetadvies'}
                  </p>
                  <p className="leading-relaxed">
                    {isEn
                      ? 'Measure ready-to-race cars with body screws set to race float and track-ready tires on a 66 mm test rig.'
                      : 'Meet de auto altijd rijklaar (inclusief body, schroeven op race-float en lood) op een vlakke 66 mm opstelling.'}
                  </p>
                  <p className="font-mono tabular-nums text-[11px] text-[#6B7280]">
                    {isEn ? 'Ninco target:' : 'Ninco richtwaarde:'} 10,5–11,5 mm · 2,5–2,8 G
                    <br />
                    {isEn ? 'Policar target:' : 'Policar richtwaarde:'} ~15,0 mm · ~1,95 G
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MODULE 2: FIA GT3 Wheelbase & Guide Lead Matchmaker */}
      {activeTab === 'gt3' && (
        <section className="space-y-5">
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#111827]">
                  {isEn
                    ? 'FIA GT3 Wheelbase & Guide Lead Matchmaker (63 mm width)'
                    : 'FIA GT3 Wielbasis & Guide Lead Matchmaker (63 mm racebreedte)'}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {isEn ? activeFilterObj.noteEn : activeFilterObj.noteNl}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#4B5563] shrink-0">
                {filteredGt3.length} / {FIA_GT3_MODELS.length} {isEn ? 'models' : 'modellen'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {GT3_TRACK_FILTERS.map((f) => {
                const active = gt3Filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setGt3Filter(f.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer text-left ${
                      active
                        ? 'bg-[#FEF2F2] text-[#C81E24] border-[#FECACA]'
                        : 'bg-[#F9FAFB] text-[#374151] border-[#E4E7EC] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <span className="font-semibold">{isEn ? f.labelEn : f.labelNl}</span>
                    <span className="ml-1.5 font-mono tabular-nums opacity-80">({f.rangeText})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-xs text-[#6B7280]">
                    <th className="py-3 px-4 text-left font-medium">#</th>
                    <th className="py-3 px-3 text-left font-medium">
                      {isEn ? 'FIA GT3 Model' : 'FIA GT3 Model'}
                    </th>
                    <th className="py-3 px-3 text-left font-medium">
                      {isEn ? 'Engine' : 'Motor'}
                    </th>
                    <th className="py-3 px-3 text-right font-medium">
                      {isEn ? '1:1 WB' : '1:1 WB'}
                    </th>
                    <th className="py-3 px-3 text-right font-medium">
                      {isEn ? '1/32 WB' : '1/32 WB'}
                    </th>
                    <th className="py-3 px-3 text-right font-medium">Guide Lead</th>
                    <th className="py-3 px-3 text-right font-medium">
                      {isEn ? 'Factor' : 'Factor'}
                    </th>
                    <th className="py-3 px-4 text-left font-medium">
                      {isEn ? 'Track character' : 'Karakter'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGt3.map((m, idx) => (
                    <tr
                      key={m.id}
                      className="border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#6B7280]">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#111827] whitespace-nowrap">
                        {m.name}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#4B5563] whitespace-nowrap">
                        {formatLayoutLabel(m.layout, lang)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-[#6B7280] whitespace-nowrap">
                        {formatNum(m.wheelbaseRealMm, 0, lang)} mm
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-medium text-[#111827] whitespace-nowrap">
                        {formatNum(m.wheelbase132Mm, 1, lang)} mm
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-medium text-[#111827] whitespace-nowrap">
                        {formatNum(m.guideLeadMm, 1, lang)} mm
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-bold text-[#C81E24] whitespace-nowrap">
                        {formatNum(m.factor, 2, lang)}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4B5563] min-w-[230px]">
                        {isEn ? m.profileEn : m.profileNl}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 bg-[#F9FAFB] border-t border-[#E4E7EC] text-[11px] text-[#6B7280]">
              {isEn
                ? 'Calculated as: 1/32 WB = real wheelbase / 32 · Guide Lead = 1/32 WB + 15.0 mm · Factor = Guide Lead / 63.0 mm.'
                : 'Berekening: 1/32 WB = 1:1 wielbasis / 32 · Guide Lead = 1/32 WB + 15,0 mm · Factor = Guide Lead / 63,0 mm.'}
            </div>
          </div>
        </section>
      )}

      {/* MODULE 3: Interactive Setup Diagnosis & Collapsible Workbench Checklist */}
      {activeTab === 'diagnosis' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Symptom picker */}
            <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3">
              <div>
                <h2 className="text-base font-bold text-[#111827]">
                  {isEn ? 'What is the car doing on track?' : 'Wat doet de auto op de baan?'}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {isEn
                    ? 'Select a symptom for immediate cause-and-effect adjustments.'
                    : 'Kies een symptoom voor directe oorzaak-gevolg oplossingen.'}
                </p>
              </div>
              <div className="space-y-2 pt-1">
                {SETUP_DIAGNOSES.map((d) => {
                  const active = d.id === selectedDiagnosis.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDiagnosisId(d.id)}
                      className={`w-full text-left px-3.5 py-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FEF2F2] border-[#FECACA] text-[#111827]'
                          : 'bg-[#F9FAFB] border-[#E4E7EC] text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-xs font-semibold ${active ? 'text-[#C81E24]' : 'text-[#111827]'}`}>
                          {isEn ? d.symptomEn : d.symptomNl}
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wide text-[#6B7280] shrink-0">
                          {d.trackTag === 'All' ? (isEn ? 'All' : 'Alle') : d.trackTag}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected cause & action steps */}
            <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
              <div className="pb-4 border-b border-[#E4E7EC]">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C81E24]">
                  {selectedDiagnosis.trackTag === 'All'
                    ? isEn
                      ? 'All surfaces'
                      : 'Alle baantypes'
                    : selectedDiagnosis.trackTag}
                </p>
                <h3 className="text-lg font-bold text-[#111827] mt-1">
                  {isEn ? selectedDiagnosis.symptomEn : selectedDiagnosis.symptomNl}
                </h3>
              </div>

              <div className="rounded-lg bg-[#F9FAFB] border border-[#E4E7EC] p-4">
                <p className="text-xs font-semibold text-[#111827] mb-1">
                  {isEn ? 'Root cause' : 'Oorzaak'}
                </p>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  {isEn ? selectedDiagnosis.causeEn : selectedDiagnosis.causeNl}
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#111827]">
                  {isEn ? 'Step-by-step fix' : 'Directe oplossingen'}
                </p>
                <ol className="space-y-2">
                  {(isEn ? selectedDiagnosis.stepsEn : selectedDiagnosis.stepsNl).map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-xs text-[#374151] leading-relaxed"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#111827] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          {/* Collapsible Workbench Preparation Checklist */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setChecklistOpen((v) => !v)}
              aria-expanded={checklistOpen}
              className="w-full px-6 py-4 flex items-center justify-between gap-3 hover:bg-[#F9FAFB] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 text-left">
                <Wrench className="w-4 h-4 text-[#C81E24] shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    {isEn ? 'Workbench Preparation Checklist' : 'Werkbank Preparatie Checklist'}
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    {isEn
                      ? `${completedCount} of ${WORKBENCH_CHECKLIST.length} checks ticked`
                      : `${completedCount} van ${WORKBENCH_CHECKLIST.length} punten afgevinkt`}
                  </p>
                </div>
              </div>
              {checklistOpen ? (
                <ChevronUp className="w-4 h-4 text-[#6B7280] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#6B7280] shrink-0" />
              )}
            </button>

            {checklistOpen && (
              <div className="border-t border-[#E4E7EC] divide-y divide-[#E4E7EC]">
                {WORKBENCH_CHECKLIST.map((item) => {
                  const checked = Boolean(checkedIds[item.id]);
                  return (
                    <label
                      key={item.id}
                      className="flex items-start gap-3 px-6 py-4 hover:bg-[#F9FAFB] cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheck(item.id)}
                        className="mt-0.5 w-4 h-4 rounded border-[#D0D5DD] accent-[#C81E24] shrink-0"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold ${
                            checked ? 'line-through text-[#6B7280]' : 'text-[#111827]'
                          }`}
                        >
                          {isEn ? item.titleEn : item.titleNl}
                        </p>
                        <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
                          {isEn ? item.detailEn : item.detailNl}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
