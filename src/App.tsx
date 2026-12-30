import { type ChangeEvent, useCallback, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Car as CarIcon,
  Download,
  Gauge,
  Layers,
  LayoutDashboard,
  Menu,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { BenchCalculator } from './components/BenchCalculator';
import { CompareSection } from './components/CompareSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GarageSection } from './components/GarageSection';
import { OverviewSection } from './components/OverviewSection';
import { SetupGuideSection } from './components/SetupGuideSection';
import { TracksAndTestsSection } from './components/TracksAndTestsSection';
import {
  clearAllLocalData,
  createLocalTestSession,
  deleteLocalCar,
  deleteLocalTestSession,
  deleteLocalTrack,
  downloadLocalBackup,
  loadLocalCars,
  loadLocalPrefs,
  loadLocalTestSessions,
  loadLocalTracks,
  parseAndValidateBackup,
  restoreLocalBackup,
  saveLocalCar,
  saveLocalPrefs,
  saveLocalTrack,
  seedLocalSampleData,
  updateLocalTestSession,
  type SlotLabBackup,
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
  { id: 'guide', labelNl: 'Afstel-gids', labelEn: 'Setup Guide', icon: BookOpen },
];

function SlotLabApp() {
  const { isEn } = useLanguage();
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [restoreCandidate, setRestoreCandidate] = useState<{
    filename: string;
    backup: SlotLabBackup;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
        raceClass: car.raceClass,
        podType: car.podType,
        rearTireWidthMm: car.rearTireWidthMm,
        rearTireCompound: car.rearTireCompound,
        magnetDownforceG: car.magnetDownforceG,
        ballastPlacement: car.ballastPlacement,
        ballastZones: car.ballastZones,
        weightBalanceFrontPct: car.weightBalanceFrontPct,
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

  const handleConfirmResetAll = () => {
    try {
      const cleanPrefs = clearAllLocalData();
      setCars([]);
      setTracks([]);
      setSessions([]);
      setDefaultRollerDiameterMm(cleanPrefs.defaultRollerDiameterMm);
      setDemoSeeded(false);
      setResetModalOpen(false);
      setMobileMenuOpen(false);
      setActiveSection('overview');
      window.scrollTo({ top: 0, behavior: 'auto' });
      showToast(
        isEn
          ? 'All data cleared — ready for a fresh start'
          : 'Alle gegevens gewist — klaar voor een schone start'
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to clear local data.'
            : 'Wissen van lokale gegevens is mislukt.',
        'err'
      );
    }
  };

  const handleDownloadBackup = () => {
    try {
      const { filename } = downloadLocalBackup();
      setMobileMenuOpen(false);
      showToast(
        isEn ? `Backup saved: ${filename}` : `Backup opgeslagen: ${filename}`
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to create backup.'
            : 'Backup maken is mislukt.',
        'err'
      );
    }
  };

  const handleTriggerRestore = () => {
    setMobileMenuOpen(false);
    fileInputRef.current?.click();
  };

  const handleBackupFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      showToast(
        isEn
          ? 'Backup file is too large (max 15 MB).'
          : 'Het backup-bestand is te groot (maximaal 15 MB).',
        'err'
      );
      return;
    }

    try {
      const text = await file.text();
      const backup = parseAndValidateBackup(text, isEn);
      setRestoreCandidate({ filename: file.name, backup });
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not read backup file.'
            : 'Kon het backup-bestand niet inlezen.',
        'err'
      );
    }
  };

  const handleConfirmRestore = () => {
    if (!restoreCandidate) return;
    try {
      const restored = restoreLocalBackup(restoreCandidate.backup);
      setCars(restored.cars);
      setTracks(restored.tracks);
      setSessions(restored.sessions);
      setDefaultRollerDiameterMm(restored.prefs.defaultRollerDiameterMm);
      setDemoSeeded(restored.prefs.demoSeeded);
      setRestoreCandidate(null);
      setActiveSection('overview');
      window.scrollTo({ top: 0, behavior: 'auto' });
      showToast(
        isEn
          ? `Backup restored: ${restored.cars.length} car(s), ${restored.tracks.length} track(s), ${restored.sessions.length} session(s)`
          : `Backup hersteld: ${restored.cars.length} auto(’s), ${restored.tracks.length} baan/banen, ${restored.sessions.length} sessie(s)`
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to restore backup.'
            : 'Backup herstellen is mislukt.',
        'err'
      );
    }
  };

  const hasAnyData = cars.length > 0 || tracks.length > 0 || sessions.length > 0;
  const saveBackupLabel = isEn ? 'Save Backup (.json)' : 'Backup Opslaan (.json)';
  const restoreBackupLabel = isEn ? 'Restore Backup' : 'Backup Herstellen';
  const resetLabel = isEn ? 'Clear all / Fresh start' : 'Alles wissen / Schone start';

  const storageNote = isEn
    ? 'Data is stored locally in this browser.'
    : 'Gegevens worden lokaal in deze browser bewaard.';

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827] flex flex-col lg:flex-row">
      {/* Mobile Header with Clickable Logo & Top-Right Language Switcher */}
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-white border-b border-[#E4E7EC] px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigateTo('overview')}
          aria-label={isEn ? 'Back to Pitwall Overview' : 'Terug naar Pitwall Overzicht'}
          className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-tight text-[#111827] hover:text-[#C81E24] transition-colors cursor-pointer rounded focus:outline-none focus:ring-2 focus:ring-[#C81E24]/30"
        >
          SlotLab
        </button>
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

            <div className="pt-4 border-t border-[#E4E7EC] space-y-2 px-1">
              <button
                type="button"
                onClick={handleDownloadBackup}
                disabled={!hasAnyData}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F4F5F7] hover:border-[#D0D5DD] hover:text-[#111827] text-xs font-medium text-[#374151] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-[#E4E7EC] disabled:hover:text-[#374151]"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="text-left leading-tight">{saveBackupLabel}</span>
              </button>
              <button
                type="button"
                onClick={handleTriggerRestore}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F4F5F7] hover:border-[#D0D5DD] hover:text-[#111827] text-xs font-medium text-[#374151] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="text-left leading-tight">{restoreBackupLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setResetModalOpen(true);
                }}
                disabled={!hasAnyData}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] hover:text-[#C81E24] text-xs font-medium text-[#4B5563] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-[#E4E7EC] disabled:hover:text-[#4B5563]"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="text-left leading-tight">{resetLabel}</span>
              </button>
              <p className="text-[11px] text-[#6B7280] leading-relaxed px-1 pt-1">{storageNote}</p>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-[#E4E7EC] min-h-screen sticky top-0 h-screen justify-between p-5">
        <div className="space-y-8">
          <div className="px-2 pt-1">
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              aria-label={isEn ? 'Back to Pitwall Overview' : 'Terug naar Pitwall Overzicht'}
              className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight text-[#111827] hover:text-[#C81E24] transition-colors whitespace-nowrap cursor-pointer rounded focus:outline-none focus:ring-2 focus:ring-[#C81E24]/30"
            >
              SlotLab
            </button>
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

        <div className="pt-4 border-t border-[#E4E7EC] space-y-2 px-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={!hasAnyData}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F4F5F7] hover:border-[#D0D5DD] hover:text-[#111827] text-xs font-medium text-[#374151] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-[#E4E7EC] disabled:hover:text-[#374151]"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="text-left leading-tight">{saveBackupLabel}</span>
          </button>
          <button
            type="button"
            onClick={handleTriggerRestore}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F4F5F7] hover:border-[#D0D5DD] hover:text-[#111827] text-xs font-medium text-[#374151] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="text-left leading-tight">{restoreBackupLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            disabled={!hasAnyData}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] hover:text-[#C81E24] text-xs font-medium text-[#4B5563] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-[#E4E7EC] disabled:hover:text-[#4B5563]"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="text-left leading-tight">{resetLabel}</span>
          </button>
          <p className="text-[11px] text-[#6B7280] leading-relaxed px-1 pt-1">{storageNote}</p>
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
          ) : activeSection === 'compare' ? (
            <CompareSection
              cars={cars}
              tracks={tracks}
              sessions={sessions}
              onOpenGuide={() => navigateTo('guide')}
            />
          ) : (
            <SetupGuideSection />
          )}
        </div>
      </main>

      {/* Fresh Start Confirmation Modal */}
      {resetModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          onClick={() => setResetModalOpen(false)}
        >
          <div
            className="bg-white border border-[#E4E7EC] rounded-2xl w-full max-w-md p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FEF2F2] text-[#C81E24] flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <h2 id="reset-modal-title" className="text-base font-bold text-[#111827]">
                  {isEn ? 'Clear all data?' : 'Alle gegevens wissen?'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                aria-label={isEn ? 'Close' : 'Sluiten'}
                className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#4B5563] leading-relaxed">
              {isEn
                ? `This permanently deletes all ${cars.length} car(s), ${tracks.length} track(s), and ${sessions.length} test session(s) from this browser so you can start over on the empty home screen. Your language choice stays unchanged.`
                : `Hiermee verwijder je definitief alle ${cars.length} auto('s), ${tracks.length} baan/banen en ${sessions.length} testsessie(s) uit deze browser, zodat je weer op het lege startscherm kunt beginnen. Je taalkeuze blijft behouden.`}
            </p>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4E7EC]">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="h-10 px-4 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-sm font-medium text-[#111827] cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Annuleren'}
              </button>
              <button
                type="button"
                onClick={handleConfirmResetAll}
                className="h-10 px-4 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold cursor-pointer"
              >
                {isEn ? 'Yes, clear everything' : 'Ja, alles wissen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden file input for restoring .json backups */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleBackupFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Restore Backup Confirmation Modal */}
      {restoreCandidate && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-modal-title"
          onClick={() => setRestoreCandidate(null)}
        >
          <div
            className="bg-white border border-[#E4E7EC] rounded-2xl w-full max-w-md p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="restore-modal-title" className="text-base font-bold text-[#111827]">
                    {isEn ? 'Restore backup?' : 'Backup herstellen?'}
                  </h2>
                  <p className="text-xs text-[#6B7280] break-all">{restoreCandidate.filename}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRestoreCandidate(null)}
                aria-label={isEn ? 'Close' : 'Sluiten'}
                className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F9FAFB] border border-[#E4E7EC] p-3.5 text-sm text-[#111827] grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-lg font-bold tabular-nums">{restoreCandidate.backup.cars.length}</div>
                <div className="text-[11px] text-[#6B7280]">{isEn ? 'Cars' : 'Auto’s'}</div>
              </div>
              <div>
                <div className="text-lg font-bold tabular-nums">{restoreCandidate.backup.tracks.length}</div>
                <div className="text-[11px] text-[#6B7280]">{isEn ? 'Tracks' : 'Banen'}</div>
              </div>
              <div>
                <div className="text-lg font-bold tabular-nums">{restoreCandidate.backup.sessions.length}</div>
                <div className="text-[11px] text-[#6B7280]">{isEn ? 'Sessions' : 'Sessies'}</div>
              </div>
            </div>

            <p className="text-sm text-[#4B5563] leading-relaxed">
              {hasAnyData
                ? isEn
                  ? 'Restoring this backup will replace your current cars, tracks, and test sessions in this browser. Your language choice stays unchanged.'
                  : 'Het herstellen van deze backup vervangt je huidige auto’s, banen en testsessies in deze browser. Je taalkeuze blijft behouden.'
                : isEn
                  ? 'The cars, tracks, and test sessions from this file will be loaded into this browser.'
                  : 'De auto’s, banen en testsessies uit dit bestand worden direct in deze browser geladen.'}
            </p>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4E7EC]">
              <button
                type="button"
                onClick={() => setRestoreCandidate(null)}
                className="h-10 px-4 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F9FAFB] text-sm font-medium text-[#111827] cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Annuleren'}
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="h-10 px-4 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-sm font-semibold cursor-pointer"
              >
                {isEn ? 'Restore backup' : 'Backup herstellen'}
              </button>
            </div>
          </div>
        </div>
      )}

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
