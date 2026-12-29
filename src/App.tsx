import { useCallback, useState } from 'react';
import {
  BarChart3,
  Car as CarIcon,
  Gauge,
  Layers,
  LayoutDashboard,
  Menu,
  X,
} from 'lucide-react';
import { BenchCalculator } from './components/BenchCalculator';
import { CompareSection } from './components/CompareSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GarageSection } from './components/GarageSection';
import { OverviewSection } from './components/OverviewSection';
import { TracksAndTestsSection } from './components/TracksAndTestsSection';
import {
  createLocalTestSession,
  deleteLocalCar,
  deleteLocalTestSession,
  deleteLocalTrack,
  loadLocalCars,
  loadLocalPrefs,
  loadLocalTestSessions,
  loadLocalTracks,
  saveLocalCar,
  saveLocalPrefs,
  saveLocalTrack,
  seedLocalSampleData,
  updateLocalTestSession,
} from './services/localStorageService';
import type {
  AppSection,
  Car,
  CarInput,
  TestSession,
  TestSessionInput,
  Track,
  TrackInput,
} from './types';
import { LanguageProvider, LanguageToggle, useLanguage } from './utils/i18n';

const NAV_ITEMS: {
  id: AppSection;
  labelNl: string;
  labelEn: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', labelNl: 'Overzicht', labelEn: 'Overview', icon: LayoutDashboard },
  { id: 'bench', labelNl: 'H&B Bench', labelEn: 'H&B Bench', icon: Gauge },
  { id: 'garage', labelNl: 'Garage', labelEn: 'Garage', icon: CarIcon },
  { id: 'tracks', labelNl: 'Banen & Tests', labelEn: 'Tracks & Tests', icon: Layers },
  { id: 'compare', labelNl: 'Vergelijken', labelEn: 'Compare', icon: BarChart3 },
];

