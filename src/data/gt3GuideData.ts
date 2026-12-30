import type { Language } from '../utils/i18n';

export type Gt3TrackFilterId =
  | 'all'
  | 'ninco_tight'
  | 'ninco_allround'
  | 'ninco_fast'
  | 'policar_tech'
  | 'policar_allround';

export interface Gt3TrackFilter {
  id: Gt3TrackFilterId;
  labelNl: string;
  labelEn: string;
  rangeText: string;
  minFactor: number;
  maxFactor: number;
  noteNl: string;
  noteEn: string;
}

export const GT3_TRACK_FILTERS: Gt3TrackFilter[] = [
  {
    id: 'all',
    labelNl: 'Alle 15 GT3-modellen',
    labelEn: 'All 15 GT3 models',
    rangeText: '1,48 – 1,69',
    minFactor: 0,
    maxFactor: 99,
    noteNl: 'Volledig overzicht op 63 mm racebreedte (Guide Lead = wielbasis + 15 mm).',
    noteEn: 'Full overview at 63 mm race track width (Guide Lead = wheelbase + 15 mm).',
  },
  {
    id: 'ninco_tight',
    labelNl: 'Ninco Krap & Technisch (R1–R2)',
    labelEn: 'Ninco Tight & Technical (R1–R2)',
    rangeText: '1,48 – 1,52',
    minFactor: 1.48,
    maxFactor: 1.52,
    noteNl: 'Korte wielbasis roteert moeiteloos om krappe R1/R2-binnenbochten zonder buiten de sleuf te duwen.',
    noteEn: 'Short wheelbase rotates effortlessly around tight R1/R2 hairpins without pushing wide.',
  },
  {
    id: 'ninco_allround',
    labelNl: 'Ninco Allround Clubbaan (Mix R1–R4)',
    labelEn: 'Ninco All-round Club Track (Mix R1–R4)',
    rangeText: '1,54 – 1,56',
    minFactor: 1.54,
    maxFactor: 1.56,
    noteNl: 'De gulden middenweg op gemengde clubbanen: vlot insturen en toch voorspelbaar op R3–R4.',
    noteEn: 'Sweet spot on mixed club layouts: agile turn-in while staying composed on R3–R4.',
  },
  {
    id: 'ninco_fast',
    labelNl: 'Ninco Snelle Buitensporen (R3–R4)',
    labelEn: 'Ninco Fast Outer Lanes (R3–R4)',
    rangeText: '1,56 – 1,58',
    minFactor: 1.56,
    maxFactor: 1.58,
    noteNl: 'Iets langere Guide Lead geeft extra rechtuitstabiliteit en rust in snelle Ninco-doordraaiers.',
    noteEn: 'Slightly longer guide lead adds straight-line poise and calm in fast Ninco sweepers.',
  },
  {
    id: 'policar_tech',
    labelNl: 'Policar Technisch / Binnenspoor (R1–R2)',
    labelEn: 'Policar Technical / Inner Lane (R1–R2)',
    rangeText: '1,56 – 1,58',
    minFactor: 1.56,
    maxFactor: 1.58,
    noteNl: 'Op gladder Policar-wegdek houdt factor 1,56–1,58 de achterkant mooi controleerbaar bij uitaccelereren.',
    noteEn: 'On slicker Policar surfaces, factor 1.56–1.58 keeps the tail predictable on corner exit.',
  },
  {
    id: 'policar_allround',
    labelNl: 'Policar Allround & Sweepers (R3–R5)',
    labelEn: 'Policar All-round & Sweepers (R3–R5)',
    rangeText: '1,59 – 1,69',
    minFactor: 1.59,
    maxFactor: 1.69,
    noteNl: 'Lange wielbasis blinkt uit in vloeiende drifts en hoge bochtsnelheid op wijde Policar-bochten.',
    noteEn: 'Longer wheelbases shine in progressive drifts and high mid-corner speed on wide Policar curves.',
  },
];

