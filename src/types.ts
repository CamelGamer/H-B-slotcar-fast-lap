export const POD_TYPES = ['Inline', 'Sidewinder', 'Anglewinder'] as const;
export type PodType = (typeof POD_TYPES)[number];

export const RACE_CLASSES = [
  'GT3 / GT',
  'LMP / Prototype',
  'DTM / Touring',
  'Groep C / Classic',
  'Formule / Open Wheel',
  'Rally',
  'Overig',
] as const;
export type RaceClass = (typeof RACE_CLASSES)[number];
export const DEFAULT_RACE_CLASS: RaceClass = 'GT3 / GT';

export function resolveRaceClass(value?: string | null): RaceClass {
  if (typeof value === 'string' && (RACE_CLASSES as readonly string[]).includes(value)) {
    return value as RaceClass;
  }
  return DEFAULT_RACE_CLASS;
}

export const TRACK_TYPES = [
  'Ninco',
  'Carrera',
  'Hout',
  'Scaleauto',
  'Policar',
  'Scalextric Sport',
  'Overig',
] as const;
export type TrackType = (typeof TRACK_TYPES)[number];

export const LANE_COUNTS = [2, 4, 6, 8] as const;
export type LaneCount = (typeof LANE_COUNTS)[number];

export const GRIP_LEVELS = [
  'Laag / Stoffig',
  'Gemiddeld',
  'Hoog / Rubberlaag',
  'Zeer hoog',
] as const;
export type GripLevel = (typeof GRIP_LEVELS)[number];

export const BALLAST_PLACEMENTS = [
  'Geen lood',
  'Vooras / Neus',
  'Voor-midden',
  'Midden / Chassis',
  'Zijkanten (L+R)',
  'Achter de as',
  'Rondom gebalanceerd',
  'Custom',
] as const;
export type BallastPlacement = (typeof BALLAST_PLACEMENTS)[number];

export const CHASSIS_FLOATS = [
  'Vast (0 slagen)',
  'Licht los (¼ slag)',
  'Medium float (½ slag)',
  'Volle float (1 slag)',
  'Zeer los (>1 slag / tape)',
] as const;
export type ChassisFloat = (typeof CHASSIS_FLOATS)[number];

export const POD_FLOATS = [
  'Vast (0 slagen)',
  'Licht los (¼ slag)',
  'Medium float (½ slag)',
  'Volle float (1 slag)',
  'Alleen voorste schroeven',
  'Getaped / Zwevend',
] as const;
export type PodFloat = (typeof POD_FLOATS)[number];

export const FRONT_WHEELS_CONTACTS = [
  'Raken vol',
  'Raken licht (tripod)',
  'Raken niet (vrij)',
  'Zero-grip / O-ringen',
  'Onafhankelijke vooras',
] as const;
export type FrontWheelsContact = (typeof FRONT_WHEELS_CONTACTS)[number];

export const COMMON_BRANDS = [
  'Slot.it',
  'NSR',
  'Sideways',
  'Policar',
  'Revoslot',
  'Scaleauto',
  'Thunderslot',
  'BRM',
  'Carrera',
  'Ninco',
  'Fly',
  'Revo',
  'Scalextric',
  'Overig',
] as const;

export const COMMON_RPM_PRESETS = [17500, 19500, 20000, 21000, 21500, 23000, 25000, 27500, 30000] as const;

export interface BallastZones {
  frontGuideG: number;
  chassisWingsG: number;
  chassisCenterG: number;
  motorPodG: number;
}

export interface Car {
  id: string;
  ownerId: string;
  name: string;
  brand: string;
  raceClass?: RaceClass;
  motorRpm: number;
  podType: PodType;
  pinionTeeth: number;
  gearTeeth: number;
  rearTireDiameterMm: number;
  rearTireWidthMm: number;
  rearTireCompound: string;
  magnetDownforceG: number;
  weightGrams: number;
  bodyWeightGrams?: number;
  chassisWeightGrams?: number;
  ballastPlacement: BallastPlacement;
  ballastZones?: BallastZones;
  weightBalanceFrontPct?: number;
  chassisFloat: ChassisFloat;
  podFloat: PodFloat;
  frontWheelsContact: FrontWheelsContact;
  benchRollerRpm: number;
  benchRollerDiameterMm: number;
  benchMotorRpm: number;
  benchSpeedKmh: number;
  benchIndexPct: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CarInput = Omit<Car, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface Track {
  id: string;
  ownerId: string;
  name: string;
  trackType: TrackType;
  laneCount: LaneCount;
  lengthMeters: number;
  voltage: number;
  gripLevel: GripLevel;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TrackInput = Omit<Track, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface LaneResult {
  lane: number;
  bestLapSec: number;
  avgLapSec: number;
  deslots: number;
  note: string;
}

export interface SetupSnapshot {
  raceClass?: RaceClass;
  podType: PodType;
  pinionTeeth: number;
  gearTeeth: number;
  rearTireDiameterMm: number;
  rearTireWidthMm: number;
  magnetDownforceG: number;
  ballastPlacement: BallastPlacement;
  ballastZones?: BallastZones;
  weightBalanceFrontPct?: number;
  chassisFloat: ChassisFloat;
  podFloat: PodFloat;
  frontWheelsContact: FrontWheelsContact;
  motorRpm: number;
  benchMotorRpm: number;
  benchIndexPct: number;
}

export interface TestSession {
  id: string;
  ownerId: string;
  carId: string;
  carName: string;
  carBrand: string;
  trackId: string;
  trackName: string;
  trackType: TrackType;
  laneCount: LaneCount;
  sessionLabel: string;
  testedAt: string;
  lanes: LaneResult[];
  bestLapSec: number;
  avgLapSec: number;
  bestLane: number;
  laneSpreadSec: number;
  totalDeslots: number;
  setupSnapshot: SetupSnapshot;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TestSessionInput = {
  car: Car;
  track: Track;
  sessionLabel: string;
  testedAt: string;
  lanes: LaneResult[];
  notes: string;
};

export interface UserPrefs {
  ownerId: string;
  defaultRollerDiameterMm: number;
  demoSeeded: boolean;
  updatedAt?: unknown;
}

export type AppSection = 'overview' | 'bench' | 'garage' | 'tracks' | 'compare' | 'guide';
