import type { Car, TestSession, Track, TrackType } from '../types';
import { formatNum } from './calculations';

export interface TrackGuide {
  trackType: TrackType;
  surfaceSummary: string;
  keyCharacteristics: string[];
  recommendedPod: string;
  recommendedChassisFloat: string;
  recommendedPodFloat: string;
  recommendedFrontWheels: string;
  recommendedMagnetRange: string;
  recommendedBallast: string;
  recommendedTires: string;
}

export const TRACK_GUIDES: Record<TrackType, TrackGuide> = {
  Ninco: {
    trackType: 'Ninco',
    surfaceSummary: 'Hoge mechanische grip, diepe sleuf en relatief hobbelige voegen tussen de baandelen.',
    keyCharacteristics: [
      'Agressieve grip zorgt voor snel kantelen (grip-roll) als het zwaartepunt te hoog ligt.',
      'Kleine hoogteverschillen bij naden vereisen extra body- en motorpod-float.',
      'Minder afhankelijk van zware magneet; te veel downforce maakt de auto nerveus.',
    ],
    recommendedPod: 'Anglewinder of Sidewinder voor soepele trekkracht uit technische bochten.',
    recommendedChassisFloat: 'Medium tot volle float (½ – 1 slag los) om trillingen op naden op te vangen.',
    recommendedPodFloat: 'Volle float (1 slag) of alleen voorste schroeven voor maximale bochtstabiliteit.',
    recommendedFrontWheels: 'Raken licht (tripod) of zero-grip/O-ringen om sturen soepel te houden zonder te happen.',
    recommendedMagnetRange: '0–120 g (geen of lichte magneet; laat de mechanische grip het werk doen).',
    recommendedBallast: 'Zijkanten (L+R) of Midden / Chassis, zo laag mogelijk tegen omvallen.',
    recommendedTires: 'Bredere band (9,5–11 mm), afgeronde buitenrand tegen grip-roll; medium rubber of urethaan.',
  },
  Hout: {
    trackType: 'Hout',
    surfaceSummary: 'Vlakke baan met koperen braid: GEEN magneetwerking. Puur mechanische balans en tractie.',
    keyCharacteristics: [
      'Magneten hebben geen enkele functie en voegen alleen ongunstig gewicht toe.',
      'Gewichtsverdeling en perfect afgedraaide (getruede) banden bepalen de rondetijd.',
      'Soepele float dempt wheel-hop en houdt het guide-blad rustig in de sleuf.',
    ],
    recommendedPod: 'Anglewinder of Inline/Sidewinder met soepele, rustige motoropbouw (20.000–23.000 RPM).',
    recommendedChassisFloat: 'Volle float (1 slag) of zeer los zodat de body los kan werken als demper.',
    recommendedPodFloat: 'Volle float (1 slag) of getaped / zwevend tegen chatter in lange bochten.',
    recommendedFrontWheels: 'Raken licht (tripod) met zero-grip of licht opgeruwd tegen duiken bij aanremmen.',
    recommendedMagnetRange: '0 g (verwijder magneet volledig voor betere balans en lager zwaartepunt).',
    recommendedBallast: 'Voor-midden en zijkanten (L+R) om neus in de sleuf te houden en kantelen te voorkomen.',
    recommendedTires: 'Getruede urethaan, Shore 22–28 rubber of silicone (afhankelijk van baanverf).',
  },
  Carrera: {
    trackType: 'Carrera',
    surfaceSummary: 'Breed, hard en glad plastic met brede roestvaststalen rails (sterke magneetwerking).',
    keyCharacteristics: [
      'Zonder magneet is het oppervlak glad; met magneet zijn zeer hoge bochtsnelheden mogelijk.',
      'Brede baandelen met lange rechte stukken belonen een goede topsnelheid en lage rollout-weerstand.',
      'Voorwielen raken graag de baan om duiken op de neus bij hard remmen te beperken.',
    ],
    recommendedPod: 'Sidewinder of Anglewinder met hogere ratio voor topsnelheid op lange stukken.',
    recommendedChassisFloat: 'Licht los (¼ slag) tot medium float (½ slag) — te los kan trillen bij magneetkracht.',
    recommendedPodFloat: 'Licht los (¼ slag) bij hoge magneet, of medium (½ slag) bij no-mag rijden.',
    recommendedFrontWheels: 'Raken vol of raken licht voor stabiele geleiding bij hoge snelheid.',
    recommendedMagnetRange: '180–450 g (indien magneetklasse) of 0 g met zeer zacht rubber/urethaan.',
    recommendedBallast: 'Geen lood bij sterke magneet; bij no-mag Voor-midden voor tractie en rembalans.',
    recommendedTires: 'Zacht rubber / urethaan (10–11,5 mm breed) om glijden op glad plastic te verminderen.',
  },
  Scaleauto: {
    trackType: 'Scaleauto',
    surfaceSummary: 'Zeer vlak, breed clubcircuit met gelijkmatige gemiddeld-tot-hoge grip.',
    keyCharacteristics: [
      'Vlak oppervlak laat strakkere float en nauwkeurigere band-speling toe.',
      'Consistentie per ronde telt zwaar; balans in zowel linker- als rechterbochten is essentieel.',
      'Nauwkeurig gekozen tandwielverhouding haalt veel winst uit de uitacceleratie.',
    ],
    recommendedPod: 'Anglewinder voor GT/LMP snelheid, Inline voor klassieke stabiliteit.',
    recommendedChassisFloat: 'Licht los (¼ slag) tot medium float (½ slag) — precies op vlakke banen.',
    recommendedPodFloat: 'Medium float (½ slag) voor strakke tractie zonder springen.',
    recommendedFrontWheels: 'Raken licht (tripod) of onafhankelijke vooras met minimale rolweerstand.',
    recommendedMagnetRange: '0–150 g (meestal no-mag of gelimiteerde magneetklasse).',
    recommendedBallast: 'Rondom gebalanceerd of Midden / Chassis voor strakke gewichtsverdeling.',
    recommendedTires: 'Medium-zacht rubber of schuim (afhankelijk van reglement), rond afgebraamd op rand.',
  },
  Policar: {
    trackType: 'Policar',
    surfaceSummary: 'Vlakke baan met fijne textuur, iets gladder dan Ninco maar zeer voorspelbaar.',
    keyCharacteristics: [
      'Fijne structuur vraagt om schone, goed getruede banden voor constante rondetijden.',
      'Naden zijn strak, dus minder extreme float nodig dan op Ninco.',
      'Goede baan voor zowel klassiekers/F1 (Inline) als moderne GT-wagens.',
    ],
    recommendedPod: 'Inline of Sidewinder voor soepele controle; Anglewinder voor hoog vermogen.',
    recommendedChassisFloat: 'Medium float (½ slag) geeft precies genoeg kantelruimte zonder slingeren.',
    recommendedPodFloat: 'Licht los (¼ slag) tot medium float (½ slag).',
    recommendedFrontWheels: 'Raken licht (tripod) om het guide-blad rustig te houden.',
    recommendedMagnetRange: '0–180 g (afhankelijk van klasse; niet overdrijven bij lichte auto’s).',
    recommendedBallast: 'Voor-midden of Midden / Chassis tegen uitbreken in snelle doordraaiers.',
    recommendedTires: 'Zacht rubber (Shore 20–25) of urethaan voor constante grip op fijne textuur.',
  },
  'Scalextric Sport': {
    trackType: 'Scalextric Sport',
    surfaceSummary: 'Gemiddeld glad plastic, relatief smalle rijlijnen met merkbare rail-invloed.',
    keyCharacteristics: [
      'Compacte bochten maken trekkracht (kortere ratio) belangrijker dan pure topsnelheid.',
      'Buitenzijde van banden wil snel happen in krappe hairpins — randjes afronden helpt direct.',
    ],
    recommendedPod: 'Sidewinder of Inline voor gecontroleerd vermogen in krappe bochten.',
    recommendedChassisFloat: 'Licht los (¼ slag) tot medium float (½ slag).',
    recommendedPodFloat: 'Medium float (½ slag) voor rustige exit uit hairpins.',
    recommendedFrontWheels: 'Raken licht (tripod) of zero-grip voorwielen.',
    recommendedMagnetRange: '120–300 g (magneetklasse) of 0 g met veel geduld en zacht rubber.',
    recommendedBallast: 'Voor-midden (bij no-mag) om te voorkomen dat de neus uit de sleuf klimt.',
    recommendedTires: 'Zacht rubber / urethaan (9–10 mm) met licht afgeronde buitenwangen.',
  },
  Overig: {
    trackType: 'Overig',
    surfaceSummary: 'Algemeen circuitprofiel — stem float, banden en gear ratio af op je eerste testrondjes.',
    keyCharacteristics: [
      'Begin met medium float (½ slag) en test daarna stap voor stap losser of strakker.',
      'Noteer deslots per spoor om direct te zien waar de auto te nerveus of te stijf is.',
    ],
    recommendedPod: 'Anglewinder of Sidewinder als veelzijdige allround basis.',
    recommendedChassisFloat: 'Medium float (½ slag).',
    recommendedPodFloat: 'Medium float (½ slag).',
    recommendedFrontWheels: 'Raken licht (tripod).',
    recommendedMagnetRange: 'Afhankelijk van baanmateriaal en klasse-reglement.',
    recommendedBallast: 'Midden / Chassis of Voor-midden.',
    recommendedTires: 'Medium rubber of urethaan, goed recht afgedraaid.',
  },
};