function SlotLabApp() {
  const { isEn } = useLanguage();
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [cars, setCars] = useState<Car[]>(() => loadLocalCars());
  const [tracks, setTracks] = useState<Track[]>(() => loadLocalTracks());
  const [sessions, setSessions] = useState<TestSession[]>(() => loadLocalTestSessions());
  const [defaultRollerDiameterMm, setDefaultRollerDiameterMm] = useState<number>(
    () => loadLocalPrefs().defaultRollerDiameterMm
  );
  const [demoSeeded, setDemoSeeded] = useState<boolean>(() => loadLocalPrefs().demoSeeded);
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const [carCreateTrigger, setCarCreateTrigger] = useState<{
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
  }>({ active: false });

  const [trackExternalAction, setTrackExternalAction] = useState<'none' | 'newTrack' | 'newTest'>(
    'none'
  );

  const showToast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const handleSaveCar = async (input: CarInput, existingId?: string) => {
    const updated = saveLocalCar(input, existingId);
    setCars(updated);
    showToast(
      existingId
        ? isEn
          ? 'Car updated'
          : 'Auto bijgewerkt'
        : isEn
          ? 'Car added to garage'
          : 'Auto toegevoegd aan garage'
    );
  };

  const handleDeleteCar = async (id: string) => {
    const updated = deleteLocalCar(id);
    setCars(updated);
    showToast(isEn ? 'Car removed' : 'Auto verwijderd');
  };

  const handleSaveBenchToCar = async (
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
  ) => {
    const updated = saveLocalCar(
      {
        name: car.name,
        brand: car.brand,
        podType: car.podType,
        rearTireWidthMm: car.rearTireWidthMm,
        rearTireCompound: car.rearTireCompound,
        magnetDownforceG: car.magnetDownforceG,
        ballastPlacement: car.ballastPlacement,
        chassisFloat: car.chassisFloat,
        podFloat: car.podFloat,
        frontWheelsContact: car.frontWheelsContact,
        notes: car.notes,
        ...benchUpdate,
      },
      car.id
    );
    setCars(updated);
    showToast(
      isEn
        ? `H&B Bench reading saved to ${car.name}`
        : `H&B Bench meting opgeslagen bij ${car.name}`
    );
  };

  const handleUpdateDefaultRoller = async (val: number) => {
    setDefaultRollerDiameterMm(val);
    saveLocalPrefs({ defaultRollerDiameterMm: val, demoSeeded });
  };

  const handleSaveTrack = async (input: TrackInput, existingId?: string) => {
    const updated = saveLocalTrack(input, existingId);
    setTracks(updated);
    showToast(
      existingId
        ? isEn
          ? 'Track updated'
          : 'Baan bijgewerkt'
        : isEn
          ? 'Track created'
          : 'Baan aangemaakt'
    );
  };

  const handleDeleteTrack = async (id: string) => {
    const updated = deleteLocalTrack(id);
    setTracks(updated);
    showToast(isEn ? 'Track removed' : 'Baan verwijderd');
  };

  const handleCreateTest = async (input: TestSessionInput) => {
    const updated = createLocalTestSession(input);
    setSessions(updated);
    showToast(isEn ? 'Test session saved' : 'Testsessie opgeslagen');
  };

  const handleUpdateTest = async (
    existing: TestSession,
    updates: {
      sessionLabel: string;
      testedAt: string;
      lanes: TestSession['lanes'];
      notes: string;
    }
  ) => {
    const updated = updateLocalTestSession(existing, updates);
    setSessions(updated);
    showToast(isEn ? 'Test session updated' : 'Testsessie bijgewerkt');
  };

  const handleDeleteTest = async (id: string) => {
    const updated = deleteLocalTestSession(id);
    setSessions(updated);
    showToast(isEn ? 'Test session removed' : 'Testsessie verwijderd');
  };

  const handleSeedDemo = async () => {
    if (demoSeeded) return;
    const seeded = seedLocalSampleData();
    setCars(seeded.cars);
    setTracks(seeded.tracks);
    setSessions(seeded.sessions);
    setDemoSeeded(seeded.prefs.demoSeeded);
    showToast(
      isEn
        ? 'Sample data loaded: 3 cars, 2 tracks, and 3 tests'
        : 'Voorbeelddata geladen: 3 auto’s, 2 banen en 3 tests'
    );
  };

  const navigateTo = (section: AppSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const storageNote = isEn
    ? 'Data is stored locally in this browser.'
    : 'Gegevens worden lokaal in deze browser bewaard.';

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827] flex flex-col lg:flex-row">
      {/* Mobile Header with Top-Right Language Switcher */}
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-white border-b border-[#E4E7EC] px-4 flex items-center justify-between gap-3">
        <span className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-tight">
          SlotLab
        </span>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={isEn ? 'Open menu' : 'Menu openen'}
            className="p-2 rounded-lg text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/30"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-64 h-full bg-white border-r border-[#E4E7EC] pt-16 pb-6 px-4 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <nav className="space-y-1">
              {NAV_ITEMS.map(({ id, labelNl, labelEn, icon: Icon }) => {
                const active = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FEF2F2] text-[#C81E24]'
                        : 'text-[#4B5563] hover:bg-[#F4F5F7] hover:text-[#111827]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">{isEn ? labelEn : labelNl}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-[#E4E7EC] px-2">
              <p className="text-[11px] text-[#6B7280] leading-relaxed">{storageNote}</p>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-[#E4E7EC] min-h-screen sticky top-0 h-screen justify-between p-5">
        <div className="space-y-8">
          <div className="px-2 pt-1">
            <span className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight text-[#111827] whitespace-nowrap">
              SlotLab
            </span>
          </div>

          <nav className="space-y-1" aria-label={isEn ? 'Main navigation' : 'Hoofdnavigatie'}>
            {NAV_ITEMS.map(({ id, labelNl, labelEn, icon: Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#FEF2F2] text-[#C81E24]'
                      : 'text-[#4B5563] hover:bg-[#F4F5F7] hover:text-[#111827]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{isEn ? labelEn : labelNl}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#E4E7EC] px-2">
          <p className="text-[11px] text-[#6B7280] leading-relaxed">{storageNote}</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        {/* Desktop Top-Right Language Switcher */}
        <div className="hidden lg:flex justify-end px-10 pt-5">
          <LanguageToggle />
        </div>

        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:pt-3 lg:pb-10">
          {activeSection === 'overview' ? (
            <OverviewSection
              cars={cars}
              tracks={tracks}
              sessions={sessions}
              demoSeeded={demoSeeded}
              onSeedDemo={handleSeedDemo}
              onNavigate={navigateTo}
              onOpenNewCar={() => {
                setCarCreateTrigger({ active: true });
                navigateTo('garage');
              }}
              onOpenNewTrack={() => {
                setTrackExternalAction('newTrack');
                navigateTo('tracks');
              }}
              onOpenNewTest={() => {
                setTrackExternalAction('newTest');
                navigateTo('tracks');
              }}
            />
          ) : activeSection === 'bench' ? (
            <BenchCalculator
              cars={cars}
              defaultRollerDiameterMm={defaultRollerDiameterMm}
              onUpdateDefaultRoller={handleUpdateDefaultRoller}
              onSaveBenchToCar={handleSaveBenchToCar}
              onCreateCarFromBench={(prefill) => {
                setCarCreateTrigger({ active: true, prefill });
                navigateTo('garage');
              }}
            />
          ) : activeSection === 'garage' ? (
            <GarageSection
              cars={cars}
              tracks={tracks}
              sessions={sessions}
              defaultRollerDiameterMm={defaultRollerDiameterMm}
              externalCreateTrigger={carCreateTrigger}
              onClearCreateTrigger={() => setCarCreateTrigger({ active: false })}
              onSaveCar={handleSaveCar}
              onDeleteCar={handleDeleteCar}
            />
          ) : activeSection === 'tracks' ? (
            <TracksAndTestsSection
              cars={cars}
              tracks={tracks}
              sessions={sessions}
              externalAction={trackExternalAction}
              onClearExternalAction={() => setTrackExternalAction('none')}
              onSaveTrack={handleSaveTrack}
              onDeleteTrack={handleDeleteTrack}
              onCreateTest={handleCreateTest}
              onUpdateTest={handleUpdateTest}
              onDeleteTest={handleDeleteTest}
            />
          ) : (
            <CompareSection cars={cars} tracks={tracks} sessions={sessions} />
          )}
        </div>
      </main>

      {/* Toast feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-lg border ${
            toast.kind === 'ok'
              ? 'bg-[#111827] text-white border-[#111827]'
              : 'bg-[#C81E24] text-white border-[#A6161C]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <ErrorBoundary>
        <SlotLabApp />
      </ErrorBoundary>
    </LanguageProvider>
  );
}
