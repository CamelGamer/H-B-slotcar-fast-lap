import type { Car, TestSession, Track, TrackType } from '../types';
import { formatNum, formatWeightBalance, normalizeBallastZones, sumBallastZones } from './calculations';
import { getActiveLang, translateEnum, type Language } from './i18n';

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

export const TRACK_GUIDES_EN: Record<TrackType, TrackGuide> = {
  Ninco: {
    trackType: 'Ninco',
    surfaceSummary: 'High mechanical grip, deep slot, and relatively bumpy joints between track sections.',
    keyCharacteristics: [
      'Aggressive grip causes tip-over (grip-roll) if the center of gravity is too high.',
      'Small height steps at joints call for extra body and motor pod float.',
      'Less dependent on heavy magnets; excessive downforce makes the car nervous.',
    ],
    recommendedPod: 'Anglewinder or Sidewinder for smooth drive out of technical corners.',
    recommendedChassisFloat: 'Medium to full float (½–1 turn loose) to absorb vibrations over joints.',
    recommendedPodFloat: 'Full float (1 turn) or front screws only for maximum corner stability.',
    recommendedFrontWheels: 'Light contact (tripod) or zero-grip/O-rings to keep steering smooth without biting.',
    recommendedMagnetRange: '0–120 g (no or light magnet; let mechanical grip do the work).',
    recommendedBallast: 'Sides (L+R) or Mid / Chassis, mounted as low as possible against tipping.',
    recommendedTires: 'Wider rear tire (9.5–11 mm), rounded outer edge to fight grip-roll; medium rubber or urethane.',
  },
  Hout: {
    trackType: 'Hout',
    surfaceSummary: 'Flat routed surface with copper braid: NO magnetic attraction. Pure mechanical balance and traction.',
    keyCharacteristics: [
      'Magnets do nothing here and only add dead, unfavorable weight.',
      'Weight distribution and properly trued tires dictate your lap times.',
      'Smooth float damps wheel-hop and keeps the guide blade calm in the slot.',
    ],
    recommendedPod: 'Anglewinder or Inline/Sidewinder with smooth, linear power delivery (20,000–23,000 RPM).',
    recommendedChassisFloat: 'Full float (1 turn) or very loose so the body works as a damper.',
    recommendedPodFloat: 'Full float (1 turn) or taped / floating against chatter in long sweepers.',
    recommendedFrontWheels: 'Light contact (tripod) with zero-grip or lightly trued fronts to prevent nose-diving.',
    recommendedMagnetRange: '0 g (remove the magnet completely for better balance and lower CoG).',
    recommendedBallast: 'Front-mid and sides (L+R) to keep the nose planted and resist rolling.',
    recommendedTires: 'Trued urethane, Shore 22–28 rubber, or silicone (depending on track paint).',
  },
  Carrera: {
    trackType: 'Carrera',
    surfaceSummary: 'Wide, hard, smooth plastic with broad stainless steel rails (strong magnetic pull).',
    keyCharacteristics: [
      'Without magnets the surface is slippery; with magnets very high cornering speeds are possible.',
      'Wide sections with long straights reward top speed and low rollout resistance.',
      'Front wheels should touch the track slightly to limit nose-diving under hard braking.',
    ],
    recommendedPod: 'Sidewinder or Anglewinder with a taller ratio for speed on long straights.',
    recommendedChassisFloat: 'Slightly loose (¼ turn) to medium float (½ turn) — too loose vibrates under heavy magnet.',
    recommendedPodFloat: 'Slightly loose (¼ turn) with high magnet, or medium (½ turn) for no-mag racing.',
    recommendedFrontWheels: 'Full or light contact for steady guidance at high speed.',
    recommendedMagnetRange: '180–450 g (magnet class) or 0 g with very soft rubber/urethane.',
    recommendedBallast: 'No ballast with strong magnet; for no-mag add Front-mid for traction and braking balance.',
    recommendedTires: 'Soft rubber / urethane (10–11.5 mm wide) to cut sliding on smooth plastic.',
  },
  Scaleauto: {
    trackType: 'Scaleauto',
    surfaceSummary: 'Very flat, wide club track with consistent medium-to-high grip.',
    keyCharacteristics: [
      'The flat surface allows tighter float and finer tire clearance.',
      'Lap-to-lap consistency matters heavily; left/right balance is essential.',
      'Precisely tuned gear ratios unlock big gains on corner exits.',
    ],
    recommendedPod: 'Anglewinder for GT/LMP pace, Inline for classic stability.',
    recommendedChassisFloat: 'Slightly loose (¼ turn) to medium float (½ turn) — precise on flat tracks.',
    recommendedPodFloat: 'Medium float (½ turn) for clean traction without hopping.',
    recommendedFrontWheels: 'Light contact (tripod) or independent front axle for minimal rolling drag.',
    recommendedMagnetRange: '0–150 g (typically no-mag or limited magnet class).',
    recommendedBallast: 'Balanced all-around or Mid / Chassis for neutral weight distribution.',
    recommendedTires: 'Medium-soft rubber or foam (per class rules), lightly chamfered outer edges.',
  },
  Policar: {
    trackType: 'Policar',
    surfaceSummary: 'Flat track with fine texture, slightly slicker than Ninco yet very predictable.',
    keyCharacteristics: [
      'Fine texture demands clean, freshly trued tires for consistent lap times.',
      'Joints are tight, so less extreme float is needed compared to Ninco.',
      'Great surface for both classics/F1 (Inline) and modern GT cars.',
    ],
    recommendedPod: 'Inline or Sidewinder for smooth control; Anglewinder for higher power.',
    recommendedChassisFloat: 'Medium float (½ turn) gives just enough roll without wobbling.',
    recommendedPodFloat: 'Slightly loose (¼ turn) to medium float (½ turn).',
    recommendedFrontWheels: 'Light contact (tripod) to keep the guide calm.',
    recommendedMagnetRange: '0–180 g (depends on class; avoid over-magnetizing light cars).',
    recommendedBallast: 'Front-mid or Mid / Chassis to prevent snap oversteer in fast sweepers.',
    recommendedTires: 'Soft rubber (Shore 20–25) or urethane for reliable grip on fine texture.',
  },
  'Scalextric Sport': {
    trackType: 'Scalextric Sport',
    surfaceSummary: 'Moderately smooth plastic, narrower lanes with noticeable rail magnetic effect.',
    keyCharacteristics: [
      'Compact corners make acceleration (shorter gearing) more valuable than pure top speed.',
      'Outer tire edges tend to catch in tight hairpins — rounding them helps immediately.',
    ],
    recommendedPod: 'Sidewinder or Inline for controlled power through tight bends.',
    recommendedChassisFloat: 'Slightly loose (¼ turn) to medium float (½ turn).',
    recommendedPodFloat: 'Medium float (½ turn) for composed hairpin exits.',
    recommendedFrontWheels: 'Light contact (tripod) or zero-grip fronts.',
    recommendedMagnetRange: '120–300 g (magnet class) or 0 g with patience and soft rubber.',
    recommendedBallast: 'Front-mid (no-mag) to keep the nose from climbing out of the slot.',
    recommendedTires: 'Soft rubber / urethane (9–10 mm) with lightly rounded outer sidewalls.',
  },
  Overig: {
    trackType: 'Overig',
    surfaceSummary: 'General circuit profile — tune float, tires, and gear ratio from your initial test laps.',
    keyCharacteristics: [
      'Start with medium float (½ turn) and test looser or tighter one step at a time.',
      'Record deslots per lane to quickly spot where the car feels nervous or stiff.',
    ],
    recommendedPod: 'Anglewinder or Sidewinder as a versatile baseline.',
    recommendedChassisFloat: 'Medium float (½ turn).',
    recommendedPodFloat: 'Medium float (½ turn).',
    recommendedFrontWheels: 'Light contact (tripod).',
    recommendedMagnetRange: 'Depends on track surface and class regulations.',
    recommendedBallast: 'Mid / Chassis or Front-mid.',
    recommendedTires: 'Medium rubber or urethane, trued straight.',
  },
};