export interface Gt3Model {
  id: string;
  name: string;
  brand: string;
  layout: 'Rear' | 'Mid' | 'Front-Mid';
  wheelbaseRealMm: number;
  wheelbase132Mm: number;
  guideLeadMm: number;
  factor: number;
  profileNl: string;
  profileEn: string;
}

// Sorted strictly ascending by 1/32 wheelbase (Porsche 911 GT3 R 992 [78.3 / 93.3 / 1.48] to BMW M4 GT3 [91.2 / 106.2 / 1.69]).
// Formula: 1/32 WB = real WB / 32, Guide Lead = WB + 15.0 mm, Factor = Guide Lead / 63.0 mm.
export const FIA_GT3_MODELS: Gt3Model[] = [
  {
    id: 'porsche-992-gt3r',
    name: 'Porsche 911 GT3 R (992)',
    brand: 'Porsche',
    layout: 'Rear',
    wheelbaseRealMm: 2507,
    wheelbase132Mm: 78.3,
    guideLeadMm: 93.3,
    factor: 1.48,
    profileNl: 'Extreem wendbaar in krappe R1–R2 bochten; vraagt extra zorg op gewicht voorin.',
    profileEn: 'Extremely agile in tight R1–R2 bends; needs careful front ballast control.',
  },
  {
    id: 'ferrari-296-gt3',
    name: 'Ferrari 296 GT3',
    brand: 'Ferrari',
    layout: 'Mid',
    wheelbaseRealMm: 2600,
    wheelbase132Mm: 81.3,
    guideLeadMm: 96.3,
    factor: 1.53,
    profileNl: 'Overgangsmodel tussen krappe R1–R2 en allround clubbanen; erg levendig insturen.',
    profileEn: 'Bridge between tight R1–R2 and all-round club layouts; very crisp turn-in.',
  },
  {
    id: 'lamborghini-huracan-evo2',
    name: 'Lamborghini Huracán GT3 Evo2',
    brand: 'Lamborghini',
    layout: 'Mid',
    wheelbaseRealMm: 2620,
    wheelbase132Mm: 81.9,
    guideLeadMm: 96.9,
    factor: 1.54,
    profileNl: 'Laag profiel en korte overhang; uitstekende basis voor Ninco allround.',
    profileEn: 'Low silhouette and short overhang; great baseline for all-round Ninco racing.',
  },
  {
    id: 'mercedes-amg-gt3-evo',
    name: 'Mercedes-AMG GT3 Evo',
    brand: 'Mercedes-AMG',
    layout: 'Front-Mid',
    wheelbaseRealMm: 2630,
    wheelbase132Mm: 82.2,
    guideLeadMm: 97.2,
    factor: 1.54,
    profileNl: 'Sterke brede voorpartij geeft vertrouwen; erg constant op gemengde clubbanen.',
    profileEn: 'Strong, wide front end inspires confidence; very consistent on mixed tracks.',
  },
  {
    id: 'honda-nsx-gt3-evo22',
    name: 'Honda NSX GT3 Evo22',
    brand: 'Honda',
    layout: 'Mid',
    wheelbaseRealMm: 2630,
    wheelbase132Mm: 82.2,
    guideLeadMm: 97.2,
    factor: 1.54,
    profileNl: 'Neutrale middenmotorbalans met vlotte rotatie in chicanes.',
    profileEn: 'Neutral mid-engine balance with brisk rotation through chicanes.',
  },
  {
    id: 'ferrari-488-gt3-evo',
    name: 'Ferrari 488 GT3 Evo',
    brand: 'Ferrari',
    layout: 'Mid',
    wheelbaseRealMm: 2650,
    wheelbase132Mm: 82.8,
    guideLeadMm: 97.8,
    factor: 1.55,
    profileNl: 'Bewezen allround GT3-geometrie; sterk op zowel Ninco als technische Policar-banen.',
    profileEn: 'Proven all-round GT3 geometry; competitive on both Ninco and technical Policar.',
  },
  {
    id: 'mclaren-720s-gt3-evo',
    name: 'McLaren 720S GT3 Evo',
    brand: 'McLaren',
    layout: 'Mid',
    wheelbaseRealMm: 2696,
    wheelbase132Mm: 84.3,
    guideLeadMm: 99.3,
    factor: 1.58,
    profileNl: 'Heel vlak zwaartepunt in 1/32; ideaal voor snelle Ninco R3–R4 en Policar R1–R2.',
    profileEn: 'Very low 1/32 CoG potential; ideal for fast Ninco R3–R4 and Policar R1–R2.',
  },
  {
    id: 'audi-r8-lms-gt3-evo2',
    name: 'Audi R8 LMS GT3 Evo II',
    brand: 'Audi',
    layout: 'Mid',
    wheelbaseRealMm: 2700,
    wheelbase132Mm: 84.4,
    guideLeadMm: 99.4,
    factor: 1.58,
    profileNl: 'Mooi uitgebalanceerde mid-engine chassis-lengte; vergevingsgezind bij hard remmen.',
    profileEn: 'Well-balanced mid-engine length; forgiving under heavy braking.',
  },
  {
    id: 'aston-martin-vantage-gt3-evo',
    name: 'Aston Martin Vantage GT3 Evo',
    brand: 'Aston Martin',
    layout: 'Front-Mid',
    wheelbaseRealMm: 2705,
    wheelbase132Mm: 84.5,
    guideLeadMm: 99.5,
    factor: 1.58,
    profileNl: 'Soepele doordraaier op middelsnelle banen; makkelijk in een rustige drift te zetten.',
    profileEn: 'Smooth through medium-fast sweepers; easy to hold in a calm slide.',
  },
  {
    id: 'ford-mustang-gt3',
    name: 'Ford Mustang GT3',
    brand: 'Ford',
    layout: 'Front-Mid',
    wheelbaseRealMm: 2720,
    wheelbase132Mm: 85.0,
    guideLeadMm: 100.0,
    factor: 1.59,
    profileNl: 'Stabiele rechte-lijn auto; komt volledig tot zijn recht op wijde Policar-bochten.',
    profileEn: 'Planted straight-line stability; shines on wider Policar corners.',
  },
  {
    id: 'chevrolet-corvette-z06-gt3r',
    name: 'Chevrolet Corvette Z06 GT3.R',
    brand: 'Chevrolet',
    layout: 'Mid',
    wheelbaseRealMm: 2723,
    wheelbase132Mm: 85.1,
    guideLeadMm: 100.1,
    factor: 1.59,
    profileNl: 'Sterke achtertractie door middenmotor; rustig en snel op R3–R5 Policar.',
    profileEn: 'Strong rear bite from mid-engine layout; calm and fast on R3–R5 Policar.',
  },
  {
    id: 'lexus-rcf-gt3',
    name: 'Lexus RC F GT3',
    brand: 'Lexus',
    layout: 'Front-Mid',
    wheelbaseRealMm: 2730,
    wheelbase132Mm: 85.3,
    guideLeadMm: 100.3,
    factor: 1.59,
    profileNl: 'Rustige overgang van grip naar drift; stabiele keuze op gladde lange banen.',
    profileEn: 'Calm transition from grip to slide; steady choice on smooth fast circuits.',
  },
  {
    id: 'bentley-continental-gt3',
    name: 'Bentley Continental GT3',
    brand: 'Bentley',
    layout: 'Front-Mid',
    wheelbaseRealMm: 2746,
    wheelbase132Mm: 85.8,
    guideLeadMm: 100.8,
    factor: 1.60,
    profileNl: 'Brede en stabiele cruiser; vereist wel aandacht voor zo laag mogelijk bodygewicht.',
    profileEn: 'Wide and planted cruiser; keep body weight as low as possible.',
  },
  {
    id: 'nissan-gtr-nismo-gt3',
    name: 'Nissan GT-R Nismo GT3',
    brand: 'Nissan',
    layout: 'Front-Mid',
    wheelbaseRealMm: 2817,
    wheelbase132Mm: 88.0,
    guideLeadMm: 103.0,
    factor: 1.63,
    profileNl: 'Zeer lange Guide Lead; uiterst stabiel in hoge-snelheids sweepers op Policar.',
    profileEn: 'Very long guide lead; rock-steady through high-speed Policar sweepers.',
  },
  {
    id: 'bmw-m4-gt3',
    name: 'BMW M4 GT3',
    brand: 'BMW',
    layout: 'Front-Mid',
    wheelbaseRealMm: 2917,
    wheelbase132Mm: 91.2,
    guideLeadMm: 106.2,
    factor: 1.69,
    profileNl: 'Langste wielbasis in GT3; koning van de wijde Policar sweepers (R3–R5).',
    profileEn: 'Longest GT3 wheelbase; king of wide Policar sweepers (R3–R5).',
  },
];

