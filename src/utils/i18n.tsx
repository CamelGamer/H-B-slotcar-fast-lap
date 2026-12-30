import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Language = 'nl' | 'en';

const LANG_KEY = 'slotlab_lang_v1';

let currentModuleLang: Language = (() => {
  try {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(LANG_KEY) : null;
    return saved === 'en' ? 'en' : 'nl';
  } catch {
    return 'nl';
  }
})();

export function getActiveLang(): Language {
  return currentModuleLang;
}

export function setModuleLang(lang: Language): void {
  currentModuleLang = lang;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LANG_KEY, lang);
      document.documentElement.lang = lang;
    }
  } catch {
    // ignore storage restrictions
  }
}

const ENUM_EN_MAP: Record<string, string> = {
  // Track types
  Hout: 'Wood',
  Overig: 'Other',

  // Grip levels
  'Laag / Stoffig': 'Low / Dusty',
  Gemiddeld: 'Medium',
  'Hoog / Rubberlaag': 'High / Rubbered-in',
  'Zeer hoog': 'Very high',

  // Race classes
  'Groep C / Classic': 'Group C / Classic',
  'Formule / Open Wheel': 'Formula / Open Wheel',

  // Ballast placements
  'Geen lood': 'No ballast',
  'Vooras / Neus': 'Front axle / Nose',
  'Voor-midden': 'Front-mid',
  'Midden / Chassis': 'Mid / Chassis',
  'Zijkanten (L+R)': 'Sides (L+R)',
  'Achter de as': 'Behind rear axle',
  'Rondom gebalanceerd': 'Balanced all-around',
  Custom: 'Custom',

  // Chassis floats
  'Vast (0 slagen)': 'Tight (0 turns)',
  'Licht los (¼ slag)': 'Slightly loose (¼ turn)',
  'Medium float (½ slag)': 'Medium float (½ turn)',
  'Volle float (1 slag)': 'Full float (1 turn)',
  'Zeer los (>1 slag / tape)': 'Very loose (>1 turn / tape)',

  // Pod floats
  'Alleen voorste schroeven': 'Front screws only',
  'Getaped / Zwevend': 'Taped / Floating',

  // Front wheels contact
  'Raken vol': 'Full contact',
  'Raken licht (tripod)': 'Light contact (tripod)',
  'Raken niet (vrij)': 'No contact (free)',
  'Zero-grip / O-ringen': 'Zero-grip / O-rings',
  'Onafhankelijke vooras': 'Independent front axle',

  // Track character (calculated)
  'Korte / agressieve baan': 'Short / tight track',
  Allround: 'All-round',
  'Lange / snelle baan': 'Long / fast track',
};

export function translateEnum(value: string, lang: Language = currentModuleLang): string {
  if (lang === 'nl') return value;
  return ENUM_EN_MAP[value] ?? value;
}

interface LanguageContextValue {
  lang: Language;
  isEn: boolean;
  setLang: (lang: Language) => void;
  tEnum: (value: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(currentModuleLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setModuleLang(next);
    setLangState(next);
  }, []);

  const tEnum = useCallback((value: string) => translateEnum(value, lang), [lang]);

  return (
    <LanguageContext.Provider value={{ lang, isEn: lang === 'en', setLang, tEnum }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: currentModuleLang,
      isEn: currentModuleLang === 'en',
      setLang: setModuleLang,
      tEnum: (v: string) => translateEnum(v, currentModuleLang),
    };
  }
  return ctx;
}

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className="inline-flex items-center rounded-lg border border-[#D0D5DD] bg-white p-0.5 shrink-0"
      role="group"
      aria-label={lang === 'en' ? 'Language selector' : 'Taalkeuze'}
    >
      <button
        type="button"
        onClick={() => setLang('nl')}
        aria-pressed={lang === 'nl'}
        className={`h-7 px-2.5 rounded-md text-[11px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'nl'
            ? 'bg-[#111827] text-white'
            : 'text-[#4B5563] hover:text-[#111827]'
        }`}
      >
        NL
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`h-7 px-2.5 rounded-md text-[11px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'en'
            ? 'bg-[#111827] text-white'
            : 'text-[#4B5563] hover:text-[#111827]'
        }`}
      >
        EN
      </button>
    </div>
  );
}
