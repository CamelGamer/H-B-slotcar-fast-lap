import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BarChart3,
  Car as CarIcon,
  Gauge,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BenchCalculator } from './components/BenchCalculator';
import { CompareSection } from './components/CompareSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GarageSection } from './components/GarageSection';
import { OverviewSection } from './components/OverviewSection';
import { TracksAndTestsSection } from './components/TracksAndTestsSection';
import { auth, googleProvider, testConnection } from './firebase';
import {
  createTestSession,
  fetchUserCars,
  fetchUserPrefs,
  fetchUserTestSessions,
  fetchUserTracks,
  removeCar,
  removeTestSession,
  removeTrack,
  saveCar,
  saveTrack,
  saveUserPrefs,
  seedSampleData,
  updateTestSession,
} from './services/firestoreService';
import type {
  AppSection,
  Car,
  CarInput,
  TestSession,
  TestSessionInput,
  Track,
  TrackInput,
} from './types';

const NAV_ITEMS: { id: AppSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overzicht', icon: LayoutDashboard },
  { id: 'bench', label: 'H&B Bench', icon: Gauge },
  { id: 'garage', label: 'Garage', icon: CarIcon },
  { id: 'tracks', label: 'Banen & Tests', icon: Layers },
  { id: 'compare', label: 'Vergelijken', icon: BarChart3 },
];

function SlotLabApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [cars, setCars] = useState<Car[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [sessions, setSessions] = useState<TestSession[]>([]);
  const [defaultRollerDiameterMm, setDefaultRollerDiameterMm] = useState<number>(25);
  const [demoSeeded, setDemoSeeded] = useState<boolean>(false);
  const [prefsExist, setPrefsExist] = useState<boolean>(false);
  const [loadingData, setLoadingData] = useState<boolean>(false);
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

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadAllData = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const [carsData, tracksData, sessionsData, prefsData] = await Promise.all([
        fetchUserCars(uid),
        fetchUserTracks(uid),
        fetchUserTestSessions(uid),
        fetchUserPrefs(uid),
      ]);
      setCars(carsData);
      setTracks(tracksData);
      setSessions(sessionsData);
      if (prefsData) {
        setPrefsExist(true);
        setDefaultRollerDiameterMm(prefsData.defaultRollerDiameterMm || 25);
        setDemoSeeded(Boolean(prefsData.demoSeeded));
      } else {
        setPrefsExist(false);
        setDefaultRollerDiameterMm(25);
        setDemoSeeded(false);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? 'Kon gegevens niet ophalen uit de database.' : 'Laadfout opgetreden.',
        'err'
      );
      throw err;
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!authReady || !user) return;
    void loadAllData(user.uid);
  }, [authReady, user, loadAllData]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? 'Inloggen geannuleerd of geblokkeerd door de browser.' : 'Inloggen mislukt.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCars([]);
    setTracks([]);
    setSessions([]);
    setActiveSection('overview');
  };

  const handleSaveCar = async (input: CarInput, existingId?: string) => {
    if (!user) return;
    await saveCar(user.uid, input, existingId);
    const updated = await fetchUserCars(user.uid);
    setCars(updated);
    showToast(existingId ? 'Auto bijgewerkt' : 'Auto toegevoegd aan garage');
  };

  const handleDeleteCar = async (id: string) => {
    if (!user) return;
    await removeCar(id);
    setCars((prev) => prev.filter((c) => c.id !== id));
    showToast('Auto verwijderd');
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
    if (!user) return;
    await saveCar(
      user.uid,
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
    const updated = await fetchUserCars(user.uid);
    setCars(updated);
    showToast(`H&B Bench meting opgeslagen bij ${car.name}`);
  };

  const handleUpdateDefaultRoller = async (val: number) => {
    if (!user) return;
    setDefaultRollerDiameterMm(val);
    await saveUserPrefs(user.uid, { defaultRollerDiameterMm: val, demoSeeded }, prefsExist);
    setPrefsExist(true);
  };

  const handleSaveTrack = async (input: TrackInput, existingId?: string) => {
    if (!user) return;
    await saveTrack(user.uid, input, existingId);
    const updated = await fetchUserTracks(user.uid);
    setTracks(updated);
    showToast(existingId ? 'Baan bijgewerkt' : 'Baan aangemaakt');
  };

  const handleDeleteTrack = async (id: string) => {
    if (!user) return;
    await removeTrack(id);
    setTracks((prev) => prev.filter((t) => t.id !== id));
    showToast('Baan verwijderd');
  };

  const handleCreateTest = async (input: TestSessionInput) => {
    if (!user) return;
    await createTestSession(user.uid, input);
    const updated = await fetchUserTestSessions(user.uid);
    setSessions(updated);
    showToast('Testsessie opgeslagen');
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
    if (!user) return;
    await updateTestSession(existing, updates);
    const updated = await fetchUserTestSessions(user.uid);
    setSessions(updated);
    showToast('Testsessie bijgewerkt');
  };

  const handleDeleteTest = async (id: string) => {
    if (!user) return;
    await removeTestSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
    showToast('Testsessie verwijderd');
  };

  const handleSeedDemo = async () => {
    if (!user || demoSeeded) return;
    await seedSampleData(user.uid, prefsExist);
    setDemoSeeded(true);
    setPrefsExist(true);
    await loadAllData(user.uid);
    showToast('Voorbeelddata geladen: 3 auto’s, 2 banen en 3 tests');
  };

  const navigateTo = (section: AppSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center">
        <p className="text-sm text-[#6B7280]">SlotLab laden...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} error={authError} />;
  }

  const userInitial = (user.displayName || user.email || 'U').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-white border-b border-[#E4E7EC] px-4 flex items-center justify-between">
        <span className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-tight">
          SlotLab
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Menu openen"
          className="p-2 rounded-lg text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-30 bg-black/30" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-64 h-full bg-white border-r border-[#E4E7EC] pt-16 pb-6 px-4 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <nav className="space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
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
                    <span className="whitespace-nowrap">{label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-[#E4E7EC] space-y-2">
              <div className="flex items-center gap-2.5 px-2">
                <div className="w-8 h-8 rounded-full bg-[#111827] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111827] truncate">
                    {user.displayName || 'Gebruiker'}
                  </p>
                  <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#4B5563] hover:text-[#C81E24] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Uitloggen
              </button>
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

          <nav className="space-y-1" aria-label="Hoofdnavigatie">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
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
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#E4E7EC] space-y-3">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-full bg-[#111827] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#111827] truncate">
                {user.displayName || 'Rijder'}
              </p>
              <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#4B5563] hover:text-[#C81E24] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Uitloggen</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10">
          {loadingData && cars.length === 0 && tracks.length === 0 ? (
            <div className="space-y-4">
              <div className="h-8 w-56 bg-[#E5E7EB] rounded animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-64 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
            </div>
          ) : activeSection === 'overview' ? (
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
    <ErrorBoundary>
      <SlotLabApp />
    </ErrorBoundary>
  );
}