export function formatLayoutLabel(layout: Gt3Model['layout'], lang: Language): string {
  if (lang === 'en') {
    return layout === 'Rear' ? 'Rear' : layout === 'Mid' ? 'Mid' : 'Front-Mid';
  }
  return layout === 'Rear' ? 'Achterin' : layout === 'Mid' ? 'Midden' : 'Voor-midden';
}

export interface DiagnosisItem {
  id: string;
  symptomNl: string;
  symptomEn: string;
  trackTag: 'Ninco' | 'Policar' | 'All';
  causeNl: string;
  causeEn: string;
  stepsNl: string[];
  stepsEn: string[];
}

export const SETUP_DIAGNOSES: DiagnosisItem[] = [
  {
    id: 'rollover-fast-corners',
    symptomNl: 'Auto slaat om in snelle bochten',
    symptomEn: 'Car rolls over in fast corners',
    trackTag: 'Ninco',
    causeNl:
      'Zwaartepunt (h) ligt te hoog t.o.v. de spoorbreedte, of het gewicht zit te veel op de hartlijn waardoor de auto te weinig roltraagheid heeft op gripvol Ninco.',
    causeEn:
      'Center of gravity (h) is too high relative to track width, or weight sits too close to the centerline on high-grip Ninco.',
    stepsNl: [
      'Verlaag het zwaartepunt (richtwaarde Ninco: 10,5–11,5 mm bij 63 mm racebreedte).',
      'Verplaats lood van het midden (hartlijn) naar de buitenranden / zijvleugels van het hoofdchassis.',
      'Controleer of de maximale achterspoorbreedte van 63,0 mm volledig wordt benut.',
      'Rond de buitenranden van de achterbanden licht af en beperk body float tot ca. 0,5–1,0 mm.',
    ],
    stepsEn: [
      'Lower the center of gravity (Ninco target: 10.5–11.5 mm at 63 mm race width).',
      'Move ballast from the centerline out to the chassis side wings / outer edges.',
      'Verify you are using the full 63.0 mm rear track width.',
      'Lightly round the outer edges of the rear tires and cap body float at ~0.5–1.0 mm.',
    ],
  },
  {
    id: 'flat-slide-no-bite',
    symptomNl: 'Auto glijdt te vlak weg zonder bite',
    symptomEn: 'Car slides flat with no bite',
    trackTag: 'Policar',
    causeNl:
      'Te veel lood aan de buitenranden maakt de auto traag en "dood" op het gladdere Policar-oppervlak; de achterbanden krijgen niet snel genoeg directe druk.',
    causeEn:
      'Too much ballast on the outer edges makes the car sluggish on smoother Policar; rear tires lack immediate vertical load.',
    stepsNl: [
      'Verplaats lood van de buitenranden naar het midden (hartlijn) van het hoofdchassis.',
      'Voeg op gladde Policar-banen een klein deel lood centraal vóór of op de motorpod toe.',
      'Verhoog zonodig de achterbalans richting ~35% voor / 65% achter.',
      'Reinig en controleer de achterbanden (vers getrued en vrij van stof).',
    ],
    stepsEn: [
      'Move ballast from the outer edges inward to the chassis centerline.',
      'On smooth Policar tracks, place a small portion centrally in front of or on the motor pod.',
      'Shift weight balance slightly rearward toward ~35% front / 65% rear.',
      'Clean and inspect rear tires (freshly trued and dust-free).',
    ],
  },
  {
    id: 'nose-lifts-deslot',
    symptomNl: 'Neus wipt uit sleuf bij insturen/gasgeven',
    symptomEn: 'Nose pops out of slot on turn-in or throttle',
    trackTag: 'All',
    causeNl:
      'Onvoldoende druk op de sleper (guide) of een te korte afstand tussen vooras en sleper. Vaak versterkt door een achterkant zwaarder dan 68%.',
    causeEn:
      'Insufficient downward load on the guide blade or too short front-axle-to-guide spacing. Often worsened by >68% rear bias.',
    stepsNl: [
      'Stuur de gewichtsbalans richting 38–40% voor (verminder gewicht achter >68%).',
      'Controleer of de afstand tussen hartlijn vooras en sleperpen 14–15 mm bedraagt.',
      'Plaats 0,5–1,5 g lood vlak achter de sleper / vooras voor stabieler insturen.',
      'Controleer dat de siliconenkabels spanningsvrij liggen en de sleper niet omhoog trekken.',
    ],
    stepsEn: [
      'Shift weight balance toward 38–40% front (eliminate >68% rear bias).',
      'Check that the distance from front axle center to guide pivot is 14–15 mm.',
      'Add 0.5–1.5 g of ballast right behind the guide / front axle for planted turn-in.',
      'Verify silicone braids/leads have zero tension so they never pull the guide upward.',
    ],
  },
  {
    id: 'wheelspin-exit-traction',
    symptomNl: 'Wielspin / tekort aan tractie uit bochten',
    symptomEn: 'Wheelspin / lack of corner-exit traction',
    trackTag: 'Policar',
    causeNl:
      'De achteras heeft onvoldoende mechanische belasting op het moment van accelereren of het gear ratio is te kort/agressief.',
    causeEn:
      'Insufficient mechanical load on the rear axle on throttle application, or gearing is too short/aggressive.',
    stepsNl: [
      'Werk de gewichtsbalans richting 35% voor / 65% achter (niet boven 68% achter!).',
      'Op Policar: verplaats lood centraal vóór of op de motorpod voor directe ongeveerde bite.',
      'Controleer of de achterbanden over de volle breedte vlak dragen.',
      'Test een zachtere gascurve op de regelaar of een iets langere overbrenging.',
    ],
    stepsEn: [
      'Adjust weight balance toward 35% front / 65% rear (never exceed 68% rear!).',
      'On Policar: place ballast centrally in front of or on the motor pod for instant unsprung bite.',
      'Verify the rear tires sit flat across their full contact width.',
      'Try a softer throttle curve on the controller or slightly taller gearing.',
    ],
  },
  {
    id: 'corner-chatter',
    symptomNl: 'Gestuiter (chatter) in bochten',
    symptomEn: 'Chatter / hopping in corners',
    trackTag: 'All',
    causeNl:
      'Te stijve motorpod-montage, scherpe buitenranden van de achterbanden of te strakke body-/chassisschroeven.',
    causeEn:
      'Overly tight motor pod mounting, sharp rear tire outer shoulders, or zero body/chassis float.',
    stepsNl: [
      'Draai de motorpod-schroeven 0,5 slag losser zodat de pod kan werken en trillingen dempt.',
      'Rond de buitenranden van de achterbanden gelijkmatig af (chamfer).',
      'Stel de body float in op 0,5–1,0 mm rondom zonder dat de body klemt.',
      'Op Ninco: verwijder lood van de motorpod en leg dit op de zijvleugels van het hoofdchassis.',
    ],
    stepsEn: [
      'Back off motor pod screws by 0.5 turn so the pod can flex and absorb vibration.',
      'Smoothly round (chamfer) the outer edges of the rear tires.',
      'Set body float to 0.5–1.0 mm all around with zero binding.',
      'On Ninco: move any ballast off the motor pod onto the main chassis side wings.',
    ],
  },
  {
    id: 'abrupt-drift-roll',
    symptomNl: 'Abrupt omslaan bij begin van drift',
    symptomEn: 'Abrupt tip-over at drift initiation',
    trackTag: 'All',
    causeNl:
      'Wanneer de auto begint te glijden "hapt" de scherpe buitenrand van de achterband of slaat de te losse body abrupt tegen de aanslag.',
    causeEn:
      'As the car begins to slide, a sharp rear tire shoulder bites abruptly or excessive body float slams into its limit.',
    stepsNl: [
      'Rond de buitenranden van de achterbanden zorgvuldig af (1–1,5 mm lichte radius).',
      'Controleer en begrens de body float op maximaal 1,0 mm.',
      'Check of de velg en band volledig rond lopen (geen hoogteslag na verlijmen & truen).',
    ],
    stepsEn: [
      'Carefully round the outer edges of the rear tires (1–1.5 mm subtle radius).',
      'Verify and cap body float at a maximum of 1.0 mm.',
      'Check wheel and tire concentricity (no hop after gluing and truing).',
    ],
  },
];

