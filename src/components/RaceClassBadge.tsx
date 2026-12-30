import { resolveRaceClass, type RaceClass } from '../types';
import { useLanguage } from '../utils/i18n';

const BADGE_STYLES: Record<RaceClass, string> = {
  'GT3 / GT': 'bg-[#FEF2F2] text-[#C81E24] border-[#FECACA]',
  'LMP / Prototype': 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
  'DTM / Touring': 'bg-[#F3F4F6] text-[#1F2937] border-[#D1D5DB]',
  'Groep C / Classic': 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  'Formule / Open Wheel': 'bg-[#ECFEFF] text-[#155E75] border-[#A5F3FC]',
  Rally: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
  Overig: 'bg-[#F9FAFB] text-[#4B5563] border-[#E5E7EB]',
};

interface RaceClassBadgeProps {
  raceClass?: string | null;
  className?: string;
}

export function RaceClassBadge({ raceClass, className = '' }: RaceClassBadgeProps) {
  const { tEnum } = useLanguage();
  const resolved = resolveRaceClass(raceClass);

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold leading-tight tracking-tight whitespace-nowrap ${BADGE_STYLES[resolved]} ${className}`}
    >
      {tEnum(resolved)}
    </span>
  );
}
