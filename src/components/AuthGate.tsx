import { useState } from 'react';
import { ArrowRight, Gauge, Layers, Scale, Trophy } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const HERO_IMG = '/src/assets/images/slotcar_bench_hero_1798470944585.jpg';

export function AuthGate({ onSignIn, error }: AuthGateProps) {
  const [imgError, setImgError] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleLogin = async () => {
    setBusy(true);
    try {
      await onSignIn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827] flex flex-col">
      <header className="w-full max-w-[1200px] mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0">
          SlotLab
        </span>
        <button
          type="button"
          onClick={handleLogin}
          disabled={busy}
          className="px-4 py-2 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {busy ? 'Bezig...' : 'Inloggen'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 pb-16 pt-4 flex flex-col gap-10">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden items-stretch">
          <div className="lg:col-span-5 p-8 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-medium text-[#6B7280] mb-4">
                H&amp;B Bench · Autodatabase · Rondetijden per spoor
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111827] leading-[1.15] mb-5">
                Elke slotcar tot op de duizendste seconde afgesteld
              </h1>
              <p className="text-[15px] text-[#4B5563] leading-relaxed">
                Bereken je exacte motor-RPM en snelheidsindex direct vanuit de 25 mm rollers van je
                H&amp;B Bench. Beheer al je auto’s, leg rondetijden vast per spoor en ontvang direct
                baanspecifiek afsteladvies voor Ninco, Hout, Carrera, Scaleauto en Policar.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleLogin}
                disabled={busy}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#C81E24] hover:bg-[#A6161C] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{busy ? 'Inloggen met Google...' : 'Doorgaan met Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs text-[#6B7280]">
                Al je auto’s, banen en testrondes worden veilig en privé opgeslagen in jouw eigen
                account.
              </p>
              {error && (
                <p className="text-xs text-[#C81E24] font-medium pt-1" role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[280px] lg:min-h-[460px] bg-[#E5E7EB]">
            {!imgError ? (
              <img
                src={HERO_IMG}
                alt="1:32 slotcar op aluminium testbank rollers"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-[#1F2937] to-[#111827] text-white">
                <Gauge className="w-12 h-12 mb-3 text-[#C81E24]" />
                <p className="text-sm text-[#D1D5DB]">SlotLab Testbank Telemetrie</p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/25 to-transparent flex items-end p-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-white/95 text-xs font-mono tabular-nums">
                <span>Roller Ø 25,0 mm</span>
                <span aria-hidden="true">·</span>
                <span>Schaal 1:32</span>
                <span aria-hidden="true">·</span>
                <span>2 / 4 / 6 / 8 sporen</span>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
            <Gauge className="w-5 h-5 text-[#C81E24] mb-3" />
            <h2 className="text-sm font-semibold text-[#111827] mb-1.5">H&amp;B Bench Calculator</h2>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              Zet bench roller-RPM direct om in werkelijke motor-RPM, snelheid (km/u), rollout en
              de index t.o.v. de fabrieksopgave.
            </p>
          </div>
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
            <Scale className="w-5 h-5 text-[#C81E24] mb-3" />
            <h2 className="text-sm font-semibold text-[#111827] mb-1.5">Complete Autodatabase</h2>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              Bewaar motorpod, tandwielen, achterbanden, Magnet Marshal downforce, loodplaatsing,
              chassis/pod float en voorwielcontact.
            </p>
          </div>
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
            <Layers className="w-5 h-5 text-[#C81E24] mb-3" />
            <h2 className="text-sm font-semibold text-[#111827] mb-1.5">Banen &amp; Spoor-tests</h2>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              Maak banen met 2, 4, 6 of 8 sporen en leg elke rondetijd plus deslots vast mét een
              automatische snapshot van je afstelling.
            </p>
          </div>
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
            <Trophy className="w-5 h-5 text-[#C81E24] mb-3" />
            <h2 className="text-sm font-semibold text-[#111827] mb-1.5">Advies &amp; Vergelijken</h2>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              Vergelijk auto’s en sporen onderling en krijg direct gericht afsteladvies op basis
              van het baantype en jouw eigen testdata.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