export interface ChecklistItem {
  id: string;
  titleNl: string;
  titleEn: string;
  detailNl: string;
  detailEn: string;
}

export const WORKBENCH_CHECKLIST: ChecklistItem[] = [
  {
    id: 'gears-lapping',
    titleNl: 'Tandwielen inlopen & lappen',
    titleEn: 'Gear break-in & lapping',
    detailNl:
      'Laat pinion en gear 10–15 minuten rustig inlopen (met lichte polijstpasta, daarna grondig reinigen en spaarzaam smeren) voor stille, verliesvrije mesh.',
    detailEn:
      'Run pinion and gear in for 10–15 minutes (light lapping paste, then thoroughly clean and lightly lube) for quiet, low-drag mesh.',
  },
  {
    id: 'axle-endplay',
    titleNl: '0,1–0,2 mm axiale speling (end-play)',
    titleEn: '0.1–0.2 mm axle end-play',
    detailNl:
      'Stel voor- en achteras met vulringen af op 0,1–0,2 mm zijdelingse speling: geen klemmen in bochten en geen klapperen.',
    detailEn:
      'Shim front and rear axles to 0.1–0.2 mm side-to-side play: no binding under corner load and no rattling.',
  },
  {
    id: 'silicone-leads',
    titleNl: 'Spanningsvrije siliconenkabels',
    titleEn: 'Tension-free silicone lead wires',
    detailNl:
      'Leg de motordraden in een soepele boog zonder druk op de sleper, zodat de guide altijd vrij centreert en niet omhoog getrokken wordt.',
    detailEn:
      'Route motor leads in a relaxed arc with zero spring force on the guide, so it self-centers freely and never lifts.',
  },
  {
    id: 'tires-glue-true',
    titleNl: 'Banden verlijmen & truen',
    titleEn: 'Tire gluing & truing',
    detailNl:
      'Verlijm banden rondom op de velg tegen balloning, draai ze kaarsrecht af en breek/rond de buitenrand subtiel af tegen grip-roll.',
    detailEn:
      'Glue tires fully to the rim to stop ballooning, true them dead-round, and gently chamfer the outer edge against grip-roll.',
  },
  {
    id: 'front-axle-glazing',
    titleNl: 'Vooras glazing (laag-wrijving)',
    titleEn: 'Front tire glazing (low friction)',
    detailNl:
      'Sealen/glazen van de voorbanden met dunne CA-lijm of blanke lak zodat de neus rustig glijdt en niet hapt op Ninco of hout.',
    detailEn:
      'Seal/glaze front tires with thin CA glue or nail polish so the nose glides smoothly without scrubbing on Ninco or wood.',
  },
  {
    id: 'controller-curve',
    titleNl: 'Regelaar gascurve & rem afstellen',
    titleEn: 'Controller throttle curve & brake tuning',
    detailNl:
      'Begin met een milde, progressieve gascurve om wielspin uit hairpins te voorkomen en verlaag de rem tot de auto zonder neusduiken instuurt.',
    detailEn:
      'Start with a progressive throttle curve to avoid hairpin wheelspin, and dial brakes so the car turns in without nose-diving.',
  },
];