export function getTrackGuide(trackType: TrackType, lang: Language = getActiveLang()): TrackGuide {
  return lang === 'en' ? TRACK_GUIDES_EN[trackType] : TRACK_GUIDES[trackType];
}

export interface AdviceItem {
  severity: 'ok' | 'tip' | 'warning';
  category: string;
  title: string;
  detail: string;
}

export function generateCarTrackAdvice(
  car: Car,
  track: Track,
  allSessions: TestSession[],
  langOverride?: Language
): AdviceItem[] {
  const lang = langOverride ?? getActiveLang();
  const isEn = lang === 'en';
  const items: AdviceItem[] = [];
  const t = track.trackType;
  const trackLabel = translateEnum(t, lang);
  const guide = getTrackGuide(t, lang);

  // 1. H&B Bench motor efficiency check
  if (car.benchRollerRpm > 0 && car.benchIndexPct > 0) {
    if (car.benchIndexPct >= 92) {
      items.push({
        severity: 'ok',
        category: 'H&B Bench',
        title: isEn
          ? `Motor delivers ${formatNum(car.benchIndexPct, 1, lang)}% of rated RPM`
          : `Motor levert ${formatNum(car.benchIndexPct, 1, lang)}% van fabrieksopgave`,
        detail: isEn
          ? `Excellent efficiency (${formatNum(car.benchMotorRpm, 0, lang)} vs. ${formatNum(car.motorRpm, 0, lang)} RPM). No noticeable mechanical drag or excessive slip.`
          : `Uitstekende efficiëntie (${formatNum(car.benchMotorRpm, 0, lang)} t.o.v. ${formatNum(car.motorRpm, 0, lang)} RPM). Geen mechanische verliezen of overmatige slip zichtbaar.`,
      });
    } else if (car.benchIndexPct >= 82) {
      items.push({
        severity: 'tip',
        category: 'H&B Bench',
        title: isEn
          ? `Index ${formatNum(car.benchIndexPct, 1, lang)}% — normal wear or light drag`
          : `Index ${formatNum(car.benchIndexPct, 1, lang)}% — normale slijtage of lichte weerstand`,
        detail: isEn
          ? 'Check pinion/gear mesh, axle bearing lubrication, and braid cleanliness if you are chasing higher top speed.'
          : 'Controleer pinion/gear-speling (mesh), smering van de aslagertjes en schoonheid van de braids als je meer topsnelheid zoekt.',
      });
    } else {
      items.push({
        severity: 'warning',
        category: 'H&B Bench',
        title: isEn
          ? `Low H&B index (${formatNum(car.benchIndexPct, 1, lang)}%)`
          : `Lage H&B index (${formatNum(car.benchIndexPct, 1, lang)}%)`,
        detail: isEn
          ? `Calculated motor RPM (${formatNum(car.benchMotorRpm, 0, lang)}) sits well below rated RPM (${formatNum(car.motorRpm, 0, lang)}). Likely causes: tires slipping on the 25 mm rollers, dirty brushes, tight bearings, or overly tight gear mesh.`
          : `De berekende motor-RPM (${formatNum(car.benchMotorRpm, 0, lang)}) ligt flink onder de opgave (${formatNum(car.motorRpm, 0, lang)}). Mogelijke oorzaken: banden slippen op de 25 mm rollers, vuile koolborstels, zwaarlopende lagers of te krappe tandwielspeling.`,
      });
    }
  } else {
    items.push({
      severity: 'tip',
      category: 'H&B Bench',
      title: isEn
        ? 'No H&B Bench reading linked yet'
        : 'Nog geen H&B Bench meting gekoppeld',
      detail: isEn
        ? 'Measure this car on the 25 mm rollers and save the reading to track true motor RPM and speed index.'
        : 'Meet deze auto op de 25 mm rollers en sla de meting op om de echte motor-RPM en snelheidsindex te bewaken.',
    });
  }

  // 2. Magnet Marshal check per track type
  if (t === 'Hout' && car.magnetDownforceG > 0) {
    items.push({
      severity: 'warning',
      category: isEn ? 'Magnet' : 'Magneet',
      title: isEn
        ? `Magnet (${car.magnetDownforceG} g) has no effect on a wood track`
        : `Magneet (${car.magnetDownforceG} g) werkt niet op houten baan`,
      detail: isEn
        ? 'Wood tracks use copper braids with no steel rails. Remove the magnet to save dead weight and build mechanical grip with ballast and tire choice.'
        : 'Een houten baan heeft koperen braids zonder staal. Verwijder de magneet om dood gewicht te besparen en bouw mechanische grip op met lood en bandkeuze.',
    });
  } else if (t === 'Ninco' && car.magnetDownforceG > 200) {
    items.push({
      severity: 'warning',
      category: isEn ? 'Magnet' : 'Magneet',
      title: isEn
        ? `High magnet force (${car.magnetDownforceG} g) for Ninco`
        : `Hoge magneetkracht (${car.magnetDownforceG} g) voor Ninco`,
      detail: isEn
        ? 'Ninco already has strong natural grip. A heavy magnet causes unpredictable snap-outs over uneven joints and hurts acceleration. Try 0–120 g.'
        : 'Ninco heeft van zichzelf veel grip. Een zware magneet maakt het rijgedrag op de oneffen voegen onvoorspelbaar ("snap out") en remt acceleratie af. Probeer 0–120 g.',
    });
  } else if (t === 'Carrera' && car.magnetDownforceG === 0 && track.gripLevel === 'Laag / Stoffig') {
    items.push({
      severity: 'tip',
      category: isEn ? 'Magnet' : 'Magneet',
      title: isEn
        ? 'No-mag on a slick Carrera track'
        : 'Zonder magneet op gladde Carrera baan',
      detail: isEn
        ? 'Keep rear tires spotless, drop gearing (1 tooth smaller pinion) to curb wheelspin, and place ballast front-mid for calmer cornering.'
        : 'Maak de achterbanden extra schoon, verlaag de overbrenging (1 tand minder op de pinion) tegen wielspin en leg lood voor-midden voor rustige bochten.',
    });
  } else {
    items.push({
      severity: 'ok',
      category: isEn ? 'Magnet' : 'Magneet',
      title: isEn
        ? `Magnet downforce (${car.magnetDownforceG} g) suits ${trackLabel}`
        : `Magneetwaarde (${car.magnetDownforceG} g) passend bij ${t}`,
      detail: isEn
        ? `Guideline for ${trackLabel}: ${guide.recommendedMagnetRange}`
        : `Richtlijn voor ${t}: ${guide.recommendedMagnetRange}`,
    });
  }

  // 3. Chassis & Pod float check
  if (t === 'Ninco' || t === 'Hout') {
    const tightChassis =
      car.chassisFloat === 'Vast (0 slagen)' || car.chassisFloat === 'Licht los (¼ slag)';
    const cfLabel = translateEnum(car.chassisFloat, lang);
    if (tightChassis) {
      items.push({
        severity: 'warning',
        category: isEn ? 'Float & Screws' : 'Float & Schroeven',
        title: isEn
          ? `Chassis is set too tight for ${trackLabel}`
          : `Chassis staat te strak voor ${t}`,
        detail: isEn
          ? `Currently set to "${cfLabel}". Back off the body/chassis screws by ½ to 1 turn so surface vibrations on ${trackLabel} are absorbed and tip-over is reduced.`
          : `Nu ingesteld op "${car.chassisFloat}". Draai de body-/chassisschroeven ½ tot 1 slag los zodat trillingen op ${t} worden gedempt en de auto minder snel kantelt.`,
      });
    } else {
      items.push({
        severity: 'ok',
        category: isEn ? 'Float & Screws' : 'Float & Schroeven',
        title: isEn
          ? `Chassis float ("${cfLabel}") suits ${trackLabel}`
          : `Chassis-float ("${car.chassisFloat}") past goed op ${t}`,
        detail: isEn
          ? `Good baseline to ${t === 'Ninco' ? 'absorb track joints' : 'damp chatter and wheel-hop'}.`
          : `Goede basis om ${t === 'Ninco' ? 'naden op te vangen' : 'chatter en wheel-hop te dempen'}.`,
      });
    }

    if (car.podFloat === 'Vast (0 slagen)') {
      items.push({
        severity: 'tip',
        category: isEn ? 'Motor pod' : 'Motorpod',
        title: isEn
          ? `Motor pod is tightened down on ${trackLabel}`
          : `Motorpod staat vast op ${t}`,
        detail: isEn
          ? 'On Ninco and wood tracks, a looser or floating pod (½–1 turn or front screws only) almost always gains exit grip.'
          : 'Op Ninco en hout wint een losser gedraaide of zwevende pod (½–1 slag of alleen voorste schroeven) bijna altijd grip bij het uitaccelereren.',
      });
    }
  } else if (t === 'Scaleauto' || t === 'Carrera') {
    if (car.chassisFloat === 'Zeer los (>1 slag / tape)' && car.magnetDownforceG >= 200) {
      items.push({
        severity: 'tip',
        category: isEn ? 'Float & Screws' : 'Float & Schroeven',
        title: isEn
          ? 'Very loose body with strong magnet force'
          : 'Erg losse body bij sterke magneetkracht',
        detail: isEn
          ? 'With heavy downforce on a flat surface, an overly loose body can chatter. Try ¼ or ½ turn for sharper turn-in.'
          : 'Bij veel downforce op een vlakke baan kan een te losse body klapperen. Probeer ¼ of ½ slag voor strakker insturen.',
      });
    } else {
      items.push({
        severity: 'ok',
        category: isEn ? 'Float & Screws' : 'Float & Schroeven',
        title: isEn
          ? `Float setup (${translateEnum(car.chassisFloat, lang)} / ${translateEnum(car.podFloat, lang)}) fits ${trackLabel}`
          : `Float-setup (${car.chassisFloat} / ${car.podFloat}) klopt voor ${t}`,
        detail: guide.recommendedPodFloat,
      });
    }
  }

  // 4. Front wheels check
  if (t === 'Ninco' && car.frontWheelsContact === 'Raken vol') {
    items.push({
      severity: 'tip',
      category: isEn ? 'Front wheels' : 'Voorwielen',
      title: isEn
        ? 'Front tires have full contact on Ninco'
        : 'Voorwielen raken vol op Ninco',
      detail: isEn
        ? 'On Ninco’s high-grip surface, heavily loaded front tires can scrub speed mid-corner (understeer). Test "Light contact (tripod)" or O-rings.'
        : 'Op het hoge-grip oppervlak van Ninco kunnen volledig dragende voorbanden remmen in de bocht ("onderstuur"). Test "Raken licht (tripod)" of O-ringen.',
    });
  } else if (t === 'Carrera' && car.frontWheelsContact === 'Raken niet (vrij)') {
    items.push({
      severity: 'tip',
      category: isEn ? 'Front wheels' : 'Voorwielen',
      title: isEn
        ? 'Free front wheels on a fast Carrera track'
        : 'Vrije voorwielen op hoge snelheidsbaan Carrera',
      detail: isEn
        ? 'With no front axle support, the nose can dive onto the guide under hard braking. Check guide depth so the car stays level.'
        : 'Zonder steun van de vooras kan de neus bij hard remmen op de guide duiken. Controleer de guide-hoogte zodat de auto vlak blijft.',
    });
  }

  // 5. Rear tire width vs track grip-roll risk
  if (t === 'Ninco' && car.rearTireWidthMm < 9.5) {
    items.push({
      severity: 'tip',
      category: isEn ? 'Rear tires' : 'Achterbanden',
      title: isEn
        ? `Narrow rear tire (${formatNum(car.rearTireWidthMm, 1, lang)} mm) on Ninco`
        : `Smalle achterband (${formatNum(car.rearTireWidthMm, 1, lang)} mm) op Ninco`,
      detail: isEn
        ? 'Wider rear tires (9.5–11 mm) with lightly rounded outer edges boost stability and noticeably cut grip-roll on Ninco.'
        : 'Bredere achterbanden (9,5–11 mm) met licht afgeronde buitenranden verhogen de stabiliteit en verminderen grip-roll op Ninco merkbaar.',
    });
  }

  // 6. Ballast & weight balance checks (4-zone + track-specific)
  const zones = car.ballastZones ? normalizeBallastZones(car.ballastZones) : null;
  const totalBallastG = zones ? sumBallastZones(zones) : 0;
  const frontPct =
    car.weightBalanceFrontPct !== undefined && Number.isFinite(car.weightBalanceFrontPct)
      ? car.weightBalanceFrontPct
      : undefined;
  const rearPct = frontPct !== undefined ? 100 - frontPct : undefined;

  if (rearPct !== undefined && rearPct > 68) {
    items.push({
      severity: 'warning',
      category: isEn ? 'Weight Balance' : 'Gewichtsbalans',
      title: isEn
        ? `Too rear-heavy (${formatWeightBalance(frontPct, lang)})`
        : `Te zwaar achterin (>68%): ${formatWeightBalance(frontPct, lang)}`,
      detail: isEn
        ? 'Too rear-heavy (>68%): risk of pendulum ("hammer") effect and the guide popping out of the slot. Move ballast forward toward the guide or front axle.'
        : 'Te zwaar achterin (>68%): risico op hamer-effect en uitwippen van de sleper. Verplaats lood verder naar voren richting vooras of sleper.',
    });
  }

  if (t === 'Ninco') {
    if (zones && zones.motorPodG > 0) {
      items.push({
        severity: 'warning',
        category: isEn ? 'Ballast & Balance' : 'Lood & Balans',
        title: isEn
          ? `${formatNum(zones.motorPodG, 1, lang)} g ballast on motor pod`
          : `${formatNum(zones.motorPodG, 1, lang)} g lood op de motorpod`,
        detail: isEn
          ? 'Ballast on the pod induces chatter sooner on bumpy Ninco surfaces; move it to the side wings of the main chassis.'
          : 'Lood op de pod geeft op hobbelig Ninco-wegdek sneller gestuiter; verplaats dit naar de zijvleugels van het hoofdchassis.',
      });
    }
    if (frontPct === undefined) {
      items.push({
        severity: 'tip',
        category: isEn ? 'Weight Balance' : 'Gewichtsbalans',
        title: isEn
          ? 'Target Ninco balance: ~38% / 62%'
          : 'Richtbalans Ninco: rond 38% / 62%',
        detail: isEn
          ? 'Measure front/rear weight balance in the Garage. Around 38% front / 62% rear keeps the nose planted while resisting grip-roll on Ninco.'
          : 'Meet de gewichtsbalans voor/achter en vul deze in bij de Garage. Rond 38% voor / 62% achter geeft rustig insturen zonder omrollen op Ninco.',
      });
    } else if (rearPct !== undefined && rearPct <= 68) {
      const inRange = frontPct >= 36 && frontPct <= 41;
      items.push({
        severity: inRange ? 'ok' : 'tip',
        category: isEn ? 'Weight Balance' : 'Gewichtsbalans',
        title: inRange
          ? isEn
            ? `Balance ${formatWeightBalance(frontPct, lang)} matches Ninco (~38/62%)`
            : `Balans ${formatWeightBalance(frontPct, lang)} past mooi bij Ninco (~38/62%)`
          : isEn
            ? `Balance ${formatWeightBalance(frontPct, lang)} — target ~38% / 62% for Ninco`
            : `Balans ${formatWeightBalance(frontPct, lang)} — richtwaarde Ninco is ~38% / 62%`,
        detail: inRange
          ? isEn
            ? 'Good front load to hold the guide steady with reliable rear grip.'
            : 'Sterke uitgangspositie: voldoende neusdruk voor de sleper en stabiele grip achter.'
          : isEn
            ? 'Fine-tune ballast between front guide zone and main chassis side wings to approach 38% front / 62% rear.'
            : 'Verfijn het lood tussen de vooras/sleper-zone en de zijvleugels van het hoofdchassis richting 38% voor / 62% achter.',
      });
    }
  } else if (t === 'Policar') {
    if (zones && zones.chassisWingsG > 0 && zones.chassisWingsG >= zones.motorPodG + zones.chassisCenterG) {
      items.push({
        severity: 'tip',
        category: isEn ? 'Ballast & Balance' : 'Lood & Balans',
        title: isEn
          ? 'Ballast mostly on outer wings for Policar'
          : 'Lood zit vooral aan de buitenranden',
        detail: isEn
          ? 'On smoother Policar tracks, placing ballast centrally in front of or on the motor pod unlocks sharper, more direct rear traction.'
          : 'Tip voor Policar: verplaats lood centraal vóór of op de motorpod voor directe achtertractie op het gladdere Policar-wegdek.',
      });
    }
    if (frontPct === undefined) {
      items.push({
        severity: 'tip',
        category: isEn ? 'Weight Balance' : 'Gewichtsbalans',
        title: isEn
          ? 'Target Policar balance: ~35% / 65%'
          : 'Richtbalans Policar: rond 35% / 65%',
        detail: isEn
          ? 'Measure front/rear balance in the Garage. Around 35% front / 65% rear delivers strong corner-exit bite on Policar without exceeding 68% rear.'
          : 'Meet de gewichtsbalans en vul deze in bij de Garage. Rond 35% voor / 65% achter levert directe achtertractie op Policar (blijf onder 68% achter).',
      });
    } else if (rearPct !== undefined && rearPct <= 68) {
      const inRange = frontPct >= 33 && frontPct <= 38;
      items.push({
        severity: inRange ? 'ok' : 'tip',
        category: isEn ? 'Weight Balance' : 'Gewichtsbalans',
        title: inRange
          ? isEn
            ? `Balance ${formatWeightBalance(frontPct, lang)} matches Policar (~35/65%)`
            : `Balans ${formatWeightBalance(frontPct, lang)} past mooi bij Policar (~35/65%)`
          : isEn
            ? `Balance ${formatWeightBalance(frontPct, lang)} — target ~35% / 65% for Policar`
            : `Balans ${formatWeightBalance(frontPct, lang)} — richtwaarde Policar is ~35% / 65%`,
        detail: inRange
          ? isEn
            ? 'Ideal rear-biased traction for Policar while staying safely below the 68% rear limit.'
            : 'Ideale tractieverdeling voor Policar en veilig onder de grens van 68% achter.'
          : isEn
            ? 'Adjust central chassis or motor pod ballast toward 35% front / 65% rear (never above 68% rear).'
            : 'Stel het lood centraal in het chassis of vóór/op de pod af richting 35% voor / 65% achter (niet boven 68% achter).',
      });
    }
  } else if (t === 'Hout' && totalBallastG <= 0 && car.ballastPlacement === 'Geen lood') {
    items.push({
      severity: 'warning',
      category: isEn ? 'Ballast & Balance' : 'Lood & Balans',
      title: isEn
        ? 'No ballast fitted for wood track'
        : 'Geen lood geplaatst voor houten baan',
      detail: isEn
        ? 'On a wood track, a small amount of ballast (3–8 g) behind the guide or on the chassis side wings goes a long way to keeping the guide planted.'
        : 'Op een houten baan helpt een kleine hoeveelheid lood (3–8 g) achter de sleper of op de zijvleugels enorm om de guide in de sleuf te houden.',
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
        category: isEn ? 'Your test data' : 'Eigen testdata',
        title: isEn
          ? `Fastest benchmark on ${sameTrackSessions.length >= 2 ? track.name : trackLabel}: ${fastest.carName} (${formatNum(fastest.bestLapSec, 3, lang)} s)`
          : `Snelste referentie op ${sameTrackSessions.length >= 2 ? track.name : track.trackType}: ${fastest.carName} (${formatNum(fastest.bestLapSec, 3, lang)} s)`,
        detail: isEn
          ? `That run used ${fastest.setupSnapshot.podType}, ${fastest.setupSnapshot.pinionTeeth}/${fastest.setupSnapshot.gearTeeth} gearing, ${fastest.setupSnapshot.magnetDownforceG} g magnet, chassis ${translateEnum(fastest.setupSnapshot.chassisFloat, lang)}, and ballast: ${translateEnum(fastest.setupSnapshot.ballastPlacement, lang)}.`
          : `Die run reed met ${fastest.setupSnapshot.podType}, ${fastest.setupSnapshot.pinionTeeth}/${fastest.setupSnapshot.gearTeeth} tandwielen, ${fastest.setupSnapshot.magnetDownforceG} g magneet, chassis ${fastest.setupSnapshot.chassisFloat} en lood: ${fastest.setupSnapshot.ballastPlacement}.`,
      });
    } else {
      items.push({
        severity: 'ok',
        category: isEn ? 'Your test data' : 'Eigen testdata',
        title: isEn
          ? `This car holds the track benchmark (${formatNum(fastest.bestLapSec, 3, lang)} s)`
          : `Deze auto heeft het snelste record (${formatNum(fastest.bestLapSec, 3, lang)} s)`,
        detail: isEn
          ? `Set at ${fastest.trackName} with ${fastest.setupSnapshot.pinionTeeth}/${fastest.setupSnapshot.gearTeeth} and ${translateEnum(fastest.setupSnapshot.chassisFloat, lang)}. Use it as the reference for your other cars.`
          : `Gereden op ${fastest.trackName} met ${fastest.setupSnapshot.pinionTeeth}/${fastest.setupSnapshot.gearTeeth} en ${fastest.setupSnapshot.chassisFloat}. Gebruik dit als referentie voor andere auto’s.`,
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