export interface AdviceItem {
  severity: 'ok' | 'tip' | 'warning';
  category: string;
  title: string;
  detail: string;
}

export function generateCarTrackAdvice(
  car: Car,
  track: Track,
  allSessions: TestSession[]
): AdviceItem[] {
  const items: AdviceItem[] = [];
  const t = track.trackType;

  // 1. H&B Bench motor efficiency check
  if (car.benchRollerRpm > 0 && car.benchIndexPct > 0) {
    if (car.benchIndexPct >= 92) {
      items.push({
        severity: 'ok',
        category: 'H&B Bench',
        title: `Motor levert ${formatNum(car.benchIndexPct, 1)}% van fabrieksopgave`,
        detail: `Uitstekende efficiëntie (${formatNum(car.benchMotorRpm, 0)} t.o.v. ${formatNum(car.motorRpm, 0)} RPM). Geen mechanische verliezen of overmatige slip zichtbaar.`,
      });
    } else if (car.benchIndexPct >= 82) {
      items.push({
        severity: 'tip',
        category: 'H&B Bench',
        title: `Index ${formatNum(car.benchIndexPct, 1)}% — normale slijtage of lichte weerstand`,
        detail: `Controleer pinion/gear-speling (mesh), smering van de aslagertjes en schoonheid van de braids als je meer topsnelheid zoekt.`,
      });
    } else {
      items.push({
        severity: 'warning',
        category: 'H&B Bench',
        title: `Lage H&B index (${formatNum(car.benchIndexPct, 1)}%)`,
        detail: `De berekende motor-RPM (${formatNum(car.benchMotorRpm, 0)}) ligt flink onder de opgave (${formatNum(car.motorRpm, 0)}). Mogelijke oorzaken: banden slippen op de 25 mm rollers, vuile koolborstels, zwaarlopende lagers of te krappe tandwielspeling.`,
      });
    }
  } else {
    items.push({
      severity: 'tip',
      category: 'H&B Bench',
      title: 'Nog geen H&B Bench meting gekoppeld',
      detail: 'Meet deze auto op de 25 mm rollers en sla de meting op om de echte motor-RPM en snelheidsindex te bewaken.',
    });
  }

  // 2. Magnet Marshal check per track type
  if (t === 'Hout' && car.magnetDownforceG > 0) {
    items.push({
      severity: 'warning',
      category: 'Magneet',
      title: `Magneet (${car.magnetDownforceG} g) werkt niet op houten baan`,
      detail: 'Een houten baan heeft koperen braids zonder staal. Verwijder de magneet om dood gewicht te besparen en bouw mechanische grip op met lood en bandkeuze.',
    });
  } else if (t === 'Ninco' && car.magnetDownforceG > 200) {
    items.push({
      severity: 'warning',
      category: 'Magneet',
      title: `Hoge magneetkracht (${car.magnetDownforceG} g) voor Ninco`,
      detail: 'Ninco heeft van zichzelf veel grip. Een zware magneet maakt het rijgedrag op de oneffen voegen onvoorspelbaar ("snap out") en remt acceleratie af. Probeer 0–120 g.',
    });
  } else if (t === 'Carrera' && car.magnetDownforceG === 0 && track.gripLevel === 'Laag / Stoffig') {
    items.push({
      severity: 'tip',
      category: 'Magneet',
      title: 'Zonder magneet op gladde Carrera baan',
      detail: 'Maak de achterbanden extra schoon, verlaag de overbrenging (1 tand minder op de pinion) tegen wielspin en leg lood voor-midden voor rustige bochten.',
    });
  } else {
    items.push({
      severity: 'ok',
      category: 'Magneet',
      title: `Magneetwaarde (${car.magnetDownforceG} g) passend bij ${t}`,
      detail: `Richtlijn voor ${t}: ${TRACK_GUIDES[t].recommendedMagnetRange}`,
    });
  }

  // 3. Chassis & Pod float check
  if (t === 'Ninco' || t === 'Hout') {
    const tightChassis = car.chassisFloat === 'Vast (0 slagen)' || car.chassisFloat === 'Licht los (¼ slag)';
    if (tightChassis) {
      items.push({
        severity: 'warning',
        category: 'Float & Schroeven',
        title: `Chassis staat te strak voor ${t}`,
        detail: `Nu ingesteld op "${car.chassisFloat}". Draai de body-/chassisschroeven ½ tot 1 slag los zodat trillingen op ${t} worden gedempt en de auto minder snel kantelt.`,
      });
    } else {
      items.push({
        severity: 'ok',
        category: 'Float & Schroeven',
        title: `Chassis-float ("${car.chassisFloat}") past goed op ${t}`,
        detail: `Goede basis om ${t === 'Ninco' ? 'naden op te vangen' : 'chatter en wheel-hop te dempen'}.`,
      });
    }

    if (car.podFloat === 'Vast (0 slagen)') {
      items.push({
        severity: 'tip',
        category: 'Motorpod',
        title: `Motorpod staat vast op ${t}`,
        detail: 'Op Ninco en hout wint een losser gedraaide of zwevende pod (½–1 slag of alleen voorste schroeven) bijna altijd grip bij het uitaccelereren.',
      });
    }
  } else if (t === 'Scaleauto' || t === 'Carrera') {
    if (car.chassisFloat === 'Zeer los (>1 slag / tape)' && car.magnetDownforceG >= 200) {
      items.push({
        severity: 'tip',
        category: 'Float & Schroeven',
        title: 'Erg losse body bij sterke magneetkracht',
        detail: 'Bij veel downforce op een vlakke baan kan een te losse body klapperen. Probeer ¼ of ½ slag voor strakker insturen.',
      });
    } else {
      items.push({
        severity: 'ok',
        category: 'Float & Schroeven',
        title: `Float-setup (${car.chassisFloat} / ${car.podFloat}) klopt voor ${t}`,
        detail: TRACK_GUIDES[t].recommendedPodFloat,
      });
    }
  }

  // 4. Front wheels check
  if (t === 'Ninco' && car.frontWheelsContact === 'Raken vol') {
    items.push({
      severity: 'tip',
      category: 'Voorwielen',
      title: 'Voorwielen raken vol op Ninco',
      detail: 'Op het hoge-grip oppervlak van Ninco kunnen volledig dragende voorbanden remmen in de bocht ("onderstuur"). Test "Raken licht (tripod)" of O-ringen.',
    });
  } else if (t === 'Carrera' && car.frontWheelsContact === 'Raken niet (vrij)') {
    items.push({
      severity: 'tip',
      category: 'Voorwielen',
      title: 'Vrije voorwielen op hoge snelheidsbaan Carrera',
      detail: 'Zonder steun van de vooras kan de neus bij hard remmen op de guide duiken. Controleer de guide-hoogte zodat de auto vlak blijft.',
    });
  }

  // 5. Rear tire width vs track grip-roll risk
  if (t === 'Ninco' && car.rearTireWidthMm < 9.5) {
    items.push({
      severity: 'tip',
      category: 'Achterbanden',
      title: `Smalle achterband (${formatNum(car.rearTireWidthMm, 1)} mm) op Ninco`,
      detail: 'Bredere achterbanden (9,5–11 mm) met licht afgeronde buitenranden verhogen de stabiliteit en verminderen grip-roll op Ninco merkbaar.',
    });
  }

  // 6. Ballast check on wood
  if (t === 'Hout' && car.ballastPlacement === 'Geen lood') {
    items.push({
      severity: 'warning',
      category: 'Lood & Balans',
      title: 'Geen lood geplaatst voor houten baan',
      detail: 'Op een houten baan helpt een kleine hoeveelheid lood (3–8 g) bij Voor-midden of Zijkanten (L+R) enorm om de guide in de sleuf te houden.',
    });
  }

  // 7. Data-driven tip from existing tests on the SAME track or SAME trackType!
  const sameTrackSessions = allSessions.filter((s) => s.trackId === track.id);
  const pool =
    sameTrackSessions.length >= 2
      ? sameTrackSessions
      : allSessions.filter((s) => s.trackType === track.trackType);

  if (pool.length >= 2) {
    const fastest = [...pool].sort((a, b) => a.bestLapSec - b.bestLapSec)[0];
    if (fastest.carId !== car.id) {
      items.push({
        severity: 'tip',
        category: 'Eigen testdata',
        title: `Snelste referentie op ${sameTrackSessions.length >= 2 ? track.name : track.trackType}: ${fastest.carName} (${formatNum(fastest.bestLapSec, 3)} s)`,
        detail: `Die run reed met ${fastest.setupSnapshot.podType}, ${fastest.setupSnapshot.pinionTeeth}/${fastest.setupSnapshot.gearTeeth} tandwielen, ${fastest.setupSnapshot.magnetDownforceG} g magneet, chassis ${fastest.setupSnapshot.chassisFloat} en lood: ${fastest.setupSnapshot.ballastPlacement}.`,
      });
    } else {
      items.push({
        severity: 'ok',
        category: 'Eigen testdata',
        title: `Deze auto heeft het snelste record (${formatNum(fastest.bestLapSec, 3)} s)`,
        detail: `Gereden op ${fastest.trackName} met ${fastest.setupSnapshot.pinionTeeth}/${fastest.setupSnapshot.gearTeeth} en ${fastest.setupSnapshot.chassisFloat}. Gebruik dit als referentie voor andere auto’s.`,
      });
    }
  }

  return items;
}

export interface SetupGroupStat {
  label: string;
  count: number;
  bestLap: number;
  avgLap: number;
}

export function groupSessionsBy<K extends keyof TestSession['setupSnapshot']>(
  sessions: TestSession[],
  key: K
): SetupGroupStat[] {
  const buckets = new Map<string, { best: number; sum: number; count: number }>();
  for (const s of sessions) {
    const raw = String(s.setupSnapshot[key]);
    const current = buckets.get(raw) ?? { best: Infinity, sum: 0, count: 0 };
    current.best = Math.min(current.best, s.bestLapSec);
    current.sum += s.avgLapSec;
    current.count += 1;
    buckets.set(raw, current);
  }
  return Array.from(buckets.entries())
    .map(([label, stats]) => ({
      label,
      count: stats.count,
      bestLap: stats.best,
      avgLap: stats.sum / stats.count,
    }))
    .sort((a, b) => a.bestLap - b.bestLap);
}
