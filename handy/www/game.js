// E-SCOOTER WHEELIE - Handy-Version (läuft im Browser und als Android-App)
//
// Die Physik ist 1:1 aus code.py (PyBadge-Version) übernommen: gleicher Wheelie,
// gleicher Burnout und Boost. Nur die Höchstgeschwindigkeit hat jeder Scooter seine eigene.
'use strict';
(() => {
  // ------------------------------------------------------------------
  // EINSTELLUNGEN - gleiche Werte wie in code.py
  // ------------------------------------------------------------------
  const MAX_KMH = 100;        // Höchstgeschwindigkeit vom Original (jeder Scooter hat seine eigene, siehe SCOOTERS)
  const ACCEL = 6.0;          // Beschleunigung beim Anfahren (m/s²)
  const POWER = 75.0;         // Motorkraft: wie gut er bei hohem Tempo noch zieht
  const BOOST_ACCEL = 14.0;   // Beschleunigung im Boost (m/s²)
  const BRAKE = 8.0;          // Bremse (m/s²), im Wheelie nur halb so stark
  const ROLL = 0.2;           // Rollwiderstand (m/s²)
  const AERO = 0.0025;        // Luftwiderstand (wächst mit Tempo mal Tempo)
  const BURNOUT_TIME = 1.0;   // so lange muss der Burnout dauern, bis der Boost bereit ist
  const POP = 1.8;            // wie kräftig der Wheelie-Knopf das Vorderrad hochreißt
  const BALANCE_DEG = 42;     // Gleichgewichtspunkt des Wheelies (Grad)
  const CRASH_DEG = 68;       // ab hier kippst du nach hinten um (Grad)
  const GRAVITY = 4.0;        // wie stark das Vorderrad nach unten will
  const LIFT = 6.5;           // wie stark Gas das Vorderrad hochzieht
  const BRAKE_TORQUE = 6.0;   // wie stark die Bremse es runterdrückt
  const DAMPING = 1.8;        // Dämpfung (höher = gutmütiger)
  const LAND_TORQUE = 5.0;    // sanftes Landen mit nochmal Wheelie-Knopf
  const LAND_SPEED = 1.6;     // so schnell senkt sich das Vorderrad dabei (rad/s)
  const BOUNCE = 1.0;         // wie stark das Vorderrad beim Aufsetzen nachfedert
  const MIN_WHEELIE = 0.5;    // so viele Meter muss ein Wheelie mindestens haben

  // STOPPIE: das Heck geht hoch, der Scooter rollt nur noch auf dem Vorderrad.
  // Eigene Physik (Drehung um die Vorderachse), der Wheelie oben bleibt unverändert.
  const S_POP = 1.5;          // wie kräftig der Stoppie-Knopf das Heck hochreißt
  const S_BALANCE_DEG = 32;   // Gleichgewichtspunkt vom Stoppie (Grad)
  const S_CRASH_DEG = 58;     // ab hier fliegst du über den Lenker (Grad)
  const S_GRAVITY = 4.0;      // wie stark das Heck nach unten will
  const S_LIFT = 7.0;         // wie stark die Vorderbremse das Heck hochzieht
  const S_DOWN = 6.0;         // wie stark das Heck runterkommt, wenn man die Bremse loslässt
  const S_BRAKE = 7.0;        // so stark bremst der Scooter im Stoppie (m/s²)
  const S_MIN_KMH = 12;       // so schnell muss man mindestens sein
  const COIN_PER_M_STOPPIE = 1;   // Münzen pro Meter Stoppie (Stoppies sind kürzer)

  // REALISTISCHE PHYSIK: echte Massen, Kräfte und Drehmomente
  const G_ACC = 9.81;         // Erdbeschleunigung (m/s²)
  const RHO = 1.2;            // Luftdichte (kg/m³)
  const CDA_STAND = 0.60;     // Luftwiderstand aufrecht (cw · Fläche, m²) ...
  const CDA_TUCK = 0.44;      // ... und ganz in der Hocke
  const CRR = 0.012;          // Rollwiderstand (Luftreifen auf Asphalt)
  const RIDER_KG = 75;        // Gewicht vom Fahrer
  const RIDER_H = 1.0;        // Schwerpunkt vom Fahrer über dem Trittbrett (m), in der Hocke tiefer
  const SLIDE = 0.8;          // rutschender Reifen hat nur noch 80 % Grip
  const PULL_TORQUE = 340;    // so stark reißt der Fahrer am Lenker (N·m) ...
  const PULL_TIME = 0.22;     // ... so lange (s)
  const BODY_TORQUE = 220;
  const CLA_F = 0.6, CLA_R = 0.75;   // Abtrieb vorn/hinten, wenn der Fahrer flach liegt (Fläche m²)    // so stark kann der Fahrer mit dem Körper gegenhalten (N·m)

  // ------------------------------------------------------------------
  // SCOOTER und TUNING
  // ------------------------------------------------------------------
  // name = so heißt der Scooter im Spiel, kmh = Höchstgeschwindigkeit ohne Tuning,
  // accel = Beschleunigung beim Anfahren (m/s², das Original hat 6.0),
  // dual = hat schon ab Werk zwei Motoren, price = Preis in Münzen,
  // label = Schriftzug auf dem Scooter, tail / lamp = dort sitzen Rücklicht und Scheinwerfer,
  // bot = Unterkante vom Trittbrett (dort leuchtet die LED),
  // gain = km/h pro Motor-Stufe, cost = Tuning-Teile sind so viel mal teurer,
  // id = feste Kennung (damit Käufe und Tuning auch nach dem Umsortieren richtig bleiben),
  // kg = Gewicht vom Scooter, wheel = Radius vom Rad (m), mu = Grip der Reifen auf Asphalt,
  // pack = Serien-Akku [Zelle, seriell, parallel], motor = Serien-Motor [Stator, Wicklung, Magnete, Kühlung],
  // cells = so viele Zellen passen ins Trittbrett
  const SCOOTERS = [
    // Preise wie in echt (Münzen = Franken/Euro). Der Ninebot ist der Start-Scooter.
    { id: 'g3', start: true, pack: [1, 13, 4], motor: [1, 1, 1, 0], cells: 70, kg: 24, wheel: 0.127, mu: 0.95, name: 'NINEBOT MAX G3', kmh: 80, accel: 6.0, dual: false, price: 899, gain: 5, cost: 1, r: 5.0, wb: 26, dy: 0, color: 4,
      label: 'MAX G3', bot: -2.6, tail: [-5.9, 2.9], lamp: [22.9, 21.2] },
    { id: 'x4', pack: [1, 13, 3], motor: [0, 1, 1, 0], cells: 50, kg: 17, wheel: 0.127, mu: 0.95, name: 'XIAOMI 4 PRO', kmh: 70, accel: 5.5, dual: false, price: 599, gain: 4, cost: 0.8, r: 5.0, wb: 25, dy: -0.2, color: 12,
      label: 'XIAOMI', bot: -2.3, tail: [-5.6, 3.3], lamp: [21.9, 21.4] },
    { id: 'g4', pack: [2, 16, 4], motor: [2, 1, 1, 0], cells: 90, kg: 33, wheel: 0.14, mu: 0.85, name: 'KUKIRIN G4', kmh: 105, accel: 7.5, dual: false, price: 749, gain: 8, cost: 1.5, r: 5.6, wb: 27, dy: 0.6, color: 12,
      label: 'KUKIRIN G4', bot: -2.0, tail: [-3.8, 7.2], lamp: [24.9, 23.8] },
    { id: 'v10', pack: [2, 16, 7], motor: [2, 1, 1, 0], cells: 120, kg: 37, wheel: 0.127, mu: 0.95, name: 'VSETT 10+', kmh: 115, accel: 9.2, dual: true, price: 2199, gain: 10, cost: 2, r: 5.2, wb: 27, dy: 0.8, color: 4,
      label: 'VSETT', bot: -2.8, tail: [-5.0, 4.2], lamp: [25.4, 9.8] },
    { id: 'ww', pack: [2, 16, 6], motor: [2, 1, 1, 0], cells: 110, kg: 47, wheel: 0.14, mu: 0.85, name: 'KAABO WOLF WARRIOR 11', kmh: 118, accel: 9.5, dual: true, price: 2799, gain: 11, cost: 2.2, r: 6.0, wb: 29, dy: 1.2, color: 4,
      label: 'KAABO', bot: -3.2, tail: [-6.3, 4.6], lamp: [27.0, 12.4] },
    { id: 'ph', pack: [2, 14, 7], motor: [2, 1, 1, 0], cells: 110, kg: 35, wheel: 0.127, mu: 0.95, name: 'APOLLO PHANTOM', kmh: 120, accel: 9.8, dual: true, price: 2899, gain: 11, cost: 2.2, r: 5.2, wb: 28, dy: 0.9, color: 4,
      label: 'APOLLO', bot: -2.6, tail: [-5.2, 4.0], lamp: [26.8, 11.0] },
    { id: 'gt2', pack: [2, 15, 6], motor: [2, 1, 1, 0], cells: 110, kg: 52, wheel: 0.14, mu: 0.95, name: 'SEGWAY GT2', kmh: 112, accel: 9.0, dual: true, price: 3999, gain: 10, cost: 2, r: 5.4, wb: 28, dy: 0.7, color: 13,
      label: 'GT2', bot: -2.9, tail: [-5.6, 3.4], lamp: [22.6, 20.6] },
    { id: 'nami', pack: [3, 20, 6], motor: [3, 1, 1, 0], cells: 180, kg: 46, wheel: 0.14, mu: 0.95, name: 'NAMI BURN-E 2 MAX', kmh: 140, accel: 11.5, dual: true, price: 4290, gain: 13, cost: 3, r: 6.0, wb: 29, dy: 1.8, color: 4,
      label: 'NAMI BURN-E 2', bot: -3.6, tail: [-5.0, 5.0], lamp: [25.9, 12.4] },
    { id: 'dt3', pack: [3, 20, 7], motor: [3, 1, 1, 0], cells: 170, kg: 47, wheel: 0.14, mu: 0.95, name: 'DUALTRON THUNDER 3', kmh: 135, accel: 11.0, dual: true, price: 4790, gain: 13, cost: 2.8, r: 5.8, wb: 29, dy: 1.2, color: 11,
      label: 'THUNDER', bot: -3.3, tail: [-4.6, 5.4], lamp: [25.6, 12.6] },
    { id: 'dx', pack: [3, 20, 8], motor: [3, 1, 1, 0], cells: 240, kg: 82, wheel: 0.165, mu: 1.0, name: 'DUALTRON X LIMITED', kmh: 125, accel: 10.5, dual: true, price: 7990, gain: 12, cost: 2.5, r: 6.6, wb: 30, dy: 1.5, color: 11,
      label: 'DUALTRON', bot: -4.0, tail: [-2.9, 7.9], lamp: [26.9, 13.7] },
    // ---- E-BIKES: Form und Sitzposition stehen in ebike.js (echte Maße). limit = so schnell fährt es ab Werk
    // (Tempo-Sperre wie beim echten Bike), kmh = offen. gear / volt = km/h pro Stufe Ritzel / Akku,
    // sperre = so macht man es auf [Name, was es bringt, Preis], akku = Name vom stärkeren Akku, pedal = man muss treten
    { id: 'levo', pack: [2, 10, 5], motor: [0, 1, 1, 0], cells: 70, kg: 24, wheel: 0.368, mu: 1.0, name: 'SPECIALIZED TURBO LEVO', limit: 25, kmh: 55, accel: 4.8, dual: false, price: 5499, gain: 3, gear: 3, volt: 3, cost: 0.6, color: 3,
      pedal: true, akku: '48V-AKKU', sperre: ['TUNING-CHIP', '25ER-SPERRE WEG: BIS 55 KM/H', 190], fach: 'INS UNTERROHR' },
    { id: 's73', pack: [2, 13, 4], motor: [1, 1, 1, 0], cells: 90, kg: 37, wheel: 0.305, mu: 0.95, name: 'SUPER73-RX', limit: 25, kmh: 50, accel: 5.0, dual: false, price: 3495, gain: 4, gear: 3, volt: 3, cost: 0.7, color: 1,
      sitzfarbe: 0x4a2e1c, akku: '60V-AKKU', sperre: ['OFF-ROAD-MODUS', 'IN DER APP FREISCHALTEN: BIS 50 KM/H', 20], fach: 'IN DEN TANK' },
    { id: 'lbx', pack: [2, 16, 8], motor: [3, 1, 2, 0], cells: 200, kg: 57, wheel: 0.31, mu: 1.0, name: 'SUR-RON LIGHT BEE X', limit: 45, kmh: 75, accel: 6.8, dual: false, price: 4690, gain: 5, gear: 5, volt: 6, cost: 1, color: 4,
      akku: '72V-AKKU', sperre: ['DROSSEL-KABEL', '45ER-SPERRE WEG: BIS 75 KM/H', 10], fach: 'IN DEN RAHMEN' },
    { id: 'mx4', pack: [2, 16, 9], motor: [4, 1, 1, 0], cells: 220, kg: 66, wheel: 0.315, mu: 1.0, name: 'TALARIA STING R MX4', limit: 45, kmh: 85, accel: 7.8, dual: false, price: 5190, gain: 5, gear: 5, volt: 6, cost: 1.1, color: 12,
      akku: '72V-AKKU', sperre: ['DROSSEL-STECKER', '45ER-SPERRE WEG: BIS 85 KM/H', 10], fach: 'IN DEN RAHMEN' },
    { id: 'ub', pack: [2, 20, 11], motor: [4, 1, 2, 2], cells: 320, kg: 85, wheel: 0.335, mu: 1.05, name: 'SUR-RON ULTRA BEE', kmh: 90, accel: 8.8, dual: false, price: 6499, gain: 6, gear: 5, volt: 7, cost: 1.4, color: 10,
      akku: '88V-AKKU', sperre: ['TEMPO-SPERRE', 'HAT KEINE: AB WERK OFFEN', 0], fach: 'IN DEN RAHMEN' },
    // Stark VARG MX 1.2: 60 PS ab Werk, 80 PS mit dem ALPHA-UPGRADE. mf: so viel stärker ist sein Motor als die Nabenmotoren aus der Werkstatt
    { id: 'varg', pack: [3, 100, 5], motor: [4, 1, 1, 0], S: [80, 110], mf: 9, cells: 560, kg: 118, wheel: 0.343, mu: 1.1, brems: 1.3, name: 'STARK VARG MX 1.2', kmh: 135, accel: 11.5, dual: false, price: 12490, gain: 7, gear: 6, volt: 8, cost: 1.8, color: 3,
      akku: '420V-AKKU', alpha: true, sperre: ['ALPHA-UPGRADE', '80 STATT 60 PS: +10 KM/H, VIEL MEHR ANZUG', 1000], fach: 'INS AKKU-GEHÄUSE' },
  ];
  const EB = window.EBIKE;
  for (const s of SCOOTERS) if (EB.RIG[s.id]) { Object.assign(s, EB.mass(s.id)); s.cg = [EB.RIG[s.id].sitz[0] + 0.08, EB.RIG[s.id].sitz[1] + 0.20]; }     // cg = Schwerpunkt vom sitzenden Fahrer (m)
  const PARTS = [
    { name: 'MOTOR', info: g => '+' + g + ' KM/H' },
    { name: 'CONTROLLER', info: () => '+2 KM/H, MEHR ANZUG' },
    { name: 'AKKU', info: () => '+2 KM/H, BOOST STÄRKER' },
    { name: 'REIFEN', info: () => '+2 KM/H, BREMST BESSER' },
    { name: 'DUAL MOTOR', max: 1, info: () => '+5 KM/H, VIEL MEHR ANZUG' },
    { name: 'SOFTWARE HACK', max: Infinity, info: () => '' },     // kein Limit: jeder Hack gibt mehr
    { name: 'TEMPO-SPERRE', max: 1, info: () => '' },             // nur E-Bikes: Sperre ab Werk aufmachen
    { name: 'RITZEL', info: () => '' },                           // nur E-Bikes: längere Übersetzung
  ];
  const HACK = 5;                         // Nummer vom Software-Hack in PARTS
  const CHIP = 6, RITZEL = 7;
  // Tuning wie bei echten E-Bikes: diese Teile stehen im Tuning-Fenster, [Name, was es bringt, Preise]
  const BIKE_LISTE = [CHIP, RITZEL, 1, 2, 0, 3, HACK];
  const BIKE_TEILE = {
    [RITZEL]: s => [s.pedal ? 'KETTENBLATT' : 'RITZEL', '+' + s.gear + ' KM/H, ABER WENIGER ZUG UNTEN', [60, 90, 130]],
    1: () => ['CONTROLLER', 'MEHR AMPERE: VIEL MEHR ANZUG, +2 KM/H', [250, 500, 900]],
    2: s => [s.akku, 'MEHR VOLT: +' + s.volt + ' KM/H, BOOST STÄRKER', [400, 800, 1500]],
    0: s => ['MOTOR', 'STÄRKERER MOTOR: +' + s.gain + ' KM/H, MEHR ZUG', [300, 600, 1200]],
    3: () => ['REIFEN + BREMSEN', 'MEHR GRIP, BREMST BESSER (AB STUFE 2 SLICKS)', [90, 160, 260]],
  };
  const teileVon = i => (SCOOTERS[i].bike ? BIKE_LISTE : [0, 1, 2, 3, 4, HACK]);
  const BIKE_AN = '#8a4fd6';
  // WERKSTATT: Akku aus Zellen bauen, Motor selbst zusammenstellen
  // Zellen: [Name, Kapazität Ah, Dauerstrom A, Gewicht g, Preis pro Zelle, Farbe]
  const CELLS = [['18650 BILLIG', 2.0, 5, 45, 2, '#8a909c'], ['18650', 3.0, 10, 46, 4, '#2f7de1'],
    ['21700', 5.0, 15, 70, 6, '#3ccb5a'], ['21700 POWER', 4.0, 35, 70, 9, '#e8322b']];
  const CELL_V = 3.6;                     // Spannung einer Zelle (V)
  const S_RANGE = [10, 30], P_RANGE = [1, 16], serien = i => SCOOTERS[i].S || S_RANGE;     // so viele Zellen in Reihe / parallel gehen
  // Motor: Stator [Breite, Spitzenleistung W, Gewicht kg, Preis], Wicklung [Name, Drehzahl, Drehmoment, Preis],
  // Magnete [Name, Stärke, Preis], Kühlung [Name, Leistung, Gewicht kg, Preis]
  const STATORS = [['25 MM', 800, 3.0, 120], ['35 MM', 1500, 4.2, 220], ['45 MM', 2500, 5.5, 380],
    ['55 MM', 3600, 7.0, 550], ['70 MM', 5000, 9.0, 900]];
  const WINDS = [['DREHMOMENT', 0.8, 1.25, 0], ['NORMAL', 1.0, 1.0, 0], ['SPEED', 1.25, 0.8, 60]];
  const MAGNETS = [['N35', 0.9, 0], ['N42', 1.0, 80], ['N52', 1.12, 200]];
  const COOLING = [['KEINE', 1.0, 0, 0], ['FERROFLUID', 1.15, 0, 90], ['LÜFTER', 1.3, 0.4, 180]];
  const MOTOR_PARTS = [STATORS, WINDS, MAGNETS, COOLING];

  // Fahrmodi wie am echten Scooter: [Name, Kraft/Leistung, Tempo-Grenze, Farbe]
  const MODES = [['ECO', 0.5, 0.6, '#3ccb5a'], ['DRIVE', 1.0, 1.0, '#2f7de1'], ['SPORT', 1.35, 1.0, '#e8322b']];
  const SINGLE = 0.6;                     // Dual-Motor aus: nur noch der hintere Motor (so viel Kraft bleibt)
  const HACK_POWER = 1.15;                // jeder weitere Hack: so viel mal mehr Leistung
  const DUAL = 4;                         // Nummer vom Dual-Motor in PARTS
  const DUAL_PRICE = 600;                 // Preis vom zweiten Motor (mal "cost" vom Scooter)
  const DUAL_ACCEL = 2.5;                 // so viel mehr Beschleunigung bringt er (m/s²)
  const DUAL_POWER = 1.6;                 // und so viel mal mehr Kraft bei hohem Tempo
  const PART_LEVELS = 3;
  const levels = k => PARTS[k].max || PART_LEVELS;
  const PART_PRICE = [150, 350, 700];     // Preis für Stufe 1, 2, 3 (mal "cost" vom Scooter)
  const COIN_PER_M = 0.5;                 // Münzen pro Meter Wheelie (dazu ein Viertel der Trick-Punkte)
  const COIN_PER_TRICK = 0.25;

  const COLORS = [['MINT', 0x19C2A0], ['BLAU', 0x2F7DE1], ['PINK', 0xFF5FA2], ['FEUER-ROT', 0xE8322B],
    ['SCHWARZ', 0x3A3A46], ['GOLD', 0xFFC83D], ['REGENBOGEN', -1], ['NEON-GRÜN', 0x9DFF3A],
    ['LILA', 0x9B5DE5], ['ORANGE', 0xFF8A1F], ['WEISS', 0xF2F2F6], ['EIS-BLAU', 0x8FE8FF],
    ['GRAU', 0x7C838F], ['TITAN', 0xA39A88]];

  // ------------------------------------------------------------------
  // CUSTOM: Fahrer und Scooter selbst gestalten (alles gratis)
  // ------------------------------------------------------------------
  // Farbwerte: -1 = Regenbogen, -2 = Sonderfall (Serie, aus, wie Scooter), -3 = keine Farbe (nur Name)
  const CLOTH = [['ROT', 0xE84A3C], ['JEANS', 0x33509A], ['SCHWARZ', 0x2B2C34], ['WEISS', 0xF2F2F6],
    ['GRAU', 0x7C838F], ['BLAU', 0x2F7DE1], ['GRÜN', 0x3CCB5A], ['GELB', 0xFFD23F], ['ORANGE', 0xFF8A1F],
    ['PINK', 0xFF5FA2], ['LILA', 0x9B5DE5], ['TÜRKIS', 0x19C2A0], ['BEIGE', 0xD8C3A0], ['BRAUN', 0x7A4E36],
    ['OLIV', 0x6B7A3A]];
  const SKINS = [['HELL', 0xF4C7A1], ['SEHR HELL', 0xFBE0C8], ['MITTEL', 0xD9A77A], ['BRAUN', 0xA8724A],
    ['DUNKEL', 0x6E4A32]];
  const HELMETS = [['OFFEN', -3], ['INTEGRAL', -3], ['MOTOCROSS', -3]];
  const HCOLS = [['WIE SCOOTER', -2]].concat(COLORS);
  const VISORS = [['DUNKEL', 0x20232C], ['GOLD', 0xE8B53A], ['BLAU', 0x3A7BD5], ['ROT', 0xD8262C], ['KLAR', 0x9FC0E4]];
  const PATTERNS = [['STREIFEN', -3], ['UNI', -3], ['DOPPEL', -3], ['RENNSTREIFEN', -3]];
  const RIMS = [['SILBER', 0xAEB4BD], ['SCHWARZ', 0x3A3B44], ['GOLD', 0xE8B53A], ['ROT', 0xD8262C],
    ['BLAU', 0x2F7DE1], ['WIE SCOOTER', -2]];
  const CALIPERS = [['SERIE', -2], ['ROT', 0xD8262C], ['GOLD', 0xE8B53A], ['BLAU', 0x2F7DE1], ['GRÜN', 0x3CCB5A],
    ['SCHWARZ', 0x2B2C34]];
  const LEDS = [['AUS', -2], ['BLAU', 0x3F8CFF], ['ROT', 0xFF3040], ['GRÜN', 0x3CFF6A], ['LILA', 0xB060FF],
    ['PINK', 0xFF5FC8], ['WEISS', 0xF0F4FF], ['REGENBOGEN', -1]];
  const SMOKES = [['WEISS', -2], ['SCHWARZ', 0x3A3A44], ['ROT', 0xFF4040], ['BLAU', 0x4A90FF], ['GRÜN', 0x4ADC6A],
    ['LILA', 0xB070FF], ['PINK', 0xFF70C0], ['GELB', 0xFFD83F], ['REGENBOGEN', -1]];
  // Zeilen im CUSTOM-Fenster: [Name, Liste, Schlüssel]. Fahrer gilt für alle Scooter,
  // Scooter-Teile hat jeder Scooter einzeln (Schlüssel = Platz in store.mods, -1 = Farbe).
  const LOOK_ROWS = [['HELM', HELMETS, 'helmet'], ['HELM-FARBE', HCOLS, 'hcol'], ['VISIER', VISORS, 'visor'],
    ['JACKE', CLOTH, 'shirt'], ['MUSTER', PATTERNS, 'pattern'], ['HOSE', CLOTH, 'pants'], ['SCHUHE', CLOTH, 'shoes'],
    ['HAUT', SKINS, 'skin']];
  const MOD_ROWS = [['FARBE', COLORS, -1], ['FELGEN', RIMS, 0], ['BREMSSÄTTEL', CALIPERS, 1], ['LED UNTEN', LEDS, 2],
    ['RAUCH', SMOKES, 3]];

  // ------------------------------------------------------------------
  // Feste Werte
  // ------------------------------------------------------------------
  const PX_PER_M = 26;                    // 26 Einheiten = 1 Meter
  const VMAX0 = MAX_KMH / 3.6;
  const rad = d => d * Math.PI / 180;
  const PHI0 = rad(90 - BALANCE_DEG);
  const CRASH_RAD = rad(CRASH_DEG);
  // FENDER SCRAPE (nur E-Bikes): so weit hinten berührt der Kotflügel die Straße und stützt ab
  const NACH_HINTEN = rad(7);             // hinter dem Gleichgewicht: der Fahrer zieht sich zum Lenker und fängt fast alles ab
  const SCRAPE_WEG = rad(8);              // so weit gibt der Kotflügel nach, dann überschlägt es dich nach hinten
  const FENDER = [[30, 6], [60, 8]];      // Kotflügel als Feder und Dämpfer, ARCADE und REAL (rad/s² pro rad, pro rad/s)
  const hinten = u => NACH_HINTEN * (1 - Math.exp(-u / NACH_HINTEN));
  function kotfluegel(th, om, real) {
    // so stark drückt der Kotflügel das Vorderrad wieder herunter (rad/s²), 0 = kein Kontakt
    const p = car.scr ? th - car.scr : -1, F = FENDER[real ? 1 : 0];
    return G.scrN = p > 0 ? max(0, F[0] * p + F[1] * om) : 0;
  }
  const CTRL = [1.0, 0.7, 0.4];           // so gut drückt die Bremse das Vorderrad mit 2 / 1 / 0 Händen runter
  const WOBBLE = [0.0, 0.7, 1.6];         // so stark schwankt es dabei
  const RATE = [0, 1, 3, 1, 4, 8, 6];        // Trick-Punkte pro Meter (Arme 0-2, +3 für Knie; 6 = Fender Scrape, kommt dazu)
  const NAMES = ['', 'EINHÄNDER', 'NO-HANDER', 'KNIE-TRICK', 'KNIE-EINHÄNDER', 'KNIE-NO-HANDER'];
  const NAMES_B = ['', 'EINHÄNDER', 'KNIE AUF SITZ', 'STEHEND', 'STEHEND-EINHÄNDER', 'KNIE + EINHÄNDER', 'FENDER SCRAPE', 'HAND SCRAPE'];     // auf dem E-Bike: ein Fuß oder ein Knie auf dem Sitz
  const trick = k => (model().bike ? NAMES_B : NAMES)[k];
  const LEG_REACH = 18.5;                 // so lang ist das freie Bein
  const BTN_B = 1, BTN_A = 2, BTN_START = 4, BTN_RIGHT = 16, BTN_DOWN = 32, BTN_UP = 64, BTN_LEFT = 128;
  const BTN_STOP = 256;                   // Stoppie
  const S_PHI0 = rad(90 - S_BALANCE_DEG);
  const S_CRASH_RAD = rad(S_CRASH_DEG);
  const S_LEAN = 0.12;                    // im Stoppie bleibt der Fahrer fast aufrecht
  const MENU = 0, PLAY = 1, PAUSE = 2, CRASH = 3;

  // Töne: [Frequenz, Dauer]
  const SND_START = [[523, 0.07], [784, 0.1]];
  const SND_TICK = [[660, 0.04]];
  const SND_TRICK = [[1047, 0.05], [1568, 0.08]];
  const SND_LAND = [[880, 0.06], [1175, 0.1]];
  const SND_RECORD = [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.25]];
  const SND_CRASH = [[220, 0.08], [165, 0.08], [110, 0.12], [70, 0.2]];
  const SND_READY = [[988, 0.05], [1319, 0.1]];
  const SND_BOOST = [[392, 0.05], [587, 0.05], [784, 0.05], [1175, 0.15]];
  const SND_OFF = [[300, 0.1], [200, 0.15]];
  const SND_BUY = [[784, 0.06], [988, 0.06], [1319, 0.12]];

  // Fahrer (gleiche Maße wie in tools/bilder.py)
  const LEAN = 0.7;                       // der Fahrer lehnt sich weniger weit zurück als der Scooter
  const POSES = [[-0.5, 17.5, -11.0], [-2.2, 14.3, -19.0], [-3.8, 11.0, -27.0]];
  const LEG = 8.7, ARM = 6.2, TORSO = 10.3;

  const { sin, cos, min, max, floor, random, PI } = Math;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const randint = (a, b) => a + floor(random() * (b - a + 1));
  const hex = c => '#' + (c & 0xFFFFFF).toString(16).padStart(6, '0');

  // ------------------------------------------------------------------
  // Speicher (Rekorde, Münzen, Scooter, Tuning)
  // ------------------------------------------------------------------
  const KEY = 'escooter-wheelie-1';
  const store = {
    best: 0, tbest: 0, sbest: 0, sound: true, real: true, view3d: true, mode: 2, coins: 0, scooter: 0,
    dualOff: SCOOTERS.map(() => false),     // Dual-Motor ausgeschaltet
    packs: SCOOTERS.map(() => null),        // selbst gebauter Akku (null = Serie)
    motors: SCOOTERS.map(() => null),       // selbst gebauter Motor (null = Serie)
    ids: SCOOTERS.map(s => s.id),
    owned: SCOOTERS.map(s => !!s.start),
    color: SCOOTERS.map(s => s.color),
    tune: SCOOTERS.map(() => PARTS.map(() => 0)),
    look: { helmet: 0, hcol: 0, visor: 0, shirt: 0, pattern: 0, pants: 1, shoes: 3, skin: 0 },
    mods: SCOOTERS.map(() => MOD_ROWS.filter(r => r[2] >= 0).map(() => 0)),   // Felgen, Bremssättel, LED, Rauch
  };
  const okIndex = (v, list) => Number.isInteger(v) && v >= 0 && v < list.length;
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (d.best >= 0) store.best = +d.best;
    if (d.tbest >= 0) store.tbest = floor(d.tbest);
    if (d.sbest >= 0) store.sbest = +d.sbest;
    if (d.coins >= 0) store.coins = floor(d.coins);
    if (typeof d.sound === 'boolean') store.sound = d.sound;
    if (typeof d.real === 'boolean') store.real = d.real;
    if (typeof d.view3d === 'boolean') store.view3d = d.view3d;
    if (okIndex(d.mode, MODES)) store.mode = d.mode;
    // Gespeichert wird nach Kennung. Alte Spielstände hatten nur 3 Scooter ohne Kennung.
    const ids = Array.isArray(d.ids) ? d.ids : ['g3', 'g4', 'dx'];
    ids.forEach((id, j) => {
      const i = SCOOTERS.findIndex(s => s.id === id);
      if (i < 0) return;
      if (d.scooter === j) store.scooter = i;
      if (d.owned && d.owned[j]) store.owned[i] = true;
      if (d.dualOff && d.dualOff[j] === true) store.dualOff[i] = true;
      const pk = d.packs && d.packs[j], mo = d.motors && d.motors[j];
      if (Array.isArray(pk) && pk.length === 3 && okIndex(pk[0], CELLS) && Number.isInteger(pk[1]) && Number.isInteger(pk[2]) &&
          pk[1] >= serien(i)[0] && pk[1] <= serien(i)[1] && pk[2] >= P_RANGE[0] && pk[2] <= P_RANGE[1]) store.packs[i] = pk;
      if (Array.isArray(mo) && mo.length === 4 && mo.every((v, k) => okIndex(v, MOTOR_PARTS[k]))) store.motors[i] = mo;
      if (d.color && d.color[j] >= 0 && d.color[j] < COLORS.length) store.color[i] = floor(d.color[j]);
      PARTS.forEach((p, k) => {
        const v = d.tune && d.tune[j] && d.tune[j][k];
        if (v >= 0 && v <= levels(k)) store.tune[i][k] = floor(v);
      });
      MOD_ROWS.forEach(([, list, k]) => {
        const v = k >= 0 && d.mods && d.mods[j] && d.mods[j][k];
        if (okIndex(v, list)) store.mods[i][k] = v;
      });
    });
    if (d.look) for (const [, list, key] of LOOK_ROWS) if (okIndex(d.look[key], list)) store.look[key] = d.look[key];
  } catch (e) { /* kein Speicher: dann eben ohne */ }
  SCOOTERS.forEach((s, i) => { if (s.dual) store.tune[i][DUAL] = 1; });   // ab Werk eingebaut
  const m = /[?&]coins=(\d+)/.exec(location.search);      // zum Testen: ?coins=5000
  if (m) store.coins = +m[1];
  function saveStore() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* egal */ }
  }

  // So fährt der gewählte Scooter (ohne Tuning = genau die Werte von oben)
  const car = { vmax: VMAX0, kmh: MAX_KMH, accel: ACCEL, power: POWER, boost: BOOST_ACCEL, brake: BRAKE };
  // Tempo-Sperre ab Werk (nur E-Bikes): weg mit dem Chip oder mit dem ersten Software-Hack
  const sperre = i => (SCOOTERS[i].limit && !store.tune[i][CHIP] && !store.tune[i][HACK] ? SCOOTERS[i].limit : Infinity);
  function topSpeed(i, offen) {
    const t = store.tune[i], s = SCOOTERS[i];
    if (s.bike) return min(offen ? Infinity : sperre(i), s.kmh + (s.alpha ? 10 * t[CHIP] : 0) + s.gain * t[0] + s.gear * t[RITZEL] + 2 * t[1] + s.volt * t[2] + t[3] + 12 * t[HACK]);
    return SCOOTERS[i].kmh + SCOOTERS[i].gain * t[0] + 2 * (t[1] + t[2] + t[3]) +
      (SCOOTERS[i].dual ? 0 : 5 * t[DUAL]) + 12 * t[HACK];
  }
  function packInfo(pk) {
    // Akku aus S Zellen in Reihe (Spannung) und P parallel (Strom und Kapazität)
    const c = CELLS[pk[0]], V = CELL_V * pk[1], n = pk[1] * pk[2];
    return { V, Ah: c[1] * pk[2], A: c[2] * pk[2], Wh: V * c[1] * pk[2], kg: n * c[3] / 1000 * 1.2, n,
      price: 50 + n * c[4] };
  }
  function motorInfo(mo, count, mf) {
    const st = STATORS[mo[0]], w = WINDS[mo[1]], mg = MAGNETS[mo[2]], co = COOLING[mo[3]];
    return { W: st[1] * mg[1] * co[1] * count * (mf || 1), T: st[1] * mg[1] * w[2] * count, rpm: w[1],
      kg: (st[2] + co[2]) * count, price: (st[3] + w[3] + mg[2] + co[3]) * count * (mf ? 3 : 1) };
  }
  const packOf = i => store.packs[i] || SCOOTERS[i].pack;
  const motorOf = i => store.motors[i] || SCOOTERS[i].motor;
  const sameArr = (a, b) => a.length === b.length && a.every((v, k) => v === b[k]);
  function wsFactors(i, pk, mo) {
    // Umbau im Vergleich zur Serie: Tempo (Spannung × Drehzahl), Leistung (Akku oder Motor,
    // was schwächer ist), Kraft (Drehmoment, zu schwacher Akku bremst), Gewicht
    const sc = SCOOTERS[i], count = store.tune[i][DUAL] ? 2 : 1;
    const b0 = packInfo(sc.pack), m0 = motorInfo(sc.motor, count, sc.mf), b = packInfo(pk), m = motorInfo(mo, count, sc.mf);
    const pb0 = b0.V * b0.A, pb = b.V * b.A;
    return { spd: (b.V / b0.V) * (m.rpm / m0.rpm), pow: min(pb, m.W) / min(pb0, m0.W),
      force: (m.T / m0.T) * min(1, Math.sqrt(pb / pb0)), dm: (b.kg - b0.kg) + (m.kg - m0.kg), wh: b.Wh };
  }
  function cycleMode() {
    store.mode = (store.mode + 1) % MODES.length;
    applyTuning(); saveStore();
    toast(MODES[store.mode][0] + (store.mode === 0 ? ': SANFT UND SPARSAM' : store.mode === 2 ? ': VOLLE KRAFT' : ''));
    play(SND_TICK);
  }
  function toggleDual() {
    const i = store.scooter;
    if (!store.tune[i][DUAL]) { toast('KEIN DUAL-MOTOR (TUNING)'); play(SND_OFF); return; }
    store.dualOff[i] = !store.dualOff[i];
    applyTuning(); saveStore();
    toast(store.dualOff[i] ? 'DUAL-MOTOR AUS: NUR HINTEN' : 'DUAL-MOTOR AN: BEIDE RÄDER');
    play(SND_TICK);
  }
  function modeButtons(x, y, inert) {
    // zwei kleine Schalter wie am Display vom Scooter: Fahrmodus und Dual-Motor
    const md = MODES[store.mode], hasDual = store.tune[store.scooter][DUAL] > 0;
    if (model().bike) { if (button(x, y, 36.5, 8, md[0], { inert, size: 3.8, color: md[3] })) cycleMode(); return; }     // E-Bikes haben nur einen Motor
    if (button(x, y, 19, 8, md[0], { inert, size: 3.6, color: md[3] })) cycleMode();
    if (button(x + 20.5, y, 16, 8, hasDual ? (store.dualOff[store.scooter] ? '1 MOT' : '2 MOT') : '1 MOT',
      { inert, size: 3.4, color: hasDual && !store.dualOff[store.scooter] ? '#8a4fd6' : '#4a4f63' })) toggleDual();
  }
  function simTop() {
    // REAL: Vollgas nachrechnen, bis das Tempo nicht mehr steigt. Spielzustand bleibt unberührt.
    const keys = ['v', 'th', 'om', 'ps', 'po', 'wmode', 'smode', 'landing', 'slanding', 'boost', 'arms', 'crouch', 'kn',
      'acc', 'pullT', 'braking', 'gasOn', 'spinR', 'lockR', 'lockF', 'geo', 'sag', 't'];
    const keep = keys.map(k => G[k]);
    Object.assign(G, { v: 0, th: 0, om: 0, ps: 0, po: 0, wmode: false, smode: false, landing: false, slanding: false,
      boost: false, arms: 0, crouch: false, kn: 0, acc: 0, pullT: 0, braking: false, gasOn: true, sag: 1 });
    let last = -1;
    for (let s = 0; s < 400 && G.v - last > 0.005; s++) {
      last = G.v;
      for (let k = 0; k < 30; k++) { G.geo = geom(); physicsReal(1 / 60, true, false); G.th = 0; G.om = 0; }
    }
    const top = G.v;
    keys.forEach((k, j) => { G[k] = keep[j]; });
    return Math.round(top * 3.6);
  }
  function shownTop(i) {
    // angezeigtes Spitzentempo. Realistisch mit Software-Hack: dort, wo Motorleistung
    // und Luft- plus Rollwiderstand gleich groß sind (keine Sperre mehr)
    if (i !== store.scooter) return topSpeed(i);
    return car.kmh;
    let lo = 1, hi = 400;
    for (let k = 0; k < 40; k++) {
      const v = (lo + hi) / 2, F = min(car.F, car.P / v);
      if (F > 0.5 * RHO * CDA_STAND * v * v + CRR * car.m * G_ACC) lo = v; else hi = v;
    }
    return store.mode === 0 ? min(car.kmh, Math.round(lo * 3.6)) : Math.round(lo * 3.6);
  }
  function applyTuning() {
    const t = store.tune[store.scooter], mdl = SCOOTERS[store.scooter];
    const ws = wsFactors(store.scooter, packOf(store.scooter), motorOf(store.scooter));   // Werkstatt
    const base = topSpeed(store.scooter, true), m0 = RIDER_KG + mdl.kg;
    car.kmh = Math.round(base * ws.spd);
    car.vmax = car.kmh / 3.6;
    const k = base / MAX_KMH;
    car.power = POWER * k * k * k * (t[DUAL] ? DUAL_POWER : 1) * ws.pow;   // genug Kraft für das Tempo
    car.accel = (mdl.accel + 0.8 * t[1] + (t[DUAL] && !mdl.dual ? DUAL_ACCEL : 0) + (mdl.bike ? 0.5 * t[0] + 0.2 * t[1] - 0.25 * t[RITZEL] + (mdl.alpha ? 2.5 * t[CHIP] : 0) : 0)) * ws.force * m0 / (m0 + ws.dm);
    car.wh = ws.wh; car.scr = mdl.bike ? mdl.scr : 0;      // Fender Scrape nur auf dem E-Bike
    car.boost = BOOST_ACCEL + 2.0 * t[2];
    car.brake = BRAKE + 1.0 * t[3];
    // Fahrmodus und Dual-Motor an/aus (wirkt auf beide Physiken)
    const md = MODES[store.mode], single = t[DUAL] > 0 && store.dualOff[store.scooter];
    const k2 = md[1] * (single ? SINGLE : 1);
    car.accel *= k2;
    car.power *= k2;
    car.boost = BOOST_ACCEL * (single ? SINGLE : 1) + 2.0 * t[2];
    car.vmax *= md[2];
    car.kmh = Math.round(car.kmh * md[2]);
    if (car.kmh > sperre(store.scooter)) { car.kmh = sperre(store.scooter); car.vmax = car.kmh / 3.6; }     // E-Bike noch gesperrt: Motor hört auf zu schieben
    // ARCADE: der Motor ist immer mindestens so stark, dass er das Spitzentempo knapp schafft
    // (auch nach Umbau, Hack oder mit nur einem Motor). Serie bleibt genau wie code.py.
    const va = car.vmax, needA = 1.06 * (ROLL + AERO * va * va);
    car.power = max(car.power, needA * (va + 0.5));
    car.accel = max(car.accel, needA);
    car.cells = packOf(store.scooter)[1];
    // --- für die realistische Physik (echte Einheiten: kg, m, N, W) ---
    car.m = m0 + ws.dm;                                   // Fahrer + Scooter (+ Umbau)
    car.L = mdl.L || mdl.wb / PX_PER_M;                        // Radstand (m)
    car.rw = mdl.wheel;
    car.mu = mdl.mu + 0.05 * t[3];                        // Reifen-Tuning = mehr Grip
    car.dual = t[DUAL] > 0 && !single;
    car.hack = t[HACK] > 0;
    car.F = car.accel * car.m * (car.hack ? Math.pow(HACK_POWER, t[HACK]) : 1);   // größte Zugkraft (N), Hack hebt die Stromgrenze
    // Leistung: doppelt so viel, wie der Scooter (aufrecht) für sein Spitzentempo braucht.
    // Oben regelt der Controller ab, darunter zieht er kräftig (wie echte starke Scooter)
    const vt = (topSpeed(store.scooter, true) - 12 * t[HACK]) / 3.6, need = 0.5 * RHO * CDA_STAND * vt * vt + CRR * car.m * G_ACC;
    car.P = 2.0 * vt * need * k2 * (t[DUAL] && !mdl.dual ? 1.25 : 1) * (car.hack ? 1.25 * Math.pow(HACK_POWER, t[HACK] - 1) : 1) * ws.pow;
    car.Fb = car.brake * car.m * (mdl.brems || 1);                           // Bremskraft vorne + hinten zusammen (N)
    // Der Motor schafft immer das TUNING-Tempo (geduckt gegen den Wind), mit 20 % Reserve
    const vT = car.vmax, dragT = 0.5 * RHO * (CDA_STAND - 0.6 * (CDA_STAND - CDA_TUCK)) * vT * vT + CRR * car.m * G_ACC;
    car.P = max(car.P, 1.2 * dragT * vT);
    car.F = max(car.F, 1.2 * dragT);
    car.topReal = undefined;                              // Anzeige neu rechnen, wenn sie gebraucht wird
  }

  // ------------------------------------------------------------------
  // Bildschirm
  // ------------------------------------------------------------------
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let W = 160, H = 120, SC = 1, GY = 92, RX = 60, IL = 0, IR = 0, skyGrad = null;
  const lightCanvas = document.createElement('canvas'), roadCanvas = document.createElement('canvas');

  const ROAD_W = 96;                      // Breite der Asphalt-Kachel (Einheiten)
  const asphalt = (() => {
    // Asphalt: Körnung, feine Risse und geflickte Stellen (einmal gemalt, dann nur noch verschoben)
    const c = document.createElement('canvas'), k = 6;
    c.width = ROAD_W * k; c.height = 36 * k;
    const x = c.getContext('2d');
    let seed = 12345;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 2600; i++) {
      const light = rnd() < 0.5, y = rnd() * c.height;
      x.fillStyle = light ? 'rgba(255,255,255,' + (0.03 + rnd() * 0.07) + ')' : 'rgba(0,0,0,' + (0.05 + rnd() * 0.12) + ')';
      x.fillRect(rnd() * c.width, y, 1 + rnd() * (1.5 + y / 60), 1 + rnd() * 1.5);
    }
    x.fillStyle = 'rgba(0,0,0,0.10)';                           // geflickte Stelle
    x.fillRect(38 * k, 9 * k, 22 * k, 7 * k);
    x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 1;
    x.strokeRect(38 * k, 9 * k, 22 * k, 7 * k);
    x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 1.2; x.lineJoin = 'round';
    for (const [x0, y0] of [[8, 4], [70, 20], [22, 26]]) {      // Risse
      x.beginPath(); x.moveTo(x0 * k, y0 * k);
      let px = x0 * k, py = y0 * k;
      for (let j = 0; j < 9; j++) { px += (4 + rnd() * 9); py += (rnd() - 0.5) * 12; x.lineTo(px, py); }
      x.stroke();
    }
    return c;
  })();
  function resize() {
    const cw = window.innerWidth || 320, ch = window.innerHeight || 240;
    const dpr = min(window.devicePixelRatio || 1, max(1, 1080 / ch));
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    SC = min(canvas.width / 160, canvas.height / 120);
    W = canvas.width / SC;
    H = canvas.height / SC;
    GY = H - 28;                          // hier berühren die Räder die Straße
    const safe = document.getElementById('safe').getBoundingClientRect();
    IL = max(0, safe.left) * dpr / SC;    // Platz für die Kamera-Kerbe
    IR = max(0, cw - safe.right) * dpr / SC;
    RX = max(60, W * 0.36);
    skyGrad = ctx.createLinearGradient(0, 0, 0, GY - 16);
    skyGrad.addColorStop(0, '#2f7fd6');
    skyGrad.addColorStop(0.6, '#6fb4ee');
    skyGrad.addColorStop(1, '#bfe3f8');
    // Sonnenlicht von rechts oben + dunklere Ränder: einmal vormalen, später nur noch darüberlegen
    const lw = canvas.width, lh = canvas.height, lx = lightCanvas.getContext('2d');
    lightCanvas.width = lw; lightCanvas.height = lh;
    let g = lx.createLinearGradient(lw, 0, lw * 0.3, lh * 0.9);
    g.addColorStop(0, 'rgba(255,214,140,0.22)');
    g.addColorStop(0.6, 'rgba(255,214,140,0.04)');
    g.addColorStop(1, 'rgba(40,50,90,0.10)');
    lx.fillStyle = g; lx.fillRect(0, 0, lw, lh);
    g = lx.createRadialGradient(lw / 2, lh * 0.48, lh * 0.45, lw / 2, lh * 0.48, Math.hypot(lw, lh) * 0.56);
    g.addColorStop(0, 'rgba(6,8,20,0)');
    g.addColorStop(1, 'rgba(6,8,20,0.34)');
    lx.fillStyle = g; lx.fillRect(0, 0, lw, lh);
    // Asphalt in der passenden Größe vormalen (dann muss beim Zeichnen nichts mehr skaliert werden)
    roadCanvas.width = Math.ceil(ROAD_W * SC); roadCanvas.height = Math.ceil(37 * SC);
    const rx = roadCanvas.getContext('2d', { alpha: false });
    g = rx.createLinearGradient(0, 0, 0, roadCanvas.height);
    g.addColorStop(0, '#43434e');
    g.addColorStop(1, '#2b2b34');
    rx.fillStyle = g; rx.fillRect(0, 0, roadCanvas.width, roadCanvas.height);
    rx.drawImage(asphalt, 0, 0, roadCanvas.width, roadCanvas.height);
  }
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------------
  // Eingabe: Finger, Maus und Tastatur
  // ------------------------------------------------------------------
  const pointers = new Map();
  let taps = [];
  let keys = 0, keyPressed = 0, touchHeld = 0, held = 0, pressed = 0;
  let usedTouch = false;
  const toUnits = e => ({ x: e.clientX * canvas.width / (window.innerWidth || 1) / SC,
    y: e.clientY * canvas.height / (window.innerHeight || 1) / SC });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    audioInit();
    try {                                       // Querformat festhalten, wo der Browser das erlaubt
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    } catch (err) { /* egal */ }
    if (e.pointerType !== 'mouse') usedTouch = true;
    const p = toUnits(e);
    pointers.set(e.pointerId, p);
    taps.push(p);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
  });
  canvas.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, toUnits(e));
  });
  const up = e => pointers.delete(e.pointerId);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  const KEYMAP = { ArrowUp: BTN_UP, ArrowDown: BTN_DOWN, ArrowLeft: BTN_LEFT, ArrowRight: BTN_RIGHT,
    KeyX: BTN_A, Space: BTN_A, KeyC: BTN_B, KeyB: BTN_B, KeyS: BTN_STOP, KeyV: BTN_STOP,
    Enter: BTN_START, KeyP: BTN_START, Escape: BTN_START };
  window.addEventListener('keydown', e => {
    const b = KEYMAP[e.code];
    if (!b) return;
    e.preventDefault();
    audioInit();
    if (!(keys & b)) keyPressed |= b;
    keys |= b;
  });
  window.addEventListener('keyup', e => { keys &= ~(KEYMAP[e.code] || 0); });
  window.addEventListener('blur', () => { keys = 0; pointers.clear(); });

  // Die Knöpfe auf dem Bildschirm. Ein Finger zählt für den Knopf, der am nächsten ist.
  // Zwischen GAS und BREMSE liegt ein Feld für beide zusammen (Burnout).
  let pads = [];
  function layoutPads() {
    const cx = IL + 31, cy = H - 31, ax = W - IR - 20, ay = H - 26, bx = ax - 31, by = H - 17, bk = model().bike;
    pads = [
      { bit: BTN_UP, x: cx, y: cy - 17, r: 10.5, t: 'WHEELIE', t2: '+BREMSE: STOPPIE', c: '#ffd23f' },
      { bit: BTN_LEFT, x: cx - 18, y: cy, r: 10.5, t: '1 HAND', c: '#ffffff' },
      { bit: BTN_RIGHT, x: cx + 18, y: cy, r: 10.5, t: bk ? 'KNIE' : '0 HAND', t2: bk ? 'WECHSELN' : '', c: '#ffffff' },
      { bit: BTN_DOWN, x: cx, y: cy + 17, r: 10.5, t: bk ? 'STEHEN' : 'KNIE', c: '#ffffff' },
      { bit: BTN_DOWN | BTN_LEFT, x: cx - 15.5, y: cy + 15.5, r: 5, t: '', c: '#ffffff' },
      { bit: bk ? BTN_LEFT | BTN_RIGHT : BTN_DOWN | BTN_RIGHT, x: cx + 15.5, y: cy + 15.5, r: 5, t: bk ? '+1 H' : '', c: '#ffffff' },      // E-Bike: Knie + Einhänder
      { bit: BTN_A, x: ax, y: ay, r: 15, t: 'GAS', c: '#3ccb5a' },
      { bit: BTN_B, x: bx, y: by, r: 12, t: 'BREMSE', c: '#e84a3c' },
      { bit: BTN_A | BTN_B, x: (ax + bx) / 2 - 3.5, y: (ay + by) / 2 - 11.5, r: 6.5, t: 'BURN', c: '#ff8a1f' },
    ];
  }
  function readPads() {
    let bits = 0;
    for (const p of pointers.values()) {
      let best = null, bd = 1.45;
      for (const b of pads) {
        const d = Math.hypot(p.x - b.x, p.y - b.y) / b.r;
        if (d < bd) { bd = d; best = b; }
      }
      if (best) bits |= best.bit;
    }
    return bits;
  }
  function tapped(x, y, w, h) {
    for (const p of taps) if (p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h) return true;
    return false;
  }

  // ------------------------------------------------------------------
  // Ton
  // ------------------------------------------------------------------
  let ac = null, beeps = [], snd = null;
  function audioInit() {
    try {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
      const osc = (type, to) => { const o = ac.createOscillator(); o.type = type; o.connect(to); o.start(); return o; };
      const filter = (type, f, q, to) => {
        const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b;
      };
      const out = gain(0.9, ac.destination);
      // E-Motor: tiefes Summen + das typische hohe Sirren, das mit dem Tempo steigt
      const motor = gain(0, out), mlp = filter('lowpass', 900, 0.7, motor);
      const hum = osc('triangle', mlp), hum2 = osc('sawtooth', gain(0.35, mlp));
      const whine = gain(0, out), wh = osc('sine', whine), wh2 = osc('triangle', gain(0.3, whine));
      // Rauschen für Fahrtwind, quietschende Reifen und Schleifen
      const n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = random() * 2 - 1;
      const noise = ac.createBufferSource();
      noise.buffer = buf; noise.loop = true;
      const wind = gain(0, out), wlp = filter('lowpass', 400, 0.5, wind);
      const tyre = gain(0, out), tbp = filter('bandpass', 1300, 9, tyre), tbp2 = filter('bandpass', 2100, 6, gain(0.5, tyre));
      const scrape = gain(0, out), sbp = filter('bandpass', 3400, 1.2, scrape);
      noise.connect(wlp); noise.connect(tbp); noise.connect(tbp2); noise.connect(sbp);
      noise.start();
      snd = { out, buf, motor, mlp, hum, hum2, whine, wh, wh2, wind, wlp, tyre, tbp, tbp2, scrape };
    } catch (e) { ac = null; snd = null; }
  }
  function play(notes) {
    if (!ac || !store.sound) return;
    try {
      for (const o of beeps) { try { o.stop(); } catch (e) { /* schon fertig */ } }
      beeps = [];
      let t = ac.currentTime + 0.005;
      for (const [f, d] of notes) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'square';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.07, t);
        g.gain.setValueAtTime(0.07, t + d - 0.01);
        g.gain.linearRampToValueAtTime(0, t + d + 0.02);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + d + 0.03);
        beeps.push(o);
        t += d;
      }
    } catch (e) { /* egal */ }
  }
  function noiseHit(freq, q, vol, dur, type) {
    // kurzes Geräusch aus Rauschen: Klatschen, dumpfer Aufprall, Scheppern
    if (!ac || !snd || !store.sound) return;
    try {
      const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = snd.buf; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(f); f.connect(g); g.connect(snd.out);
      n.start(t, random() * 1.5, dur + 0.02);
    } catch (e) { /* egal */ }
  }
  const clapSound = () => noiseHit(1500 + random() * 400, 0.9, 0.8, 0.09);
  function engineSound(v, gas, wild, skid, scrape, dual) {
    // v = Tempo (m/s); wild = 1 Burnout, 2 Boost; skid = Reifen rutschen (0..1); scrape = es schleift
    if (!ac || !snd) return;
    try {
      const t = ac.currentTime, on = store.sound ? 1 : 0;
      const set = (param, value, tc) => param.setTargetAtTime(value, t, tc || 0.04);
      const rev = wild === 1 ? 26 + random() * 2 : v;         // im Burnout dreht der Motor hoch
      const load = wild ? 1 : gas ? 0.75 : 0.25;
      const f = 55 + rev * 9 + (wild === 2 ? 40 : 0);
      set(snd.hum.frequency, f); set(snd.hum2.frequency, f * 2.01);
      const mitte = model().bike ? 1 : 0;                       // E-Bike: Mittelmotor mit Kette sirrt höher und lauter
      set(snd.wh.frequency, f * (mitte ? 8.6 : dual ? 6.2 : 5.3)); set(snd.wh2.frequency, f * (mitte ? 12.9 : 8.07));
      set(snd.mlp.frequency, 500 + rev * 40);
      const run = rev > 0.3 || gas ? 1 : 0;
      set(snd.motor.gain, on * run * (0.035 + 0.075 * load));
      set(snd.whine.gain, on * run * min(1, rev / 12) * (0.008 + 0.03 * load) * (dual || mitte ? 1.4 : 1));
      set(snd.wind.gain, on * min(0.16, v * v * 0.00009), 0.15);
      set(snd.wlp.frequency, 250 + v * 28, 0.15);
      const sq = wild === 1 ? (dual ? 1 : 0.8) : skid * 0.6;
      set(snd.tyre.gain, on * sq * 0.5, 0.03);
      set(snd.tbp.frequency, 1150 + 250 * sin(G.t * 23) + (wild === 1 ? 150 : v * 10), 0.02);
      set(snd.tbp2.frequency, 1900 + 300 * sin(G.t * 17), 0.02);
      set(snd.scrape.gain, on * (scrape ? 0.16 : 0), 0.02);
    } catch (e) { /* egal */ }
  }
  function buzz(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* egal */ }
  }

  // ------------------------------------------------------------------
  // Zeichen-Helfer
  // ------------------------------------------------------------------
  function seg(a, b, w, c) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  function circ(p, r, c) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * PI); ctx.fill();
  }
  function poly(pts, c) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fill();
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  const FONT = ' system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  function text(s, x, y, size, color, align, outline) {
    // y = Oberkante der Schrift; align: 0 links, 1 Mitte, 2 rechts
    ctx.font = '900 ' + size + 'px' + FONT;
    ctx.textAlign = align === 1 ? 'center' : align === 2 ? 'right' : 'left';
    ctx.textBaseline = 'top';
    if (outline !== false) {
      ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.24;
      ctx.strokeStyle = outline || '#101018';
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function textWidth(s, size) {
    ctx.font = '900 ' + size + 'px' + FONT;
    return ctx.measureText(s).width;
  }
  function coins(n, x, y, size, align, color) {
    // Münz-Symbol + Zahl
    const s = String(n), w = textWidth(s, size) + size * 1.15;
    const x0 = align === 1 ? x - w / 2 : align === 2 ? x - w : x;
    circ([x0 + size * 0.45, y + size * 0.5], size * 0.45, '#b8860b');
    circ([x0 + size * 0.45, y + size * 0.5], size * 0.33, '#ffd23f');
    text(s, x0 + size * 1.15, y, size, color || '#ffffff', 0);
  }
  function glowSprite(r, g, b, hard) {
    // runder weicher Fleck (für Rauch, Lichter und Schatten)
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    const col = a => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
    gr.addColorStop(0, col(1)); gr.addColorStop(hard || 0.35, col(0.7)); gr.addColorStop(0.75, col(0.18)); gr.addColorStop(1, col(0));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return c;
  }
  const SPR = { smoke: glowSprite(236, 236, 240, 0.5), grey: glowSprite(170, 170, 180, 0.5), dust: glowSprite(196, 180, 150),
    dark: glowSprite(0, 0, 0, 0.45), red: glowSprite(255, 40, 30), warm: glowSprite(255, 240, 180), fire: glowSprite(255, 140, 40) };
  const tinted = new Map();
  function tintSprite(rgb, hard) {
    // weicher Fleck in einer beliebigen Farbe (für LED und farbigen Rauch), wird gemerkt
    const key = rgb + '/' + (hard || 0);
    if (!tinted.has(key)) tinted.set(key, glowSprite((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, hard));
    return tinted.get(key);
  }
  function smokeSprite() {
    // Rauchfarbe vom Scooter (null = normaler weißer Rauch)
    const c = SMOKES[store.mods[store.scooter][3]][1];
    if (c === -2) return null;
    return tintSprite(c === -1 ? rainbow(floor(random() * 24) / 24) : c, 0.5);
  }
  function glow(spr, x, y, rx, ry, alpha) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(spr, x - rx, y - (ry || rx), rx * 2, (ry || rx) * 2);
    ctx.globalAlpha = 1;
  }
  function hash(n, k) {
    let x = Math.imul(n | 0, 374761393) + Math.imul(k | 0, 668265263);
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  function rainbow(h) {
    const x = floor(h * 1530) % 1530, i = floor(x / 255), f = x % 255;
    if (i === 0) return 0xFF0000 | (f << 8);
    if (i === 1) return ((255 - f) << 16) | 0xFF00;
    if (i === 2) return 0x00FF00 | f;
    if (i === 3) return ((255 - f) << 8) | 0xFF;
    if (i === 4) return (f << 16) | 0xFF;
    return 0xFF0000 | (255 - f);
  }
  function shade(c, k) {
    // k < 0 dunkler, k > 0 heller
    let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
    else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  // ------------------------------------------------------------------
  // Scooter und Fahrer zeichnen (Nullpunkt = Hinterachse)
  // ------------------------------------------------------------------
  function joint(a, b, l1, l2, px, py) {
    // Gelenk (Knie, Ellbogen) zwischen a und b; px/py = dorthin soll es zeigen
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.001;
    if (d >= l1 + l2) { const k = l1 / (l1 + l2); return [a[0] + dx * k, a[1] + dy * k]; }
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    let h = Math.sqrt(max(0, l1 * l1 - x * x));
    const ux = dx / d, uy = dy / d;
    if (-uy * px + ux * py < 0) h = -h;
    return [a[0] + ux * x - uy * h, a[1] + uy * x + ux * h];
  }

  const luma = c => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11, hellesLack = c => luma(c) > 115;      // dann ist die Schrift auf dem E-Bike dunkel
  const REACH = 12.15;                    // so weit reicht der Arm (Schulter bis Griff)
  // ---------------- Der Fahrer lebt, auf E-Bikes und E-Scootern (nur fürs Auge, die Fahr-Physik merkt davon nichts) ----------------
  // gas/br = Hand am Gas und an der Bremse, x/y = Hüfte, n = Oberkörper (Grad, + = zurück), z = seitlich ausbalancieren (-1..1),
  // k = Knie auf, bein = E-Bike: ein Fuß geht zum Ausgleichen von der Raste (seite 1 rechts, -1 links), E-Scooter: das freie Bein schwingt mit. Jeder Wert ist eine Feder: v = Tempo davon
  const LB_FEDER = { gas: [26, 0.62], br: [22, 0.8], x: [9, 0.52], y: [13, 0.5], n: [10, 0.45], z: [5.5, 0.6], k: [7, 0.7], bein: [10, 0.62], kopf: [6, 0.8] };
  const lebenNeu = () => { const L = { t: random() * 50, ruck: 9, beinT: 1.2 + random(), beinAn: 0, seite: 1, v: {} }; for (const n in LB_FEDER) L[n] = L.v[n] = 0; return L; };
  function leben(dt, gas, brake) {
    const L = G.L, m = model(), bk = !!m.bike, v = G.v, wh = clamp(G.th / 0.22, 0, 1), st = G.ps > 0 ? 1 : 0; L.t += dt; L.ruck += dt;
    const t = L.t, r1 = 0.6 * sin(1.7 * t) + 0.4 * sin(2.9 * t + 1) + 0.2 * sin(5.1 * t + 2), r2 = 0.6 * sin(1.3 * t + 4) + 0.4 * sin(2.3 * t) + 0.2 * sin(4.4 * t + 1), r3 = 0.6 * sin(2.1 * t + 2) + 0.4 * sin(3.7 * t);
    const e = clamp((G.th - G.balW) / 0.32, -1.2, 1.2) * wh, wild = wh * (0.6 + 0.4 * (1 - clamp(v / 18, 0, 1))) + 0.3 * st, g = gas ? 1 : 0, b = brake ? 1 : 0;
    // Hochziehen: kurz nach vorn eintauchen, dann mit dem ganzen Gewicht nach hinten reißen
    const vor = L.ruck < 0.07 ? 1 : 0, zug = L.ruck >= 0.07 && L.ruck < 0.40 ? 1 : 0, trick = G.crouch || G.knieAn, platz = m.id === 'levo' ? 0.5 : bk ? 1 : 1.15;      // platz: auf dem schmalen Sattel kann er weniger rutschen
    // Nah am Gleichgewicht nimmt er ab und zu einen Fuß von der Raste
    L.beinT -= dt;
    if (L.beinAn > 0) { L.beinAn -= dt; if (L.beinAn <= 0) L.beinT = 1.6 + random() * 2.6; }
    else if (bk && L.beinT <= 0 && wh === 1 && !trick && !m.kurbel && G.th > 0.42 && G.th < 1.35) { L.beinAn = 0.7 + random() * 0.9; L.seite = L.z > 0 ? -1 : 1; if (random() < 0.35) L.seite = -L.seite; }
    if (trick || !wh) L.beinAn = 0;
    const ziel = { gas: g * (1 + 0.05 * r3), br: b,
      x: platz * (wh * (1.8 * b - 1.3 * g + 1.7 * e + 0.75 * r1) + 0.9 * vor - 1.9 * zug + (1 - wh) * (0.35 * b - 0.3 * g)),
      y: 0.22 * clamp(v / 25, 0, 1) * sin(t * 15) * (0.5 + 0.5 * r1) + (bk ? wh * (0.5 * max(0, r2) + 0.4 * b) + 1.3 * zug + (G.crouch ? 0.4 + 0.4 * sin(t * 8) : 0)
        : (G.crouch ? 0.4 : 1) * (-wh * (0.6 * max(0, r2) + 1.7 * b + 0.35 * g) - 2.2 * vor + 0.4 * zug)),      // auf dem Scooter steht er: die Knie federn
      n: wh * (9 * g - 12 * b - 9 * e + 4 * r3) - clamp(G.om, -1.5, 1.5) * 5 * wh - 10 * vor + 14 * zug + st * 2 * r3,
      z: wild * clamp(0.75 * r2 + 0.35 * r1, -1, 1), k: wh * (0.35 + 0.5 * Math.abs(L.z) + 0.3 * b), bein: bk ? (L.beinAn > 0 ? 1 : 0) : wh * (0.15 * r1 + 0.10 * g - 0.20 * b),
      kopf: soft(clamp((G.th - 0.5) / 0.45, 0, 1)) + 0.35 * wh * r1 };
    if (!bk) { if (ziel.x > 0) ziel.x *= 0.3; if (ziel.n < 0) ziel.n *= 0.6; }      // auf dem Scooter ist der Lenker schon nah an der Brust
    const n = Math.ceil(dt * 120), h = dt / n;
    for (const q in LB_FEDER) { const [w, d] = LB_FEDER[q]; for (let i = 0; i < n; i++) { L.v[q] += ((ziel[q] - L[q]) * w * w - 2 * d * w * L.v[q]) * h; L[q] += L.v[q] * h; } }
  }

  function body(th, pose, lean, mdl) {
    const dy = mdl.dy;
    if (mdl.bike) {
      // E-BIKE: der Fahrer sitzt auf dem Sattel (pose 0) oder steht in den Rasten (pose 2) und dreht sich mit dem Rahmen
      const ct = cos(th), st = sin(th), L = G.L, e = soft(clamp(G.kn, 0, 2) / 2), au = soft(clamp(pose, 0, 2) / 2) * (1 - e), up = clamp(th / 0.75, 0, 1);      // e = STEHEN (ein Fuß auf dem Sitz), au = nur aufstehen, beide Füße auf den Rasten
      const S = (x, y) => [x * ct - y * st, -(x * st + y * ct)], P = haltung(mdl), kn = clamp(G.knie, 0, 1), h = G.th >= 0 ? soft(clamp((th - 0.95) / 0.65, 0, 1)) : 0;
      const k = soft(kn), hop = 1.3 * k * (1 - G.kside * G.kside), H_ = [0, 1].map(i => { const a0 = mdl.hip[i] + (mdl.steh[i] - mdl.hip[i]) * au, a = a0 + (P.steh[i] - a0) * e; return a + (P.knie[i] - a) * k + (i ? hop : (mdl.kurbel ? -3.2 : -5.5) * h * (1 - e) * (1 - k)); });
      // er rutscht auf dem Sitz vor und zurück; das gestreckte Bein muss dabei die Raste noch erreichen
      const lx = 1 - 0.55 * max(e, k); H_[0] += L.x * lx - 1.5 * soft(G.hs) * (1 - e) * (1 - k); H_[1] += max(-0.25, L.y) * lx;
      if (e + k > 0.5) { const dx = H_[0] - P.fuss[0], dy = H_[1] - P.fuss[1], q = LEG * 1.985 / Math.hypot(dx, dy); if (q < 1) { H_[0] = P.fuss[0] + dx * q; H_[1] = P.fuss[1] + dy * q; } }
      const es = max(e, au), phi0 = mdl.phi + (32 - mdl.phi) * es, phi = ((phi0 + (36 - phi0) * k) * (1 - 0.35 * up) + 20 * h) * (th < 0 ? 0.3 : 1);       // Beugung nach vorn, im Wheelie streckt er sich nach hinten
      const u = e * (1 - k) * soft(clamp((th - 0.35) / 0.4, 0, 1)), auf = u > 0 ? aufrecht(th, mdl, u) : null; let psi = th * 180 / PI - phi + 40 * soft(G.hs) * (1 - e) * (1 - k);
      if (auf) { for (const i of [0, 1]) H_[i] += (auf.H[i] - H_[i]) * u; psi += (auf.psi - psi) * u; }
      return { S, hip: S(H_[0], H_[1]), cp: ct, sp: st, th, psi, auf, bike: mdl, H_, grip: S(mdl.grip[0], mdl.grip[1]), gz: mdl.gz };
    }
    // die wichtigen Punkte: S = Scooter-Koordinaten (x nach vorn, y nach oben),
    // hip = Hüfte, psi = Neigung vom Oberkörper (Grad)
    const ct = cos(th), st = sin(th), cp = cos(th * lean), sp = sin(th * lean);
    const S = (x, y) => [x * ct - y * st, -(x * st + y * ct)];
    const mx = 9.5 * ct - (0.6 + dy) * st, my = -9.5 * st - (0.6 + dy) * ct;
    const p = clamp(pose, 0, 2), i = p >= 1 ? 1 : 0, f = p - i, A = POSES[i], B = POSES[i + 1];
    const hx = A[0] + (B[0] - A[0]) * f, hy = A[1] + (B[1] - A[1]) * f;
    // hip0 = ohne die Bewegung aus leben() (damit rechnet das freie Bein in der Physik), hip = mit; das hintere Bein muss den Fuß noch erreichen
    const L = G.L, hip0 = [mx + hx * cp - hy * sp, my - hx * sp - hy * cp], hip = [hip0[0] + L.x * cp - L.y * sp, hip0[1] - L.x * sp - L.y * cp];
    { const an = S(5.5, 2.3 + dy), dx = hip[0] - an[0], dy_ = hip[1] - an[1], d = Math.hypot(dx, dy_), m = max(LEG * 1.985, Math.hypot(hip0[0] - an[0], hip0[1] - an[1])); if (d > m) { hip[0] = an[0] + dx * m / d; hip[1] = an[1] + dy_ * m / d; } }
    return { S, hip, hip0, boden: mdl.r - 1.5, cp, sp, th, psi: th * 180 / PI * lean + A[2] + (B[2] - A[2]) * f, grip: S(20.3, 22.8), gz: 5.7 };
  }
  function aufrecht(th, m, u) {
    // E-BIKE, STEHEN im Wheelie: der Fahrer steht ganz aufrecht hinter dem Bike, die Füße hinten auf dem Kotflügel, die Arme gestreckt am Lenker.
    // u = wie weit er schon dort ist (0..1). Gerechnet wird in der Welt (x nach vorn, y nach oben), zurück kommen Punkte am Bike
    const ct = cos(th), st = sin(th), L = G.L, W = (x, y) => [x * ct - y * st, x * st + y * ct], B = (x, y) => [x * ct + y * st, -x * st + y * ct];
    const v = 0.45 * clamp((1.05 - th) / 0.6, 0, 1), F = W(m.heck[0] + 1.5 + (m.tritt[0] - m.heck[0]) * v, m.heck[1] + (m.tritt[1] - m.heck[1]) * v), gr = W(m.grip[0], m.grip[1]);
    const A = [F[0] - 1.2, max(F[1] + 1.9, 2.3 - m.r)], bein = LEG * (1.90 + 0.05 * clamp(L.y, -1, 1)), lang = bein + TORSO - 0.6;
    // so weit nach hinten, bis die Arme gestreckt sind, aber höchstens 11 Grad
    const dx = gr[0] - A[0], dy = gr[1] - A[1], D = Math.hypot(dx, dy), R = 11.5, w = Math.acos(clamp((D * D + lang * lang - R * R) / (2 * D * lang), -1, 1));
    const a = clamp(Math.atan2(dx, dy) - w + rad(1.5 * L.x), rad(-11), rad(30)), H = [A[0] + sin(a) * bein, A[1] + cos(a) * bein];
    const A2 = [A[0] - 2.0 - 0.5 * sin(L.t * 2.3), A[1] + 1.5 + 0.4 * sin(L.t * 3.1)];                                      // der linke Fuß bleibt locker daneben
    return { u, fuss: [B(A[0], A[1]), B(A2[0], A2[1])], H: B(H[0], H[1]), psi: -a * 180 / PI };
  }
  function haltung(m) {
    // E-BIKE: Hüfte beim STEHEN (ein Fuß auf dem Sitz) und bei KNIE AUF SITZ, so dass das andere Bein gestreckt bis auf die Raste reicht
    if (m.pos) return m.pos;
    const P = [m.rast[0] - 1.3, m.rast[1] + m.kurbel + 2.1];      // (mit Pedalen: das Pedal steht oben)
    const hue = (A, l) => { const dx = A[0] - P[0], dy = A[1] - P[1], D = Math.hypot(dx, dy), L = LEG * 1.97, a = clamp((L * L - l * l + D * D) / (2 * D), -L, L), h = Math.sqrt(max(0, L * L - a * a)); return [P[0] + dx / D * a - dy / D * h, P[1] + dy / D * a + dx / D * h]; };
    const fs = [m.tritt[0] - 1.3, m.tritt[1] + 2.2], kn = [m.knie[0], m.knie[1] + 1.5];
    return m.pos = { fs, kn, fuss: P, steh: hue(fs, 6.9), knie: hue(kn, LEG) };
  }
  function psiOf(g, o) {
    // Neigung vom Oberkörper (Grad). Auf dem E-Bike nur so weit, dass die Hände am Griff bleiben
    const m = g.bike, p = g.psi + (o.tilt || 0) + G.L.n;
    if (!m) {
      // E-Scooter: auch hier bleiben die Hände am Griff (außer beim No-Hander)
      const A = TORSO - 0.6, q = rad(p - G.L.n), d0 = Math.hypot(g.hip0[0] - A * sin(q) - g.grip[0], g.hip0[1] - A * cos(q) - g.grip[1]), dx = g.grip[0] - g.hip[0], dy = g.hip[1] - g.grip[1], D = Math.hypot(dx, dy);
      const R2 = max(d0 * d0, REACH * REACH - (g.gz - 3.9) * (g.gz - 3.9)), mid = Math.atan2(dx, dy) * 180 / PI, w = Math.acos(clamp((D * D + A * A - R2) / (2 * A * D), -1, 1)) * 180 / PI;
      const pc = -clamp(-p, mid - w, mid + w);
      return pc + (p - pc) * (o.arms === 2 && !o.clap ? 1 : soft(o.clap || 0));
    }
    const A = TORSO - 0.6, dx = m.grip[0] - g.H_[0], dy = m.grip[1] - g.H_[1], D = Math.hypot(dx, dy), RA = REACH + 2.2 * soft(G.hs), R2 = RA * RA - (m.gz - 3.9) * (m.gz - 3.9);      // (Hand Scrape: die rechte Schulter kommt hoch)
    const t = g.th * 180 / PI, mid = Math.atan2(dx, dy) * 180 / PI, w = Math.acos(clamp((D * D + A * A - R2) / (2 * A * D), -1, 1)) * 180 / PI;
    const phi = clamp(t - p, mid - w, mid + w), frei = o.arms === 2 && !o.clap ? 1 : soft(o.clap || 0);
    return t - (phi - 9 * frei);                              // ohne Hände richtet er sich auf
  }
  function beine(g) {
    // E-BIKE: Füße auf den Rasten oder auf den Pedalen (G.crank = Winkel der Kurbel). [rechts, links]
    const m = g.bike, S = g.S, a = m.kurbel ? G.crank : 0;
    // STEHEN: der rechte Fuß steht auf dem Sitz. KNIE AUF SITZ: G.kside = 1 rechtes, -1 linkes Knie; der andere Fuß bleibt auf der Raste
    const P = haltung(m), L = G.L, e = soft(clamp(G.kn, 0, 2) / 2) * (1 - soft(clamp(G.knie, 0, 1)));
    return [1, -1].map(s => {
      const x = m.rast[0] + s * m.kurbel * cos(a) - 1.3, y = m.rast[1] - s * m.kurbel * sin(a) + 2.1, t = s > 0 ? e : 0, w = soft(clamp(G.knie, 0, 1)) * soft((1 + s * G.kside) / 2);
      const kx = P.kn[0] - LEG * 0.995, ky = P.kn[1] + 0.35, b = [x + (P.fs[0] - x) * t, y + (P.fs[1] - y) * t], l = s === L.seite ? max(0, L.bein) * (1 - t) * (1 - w) : 0,      // l = Fuß weg von der Raste, das Bein pendelt
        A = [b[0] + (kx - b[0]) * w - 3 * w * (1 - w) - (2.4 + 0.8 * sin(L.t * 6)) * l, b[1] + (ky - b[1]) * w - 3.4 * l];
      const q = g.auf, u = q ? q.u : 0; if (u) { const Z = q.fuss[s > 0 ? 0 : 1]; A[0] += (Z[0] - A[0]) * u; A[1] += (Z[1] - A[1]) * u; }
      const f = (-3.0 * w - 0.45 * l) * (1 - u) - (g.th + (s > 0 ? 0.12 : 0.45)) * u, cf = cos(f), sf = sin(f), F = (dx, dy) => S(A[0] + dx * cf - dy * sf, A[1] + dx * sf + dy * cf), ankle = S(A[0], A[1]), bogen = sin(PI * t) + sin(PI * w);
      return { ankle, heel: F(-1.3, -0.85), toe: F(3.0, -1.1), knee: joint(ankle, g.hip, LEG, LEG, g.cp + (1 - g.cp) * u, -g.sp * (1 - u)),
        z: (m.pz + (1.35 - m.pz) * max(t, w) + 1.6 * bogen + 3.6 * l) * (1 - u) + 2.5 * u + 2.5 * sin(PI * u), kz: 3.5 + (4.6 - 3.5) * t * (1 - u) - 0.4 * u + (1.75 - 3.5) * w + 1.2 * sin(PI * w) + (1.7 * L.k + 1.1 * s * L.z) * (1 - w) + 2.6 * l };
    });
  }

  function wheel(p, r, rot, kind, col, motor, th, spin, cal) {
    // kind: 0 normal, 1 Stollen (Gelände), 2 extra breit; spin = wie schnell es dreht (rad/s)
    circ(p, r, '#15151a');
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#26262d'; ctx.lineWidth = 0.45;         // Flanke vom Reifen
    ctx.beginPath(); ctx.arc(p[0], p[1], r - (kind === 2 ? 1.6 : 1.1), 0, 2 * PI); ctx.stroke();
    if (kind === 1) {
      ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 1.1;
      ctx.setLineDash([1.1, 1.3]); ctx.lineDashOffset = -rot * r;
      ctx.beginPath(); ctx.arc(p[0], p[1], r - 0.45, 0, 2 * PI); ctx.stroke();
      ctx.setLineDash([]);
    }
    const ri = r * (kind === 2 ? 0.46 : 0.56), fast = clamp((Math.abs(spin || 0) - 18) / 30, 0, 1);
    if (kind === 2) circ(p, ri + 0.7, col);
    circ(p, ri, RIM_C === null ? '#8d939d' : shade(RIM_C, -0.25));
    circ(p, ri - 0.5, RIM_C === null ? '#aeb4bd' : hex(RIM_C));
    ctx.strokeStyle = RIM_C === null ? '#555b66' : shade(RIM_C, -0.55);
    ctx.lineWidth = 0.75;                                      // Speichen (verwischen bei hohem Tempo)
    ctx.globalAlpha = 1 - 0.75 * fast;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = rot + k * PI / 3;
      ctx.moveTo(p[0] - cos(a) * ri, p[1] - sin(a) * ri);
      ctx.lineTo(p[0] + cos(a) * ri, p[1] + sin(a) * ri);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (fast > 0) {
      ctx.strokeStyle = 'rgba(85,91,102,' + (0.35 * fast) + ')'; ctx.lineWidth = ri * 0.5;
      ctx.beginPath(); ctx.arc(p[0], p[1], ri * 0.62, 0, 2 * PI); ctx.stroke();
    }
    const rd = r * 0.4;                                        // Bremsscheibe mit Löchern
    ctx.strokeStyle = '#d6dae0'; ctx.lineWidth = r * 0.11;
    ctx.beginPath(); ctx.arc(p[0], p[1], rd, 0, 2 * PI); ctx.stroke();
    if (fast < 1) {
      ctx.strokeStyle = 'rgba(70,74,84,' + (0.8 - 0.8 * fast) + ')'; ctx.lineWidth = r * 0.05;
      ctx.setLineDash([0.35, rd * PI / 4 - 0.35]); ctx.lineDashOffset = -rot * rd;
      ctx.beginPath(); ctx.arc(p[0], p[1], rd, 0, 2 * PI); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (motor) { circ(p, r * 0.33, '#3a3b44'); circ(p, r * 0.25, '#17171c'); circ(p, r * 0.1, '#a8aeb6'); }
    else circ(p, r * 0.2, '#17171c');
    const a = rad(135) + (th || 0);                            // Bremssattel (dreht sich nicht mit)
    const q = [p[0] + cos(a) * rd, p[1] - sin(a) * rd];
    seg([q[0] - sin(a) * 0.7, q[1] - cos(a) * 0.7], [q[0] + sin(a) * 0.7, q[1] + cos(a) * 0.7], r * 0.26, CAL_C || cal || '#c4282a');
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.6; ctx.lineCap = 'butt';     // Glanz auf dem Reifen
    ctx.beginPath(); ctx.arc(p[0], p[1], r - 0.8, -2.4, -1.2); ctx.stroke();
  }

  function fender(S, th, x, r, a0, a1, c) {
    // Schutzblech: Bogen um das Rad, Winkel in Grad (0 = nach vorn, 90 = oben)
    const p = S(x, 0);
    ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(p[0], p[1], r + 1.5, -(rad(a1) + th), -(rad(a0) + th)); ctx.stroke();
  }

  function shock(a, b, w, col) {
    // Federbein: Dämpfer in der Mitte, Feder im Zickzack außen herum
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L * w / 2, ny = dx / L * w / 2, n = max(6, Math.round(L / 0.5));
    seg(a, b, w * 0.42, '#23242c');
    ctx.strokeStyle = col; ctx.lineWidth = 0.42; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = 0.1 + 0.8 * i / n, sg = i & 1 ? 1 : -1;
      const x = a[0] + dx * t + nx * sg, y = a[1] + dy * t + ny * sg;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    circ(a, w * 0.36, '#6a6f7a'); circ(b, w * 0.36, '#6a6f7a');
  }

  function lettering(S, th, x, y, str, size, col, along) {
    // Schrift auf dem Scooter; along = Richtung in Grad (0 = nach vorn, 90 = nach oben)
    const q = S(x, y);
    ctx.save();
    ctx.translate(q[0], q[1]);
    ctx.rotate(-(th + rad(along || 0)));
    ctx.font = 'italic 900 ' + size + 'px' + FONT;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }

  function checker(S, x, y, col) {
    // kleines Karo-Muster (Aufkleber)
    const q = 0.62;
    for (const [i, k] of [[0, 0], [1, 1], [2, 0], [3, 1]])
      poly([S(x + i * q, y + k * q), S(x + i * q + q, y + k * q), S(x + i * q + q, y + k * q - q), S(x + i * q, y + k * q - q)], col);
  }

  function cable(S, a, c, b) {
    // Bremskabel: dünner Bogen vom Lenker nach unten
    const p0 = S(a[0], a[1]), p1 = S(c[0], c[1]), p2 = S(b[0], b[1]);
    ctx.strokeStyle = '#101014'; ctx.lineWidth = 0.38; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.stroke();
  }

  function drawScooter(model, S, th, col, rotF, rotR, dual, spinF, spinR) {
    // Alle Scooter sind nach Fotos der echten Modelle gezeichnet (Seitenansicht).
    // Koordinaten: Hinterachse = 0,0; x nach vorn, y nach oben. Griff bei 20.3 / 22.8.
    const c = hex(col), cd = shade(col, -0.3), cl = shade(col, 0.4);
    const D = '#17171c', D2 = '#2a2b33', ST = '#8d939d', RED = '#e0282a', CY = '#2bd4ff';
    const r = model.r, wb = model.wb;
    const hi = 'rgba(255,255,255,0.2)';
    if (model.bike) {
      EB.mal2d(EB.teile(model.id, store.tune[SCOOTERS.indexOf(model)]), { ctx, S, lack: [c, cd, cl], felge: RIM_C === null ? null : hex(RIM_C), zange: CAL_C, akzent: CAL_C || '#2f7de1',
        sitz: model.sitzfarbe ? '#6b452c' : null, schrift: hellesLack(col) ? '#15161a' : '#eceef2', rotF, rotR, spinF, spinR, kurbel: G.crank });
      return;
    }
    if (model.id === 'g3') {
      // --- Ninebot Max G3: schlank, schwarzes Fahrwerk, rote Federn und Bremssättel ---
      wheel(S(0, 0), r, rotR, 0, c, true, th, spinR, RED);
      wheel(S(wb, 0), r, rotF, 0, c, dual, th, spinF, RED);
      fender(S, th, 0, r, 22, 158, D);                          // langes Schutzblech hinten
      seg(S(-5.7, 3.4), S(-6.1, 2.2), 1.1, D2);
      circ(S(-5.9, 2.9), 0.75, '#ff3b30');                      // Rücklicht
      fender(S, th, wb, r, 42, 152, D);
      seg(S(0, 0), S(5.6, -0.9), 2.0, D2);                      // Schwinge hinten
      circ(S(0, 0), 0.8, ST);
      shock(S(1.3, 2.5), S(5.0, 0.5), 1.6, RED);                // Federbein hinten
      seg(S(wb, 0), S(24.8, 4.4), 2.1, D);                      // Gabel
      circ(S(wb, 0), 0.8, ST);
      shock(S(25.0, 3.4), S(23.8, 7.2), 1.6, RED);              // Hydraulik-Federung vorn
      seg(S(10.6, -2.2), S(9.2, -4.7), 0.55, '#6a6f7a');        // Ständer
      poly([S(4.4, 0.9), S(18.4, 0.9), S(20.4, -0.5), S(19.6, -2.3), S(5.0, -2.3), S(3.8, -0.9)], c);    // Trittbrett
      poly([S(4.3, -1.35), S(20.1, -1.35), S(19.6, -2.3), S(5.0, -2.3)], cd);
      seg(S(5.2, 0.95), S(18.0, 0.95), 0.8, D2);                // Gummi-Matte
      seg(S(4.9, -0.2), S(6.1, -0.2), 0.7, '#ff8a1f');          // Reflektoren
      seg(S(17.6, -0.2), S(18.8, -0.2), 0.7, '#ff8a1f');
      lettering(S, th, 8.2, -0.2, model.label, 1.45, cl, 0);
      seg(S(18.6, -0.7), S(23.0, 6.2), 3.0, c);                 // Hals
      seg(S(19.6, 0.0), S(23.3, 5.7), 0.45, hi);
      cable(S, [22.4, 22.6], [27.6, 15], [24.7, 6.4]);
      seg(S(23.2, 8.0), S(20.9, 22.2), 2.1, c);                 // Lenkstange
      seg(S(23.7, 8.8), S(21.5, 21.8), 0.42, hi);
      circ(S(23.3, 7.0), 1.75, D2);                             // Klapp-Gelenk
      circ(S(23.3, 7.0), 0.6, RED);
      seg(S(22.4, 20.3), S(22.7, 21.9), 1.6, '#fff3b8');        // Licht
      seg(S(19.8, 23.7), S(22.8, 24.0), 1.6, D);                // Display im Lenker
      seg(S(20.3, 24.5), S(22.3, 24.7), 0.5, CY);
      seg(S(20.9, 22.3), S(23.3, 21.3), 0.45, ST);              // Bremshebel
      circ(S(20.3, 22.8), 1.3, D);
    } else if (model.id === 'g4') {
      // --- Kukirin G4: kantiger Rahmen, breite Reifen, schwarze Lenkstange, orange Details ---
      const O = '#ff7a1a', K = '#1c1d24';
      wheel(S(0, 0), r, rotR, 1, c, true, th, spinR, O);
      wheel(S(wb, 0), r, rotF, 1, c, dual, th, spinF, O);
      fender(S, th, 0, r, 38, 142, D);
      fender(S, th, wb, r, 52, 128, D);
      seg(S(0, 0), S(5.8, 0.2), 2.9, c);                        // Schwinge hinten
      seg(S(0.6, 0.6), S(5.4, 0.8), 0.4, cl);
      circ(S(0, 0), 0.95, ST);
      shock(S(0.9, 3.0), S(5.0, 1.2), 1.7, '#9aa0aa');
      seg(S(2.6, 1.6), S(0.6, 5.2), 1.2, D2);                   // Fußstütze hinten
      poly([S(-3.7, 7.2), S(-3.1, 8.1), S(4.5, 4.2), S(3.9, 3.3)], D);
      seg(S(-3.5, 7.6), S(-3.95, 6.8), 0.9, '#ff3b30');
      seg(S(24.9, 8.6), S(25.5, 3.0), 2.5, K);                  // Lenksäule nach unten
      seg(S(24.2, 2.7), S(wb, 0), 2.9, c);                      // Schwinge vorn
      seg(S(24.4, 3.3), S(26.6, 0.7), 0.4, cl);
      circ(S(wb, 0), 0.95, ST);
      shock(S(26.1, 7.6), S(26.9, 1.5), 1.9, '#9aa0aa');        // Federbein vorn
      seg(S(11.6, -1.7), S(13.0, -5.3), 0.6, '#6a6f7a');        // Ständer
      poly([S(3.6, 1.5), S(20.2, 1.5), S(21.6, 0.2), S(20.6, -1.7), S(4.4, -1.7), S(3.2, -0.2)], c);    // Trittbrett
      poly([S(3.8, -0.9), S(21.0, -0.9), S(20.6, -1.7), S(4.4, -1.7)], cd);
      seg(S(4.6, 1.55), S(19.4, 1.55), 0.8, D2);
      checker(S, 4.6, 0.55, O);
      checker(S, 17.0, 0.55, O);
      poly([S(8.0, 0.7), S(10.2, 0.7), S(10.2, -0.2), S(8.0, -0.2)], '#ffd23f');     // Aufkleber
      seg(S(19.4, -0.2), S(23.8, 7.6), 3.5, c);                 // schräger Träger zum Lenkkopf
      seg(S(20.5, 0.6), S(24.2, 7.1), 0.45, cl);
      checker(S, 20.9, 3.6, O);
      seg(S(23.3, 8.2), S(25.3, 9.7), 2.7, D2);                 // Klapp-Gelenk
      circ(S(24.3, 8.95), 0.6, O);
      cable(S, [22.6, 23], [28.4, 16], [26.4, 6.6]);
      seg(S(24.3, 9.9), S(21.3, 22.0), 3.0, K);                 // breite schwarze Lenkstange
      seg(S(25.2, 10.4), S(22.3, 21.8), 0.4, hi);
      lettering(S, th, 23.75, 11.6, model.label, 1.5, O, 103.8);
      poly([S(19.5, 23.2), S(24.5, 23.0), S(25.1, 24.4), S(21.4, 25.7), S(19.7, 24.9)], D);     // Cockpit mit LED-Licht
      seg(S(20.3, 24.6), S(22.4, 25.0), 0.6, CY);
      seg(S(24.5, 23.4), S(24.8, 24.1), 0.9, '#fff3b8');
      seg(S(20.9, 22.3), S(23.4, 21.4), 0.45, ST);
      circ(S(20.3, 22.8), 1.3, D);
    } else if (model.id === 'x4') {
      // --- Xiaomi 4 Pro: schlank und schlicht, langes Schutzblech, ohne Federung ---
      wheel(S(0, 0), r, rotR, 0, c, true, th, spinR, '#9aa0aa');
      wheel(S(wb, 0), r, rotF, 0, c, dual, th, spinF, '#9aa0aa');
      fender(S, th, 0, r, 18, 160, c);
      circ(S(-5.6, 3.3), 0.75, '#ff3b30');
      fender(S, th, wb, r, 45, 150, c);
      seg(S(wb, 0), S(23.8, 5.2), 1.9, D);                      // Gabel
      circ(S(wb, 0), 0.8, ST);
      seg(S(10.2, -2.0), S(8.8, -4.5), 0.5, '#6a6f7a');         // Ständer
      poly([S(3.5, 0.8), S(19.0, 0.8), S(20.2, -0.4), S(19.4, -2.0), S(4.2, -2.0), S(3.0, -0.6)], c);   // Trittbrett
      poly([S(3.4, -1.2), S(19.8, -1.2), S(19.4, -2.0), S(4.2, -2.0)], cd);
      seg(S(4.4, 0.85), S(18.4, 0.85), 0.8, D2);
      lettering(S, th, 7.4, -0.5, model.label, 1.4, cl, 0);
      seg(S(18.6, -0.6), S(23.2, 6.0), 2.6, c);                 // Hals
      circ(S(23.4, 6.5), 1.4, D2);                              // Klapp-Gelenk
      cable(S, [22.0, 22.4], [27.0, 15], [24.0, 6.6]);
      seg(S(23.4, 7.2), S(21.0, 22.2), 1.8, c);                 // Lenkstange
      seg(S(23.8, 7.8), S(21.5, 21.8), 0.4, hi);
      seg(S(21.6, 20.8), S(21.9, 22.0), 1.3, '#fff3b8');        // Licht
      seg(S(19.8, 23.5), S(22.6, 23.8), 1.5, D);
      seg(S(20.3, 24.2), S(22.1, 24.4), 0.5, CY);
      seg(S(20.9, 22.3), S(23.3, 21.3), 0.45, ST);
      circ(S(20.3, 22.8), 1.3, D);
    } else if (model.id === 'v10') {
      // --- VSETT 10+: schwarz, Schwingen vorn und hinten mit orangen Federn ---
      const O = '#ff8a1f', K = '#1c1d24';
      wheel(S(0, 0), r, rotR, 0, c, true, th, spinR, O);
      wheel(S(wb, 0), r, rotF, 0, c, dual, th, spinF, O);
      fender(S, th, 0, r, 30, 140, D);
      seg(S(-4.6, 4.6), S(-5.4, 3.6), 1.2, D2);
      seg(S(0, 0), S(6.0, 0.6), 2.6, K);                        // Schwinge hinten
      circ(S(0, 0), 0.9, ST);
      shock(S(1.0, 3.0), S(5.4, 0.8), 1.7, O);
      seg(S(11.4, -2.4), S(10.0, -5.2), 0.55, '#6a6f7a');
      poly([S(3.2, 1.6), S(20.4, 1.6), S(21.6, 0.2), S(20.6, -2.4), S(4.2, -2.4), S(2.8, -0.6)], c);   // Trittbrett
      poly([S(3.4, -1.3), S(21.2, -1.3), S(20.6, -2.4), S(4.2, -2.4)], cd);
      seg(S(4.0, -0.4), S(19.6, -0.4), 0.5, O);                 // orange Linie
      seg(S(4.2, 1.65), S(19.8, 1.65), 0.8, D2);
      poly([S(19.2, 1.4), S(21.8, 1.4), S(25.0, 8.6), S(22.8, 9.4)], K);         // Hals
      seg(S(wb, 0), S(24.2, 3.0), 2.6, K);                      // Schwinge vorn
      shock(S(25.6, 7.4), S(26.6, 2.2), 1.8, O);                // Federbein vorn
      circ(S(wb, 0), 0.9, ST);
      fender(S, th, wb, r, 55, 130, D);
      cable(S, [22.2, 22.8], [28.0, 16.6], [25.0, 9.0]);
      seg(S(24.2, 9.4), S(21.2, 22.4), 2.4, K);                 // Lenkstange
      seg(S(24.9, 9.9), S(21.9, 22.0), 0.4, hi);
      circ(S(23.8, 10.8), 1.2, O);                              // Klemmring
      lettering(S, th, 23.0, 13.2, model.label, 1.5, O, 106);
      circ(S(25.4, 9.8), 1.4, K); circ(S(25.7, 9.8), 0.9, '#fff3b8');           // Scheinwerfer
      seg(S(19.3, 23.5), S(23.4, 23.8), 2.2, D);
      seg(S(20.0, 24.4), S(22.6, 24.6), 0.6, CY);
      seg(S(20.9, 22.3), S(23.4, 21.4), 0.45, ST);
      circ(S(20.3, 22.8), 1.3, O);
    } else if (model.id === 'ph') {
      // --- Apollo Phantom: großer gebogener Bügel vorn, bunte LED-Leiste an der Lenkstange ---
      const K = '#1c1d24', LED = hex(rainbow((G.t * 0.25) % 1));
      wheel(S(0, 0), r, rotR, 0, c, true, th, spinR, '#d8262c');
      wheel(S(wb, 0), r, rotF, 0, c, dual, th, spinF, '#d8262c');
      fender(S, th, 0, r, 30, 140, D);
      seg(S(0, 0), S(6.0, 0.4), 2.6, K);
      circ(S(0, 0), 0.9, ST);
      shock(S(1.2, 2.8), S(5.4, 0.6), 1.6, '#c9ced6');
      seg(S(11.4, -2.2), S(10.0, -5.0), 0.55, '#6a6f7a');
      poly([S(3.2, 1.6), S(20.2, 1.6), S(21.4, 0.2), S(20.4, -2.2), S(4.2, -2.2), S(2.8, -0.6)], c);   // Trittbrett
      poly([S(3.4, -1.2), S(21.0, -1.2), S(20.4, -2.2), S(4.2, -2.2)], cd);
      seg(S(4.2, -2.4), S(19.6, -2.4), 0.5, LED);               // LED unten
      lettering(S, th, 6.6, -0.4, model.label, 1.6, cl, 0);
      for (const [a, b] of [[[19.6, 0.6], [23.2, 2.4]], [[23.2, 2.4], [25.9, 5.8]], [[25.9, 5.8], [26.4, 9.8]], [[26.4, 9.8], [25.2, 13.2]]])
        seg(S(...a), S(...b), 3.2, c);                          // gebogener Bügel
      seg(S(24.0, 3.0), S(26.0, 6.6), 0.5, hi);
      seg(S(wb, 0), S(25.8, 5.0), 2.0, K);                      // Gabel
      shock(S(26.2, 5.6), S(27.4, 1.4), 1.6, '#c9ced6');
      circ(S(wb, 0), 0.9, ST);
      fender(S, th, wb, r, 55, 130, D);
      cable(S, [22.2, 22.8], [28.2, 17.0], [25.6, 13.0]);
      seg(S(25.2, 13.2), S(21.4, 22.4), 2.5, K);                // Lenkstange
      seg(S(25.9, 13.4), S(22.1, 22.0), 0.7, LED);              // bunte LED-Leiste
      circ(S(26.6, 11.0), 1.3, K); circ(S(26.9, 11.0), 0.85, '#fff3b8');
      seg(S(19.3, 23.5), S(23.4, 23.8), 2.2, D);
      seg(S(20.0, 24.4), S(22.6, 24.6), 0.6, CY);
      seg(S(20.9, 22.3), S(23.4, 21.4), 0.45, ST);
      circ(S(20.3, 22.8), 1.3, D);
    } else if (model.id === 'dt3') {
      // --- Dualtron Thunder 3: hoher schwarzer Akku-Kasten, eisblaue LED, Gummi-Federung ---
      const K = '#1c1d24', K2 = '#30323c';
      wheel(S(0, 0), r, rotR, 2, c, true, th, spinR, RED);
      wheel(S(wb, 0), r, rotF, 2, c, dual, th, spinF, RED);
      fender(S, th, 0, r, 34, 130, D);
      seg(S(0, 0), S(6.4, 0.8), 3.4, K2);
      circ(S(5.0, 1.6), 1.4, '#3a3b44'); circ(S(5.0, 1.6), 0.6, c);        // Gummi-Federung
      circ(S(0, 0), 1.0, ST);
      seg(S(wb, 0), S(24.2, 1.6), 3.4, K2);
      circ(S(24.6, 2.4), 1.4, '#3a3b44'); circ(S(24.6, 2.4), 0.6, c);
      circ(S(wb, 0), 1.0, ST);
      seg(S(9.6, -3.4), S(8.2, -6.0), 0.6, '#6a6f7a');
      poly([S(3.4, 2.0), S(22.4, 2.0), S(23.6, 0.4), S(22.6, -3.0), S(4.6, -3.0), S(3.0, -0.8)], K);   // Akku-Kasten
      poly([S(4.4, 1.2), S(22.4, 1.2), S(22.1, -2.2), S(5.0, -2.2), S(4.0, -0.8)], K2);
      seg(S(5.2, -2.6), S(21.8, -2.6), 0.6, c);                 // eisblaue LED-Leiste
      lettering(S, th, 7.4, -0.6, model.label, 2.0, cl, 0);
      poly([S(20.2, 2.0), S(23.4, 0.6), S(25.4, 8.6), S(22.4, 9.8)], K);         // Hals
      seg(S(wb + 1, 4.6), S(wb + 5, 4.2), 0.9, K);              // Schutzblech vorn
      cable(S, [22.4, 23.2], [29.0, 17.0], [25.2, 9.4]);
      seg(S(23.6, 9.6), S(21.2, 22.4), 3.0, K);                 // Lenkstange
      seg(S(24.6, 10.0), S(22.2, 22.0), 0.5, c);                // eisblauer Streifen
      lettering(S, th, 22.9, 12.4, 'DUALTRON', 1.4, cl, 107);
      circ(S(25.6, 12.6), 1.5, K2); circ(S(26.0, 12.6), 1.0, '#fff3b8');
      seg(S(19.4, 23.5), S(23.6, 23.8), 2.4, D);
      seg(S(20.2, 25.0), S(22.8, 25.2), 0.6, CY);
      seg(S(20.9, 22.3), S(23.6, 21.5), 0.5, ST);
      circ(S(20.3, 22.8), 1.4, D);
    } else if (model.id === 'gt2') {
      // --- Segway GT2: langes flaches Trittbrett, große Titan-Gussform vorn, Schwinge vorn ---
      const O = '#ff8a2a', K = '#25262e', SV = '#d6dae0';
      wheel(S(0, 0), r, rotR, 0, c, true, th, spinR, '#9aa0aa');
      wheel(S(wb, 0), r, rotF, 0, c, dual, th, spinF, '#9aa0aa');
      fender(S, th, 0, r, 28, 140, D);
      seg(S(-5.2, 3.6), S(-6.0, 2.6), 1.3, D2);
      seg(S(0, 0), S(6.2, 0.4), 2.6, K);                        // Schwinge hinten
      circ(S(0, 0), 0.85, ST);
      shock(S(1.4, 2.6), S(5.6, 0.5), 1.6, SV);
      seg(S(12.0, -2.4), S(10.6, -5.2), 0.55, '#6a6f7a');       // Ständer
      poly([S(3.0, 1.6), S(20.8, 1.6), S(21.8, -0.4), S(20.4, -2.6), S(4.4, -2.6), S(2.6, -0.8)], K);    // Trittbrett
      poly([S(3.6, 1.6), S(20.6, 1.6), S(20.9, 0.5), S(3.4, 0.5)], c);                                   // Seitenblende
      seg(S(4.4, -0.7), S(19.4, -0.7), 0.42, O);                // orange Linie
      seg(S(4.2, 1.65), S(19.6, 1.65), 0.7, D2);
      lettering(S, th, 6.0, -1.65, model.label, 1.5, cl, 0);
      poly([S(16.4, 1.6), S(21.2, 1.6), S(26.0, 11.2), S(23.0, 12.6), S(20.4, 7.2)], c);    // große Gussform vorn
      poly([S(18.2, 1.6), S(20.4, 1.6), S(24.2, 9.4), S(22.6, 10.0)], cd);
      seg(S(21.6, 3.2), S(24.8, 9.8), 0.45, cl);
      seg(S(19.3, 0.9), S(20.4, 3.0), 0.8, O);                  // Blinker
      seg(S(25.4, 9.6), S(wb, 0), 2.6, c);                      // Schwinge vorn
      seg(S(25.9, 9.1), S(wb + 0.4, 0.6), 0.45, cl);
      shock(S(26.6, 10.4), S(28.4, 3.4), 1.7, SV);              // Federbein vorn
      circ(S(wb, 0), 0.9, ST);
      cable(S, [22.4, 22.8], [27.2, 16.6], [25.0, 11.8]);
      circ(S(24.4, 12.4), 1.6, K);                              // Klapp-Gelenk
      circ(S(24.4, 12.4), 0.55, O);
      seg(S(24.2, 13.2), S(21.0, 22.2), 2.1, K);                // Lenkstange
      seg(S(24.7, 13.5), S(21.6, 21.8), 0.4, hi);
      seg(S(22.3, 19.8), S(22.6, 21.2), 1.5, '#fff3b8');        // Licht
      seg(S(19.2, 23.5), S(23.4, 23.8), 2.2, D);                // Lenker mit Display
      seg(S(19.9, 24.4), S(22.7, 24.6), 0.6, CY);
      seg(S(20.9, 22.3), S(23.4, 21.4), 0.45, ST);
      circ(S(20.3, 22.8), 1.3, D);
    } else if (model.id === 'ww') {
      // --- Kaabo Wolf Warrior 11: Motorrad-Gabel bis zum Lenker, Doppel-Scheinwerfer, Gepäckträger ---
      const R = '#d8262c', K = '#1c1d24', SV = '#d0d4da', BL = '#3f8cff';
      wheel(S(0, 0), r, rotR, 1, c, true, th, spinR, R);
      wheel(S(wb, 0), r, rotF, 1, c, dual, th, spinF, R);
      seg(S(0, 0), S(6.6, 0.8), 3.0, K);                        // Schwinge hinten
      circ(S(0, 0), 0.95, ST);
      shock(S(1.0, 3.6), S(5.8, 1.4), 1.8, R);
      seg(S(2.4, 2.1), S(-0.4, 6.4), 0.9, K);                   // Gepäckträger / Griff hinten
      seg(S(-0.4, 6.4), S(-5.6, 6.0), 0.9, K);
      seg(S(-5.6, 6.0), S(-6.4, 4.4), 0.9, K);
      fender(S, th, 0, r, 40, 138, D);
      seg(S(12.4, -2.6), S(11.0, -5.6), 0.6, '#6a6f7a');        // Ständer
      poly([S(3.2, 2.1), S(20.4, 2.1), S(21.6, 0.4), S(20.8, -2.6), S(4.4, -2.6), S(2.6, -0.6)], c);     // Trittbrett
      poly([S(3.6, -1.2), S(21.2, -1.2), S(20.8, -2.6), S(4.4, -2.6)], cd);
      seg(S(4.4, 2.15), S(19.8, 2.15), 0.8, D2);                // Gummi-Matte
      seg(S(5.0, -2.95), S(19.8, -2.95), 0.5, BL);              // blaue LED unten
      lettering(S, th, 9.0, -0.5, model.label.toLowerCase(), 2.2, R, 0);
      poly([S(19.4, 2.1), S(22.0, 2.1), S(25.0, 8.2), S(22.8, 9.2)], K);       // Hals
      shock(S(21.2, 2.8), S(23.6, 8.0), 2.0, R);                // rote Feder im Hals
      seg(S(wb - 1.4, 0.4), S(22.8, 12.0), 1.5, K);             // Gabel: hinteres Rohr ...
      seg(S(wb, 0), S(24.4, 12.0), 2.1, K);                     // ... vorderes Rohr (schwarz) ...
      seg(S(wb - 0.2, 1.0), S(26.9, 5.6), 1.2, SV);             // ... mit silbernem Standrohr unten
      seg(S(24.4, 12.0), S(22.2, 22.6), 2.2, K);                // die Rohre gehen bis zum Lenker
      seg(S(22.8, 12.0), S(20.6, 22.6), 1.8, K);
      seg(S(24.9, 12.6), S(22.8, 22.2), 0.4, hi);
      seg(S(25.2, 12.4), S(22.0, 12.4), 1.0, D);                // Gabelbrücken
      seg(S(23.2, 21.4), S(20.2, 21.4), 1.0, D);
      circ(S(wb, 0), 0.95, ST);
      fender(S, th, wb, r, 60, 120, D);
      cable(S, [21.8, 23.0], [28.6, 17.4], [24.6, 8.2]);
      circ(S(26.0, 13.6), 1.7, K);                              // zwei runde Scheinwerfer
      circ(S(26.4, 13.6), 1.1, '#fff3b8');
      circ(S(26.6, 11.6), 1.7, K);
      circ(S(27.0, 11.6), 1.1, '#fff3b8');
      seg(S(18.8, 23.4), S(24.0, 23.9), 2.3, D);                // breiter Lenker mit roten Griffen
      seg(S(20.0, 24.9), S(22.4, 25.1), 0.6, CY);
      seg(S(20.9, 22.3), S(23.4, 21.4), 0.45, ST);
      circ(S(20.3, 22.8), 1.35, R);
    } else if (model.id === 'nami') {
      // --- NAMI Burn-E 2 Max: Gitterrohr-Rahmen, sehr hoch, lange Gabel, Federbein unter dem Trittbrett ---
      const K = '#1b1c22', SV = '#cfd4da', OR = '#ff6a1a';
      wheel(S(0, 0), r, rotR, 0, c, true, th, spinR, OR);
      wheel(S(wb, 0), r, rotF, 0, c, dual, th, spinF, OR);
      fender(S, th, 0, r, 42, 132, D);
      seg(S(-4.4, 5.4), S(-5.2, 4.4), 1.2, D2);
      seg(S(0, 0), S(7.0, 0.2), 3.0, K);                        // Schwinge hinten
      circ(S(0, 0), 0.95, ST);
      shock(S(3.2, -2.4), S(7.6, 0.9), 2.0, SV);                // Federbein liegt unter dem Trittbrett
      seg(S(12.6, -3.0), S(11.2, -6.0), 0.6, '#6a6f7a');        // Ständer
      poly([S(4.0, 2.0), S(20.0, 2.0), S(19.4, -2.0), S(4.8, -2.0)], '#22232a');     // Akku im Rahmen
      seg(S(2.6, 2.7), S(21.6, 2.7), 1.5, c);                   // Gitterrohr-Rahmen: oben ...
      seg(S(4.2, -2.8), S(20.0, -2.8), 1.5, c);                 // ... unten ...
      for (let k = 0; k < 5; k++)                               // ... und schräge Streben
        seg(S(4.4 + k * 3.2, -2.8), S(6.0 + k * 3.2, 2.7), 0.9, c);
      seg(S(3.0, 3.2), S(21.0, 3.2), 0.9, D);                   // Griptape oben
      seg(S(2.6, 2.7), S(4.2, -2.8), 1.5, c);
      seg(S(21.0, 2.7), S(25.0, 10.2), 1.7, c);                 // Rahmen läuft zum Lenkkopf hoch
      seg(S(20.0, -2.8), S(25.6, 8.0), 1.7, c);
      seg(S(21.6, 2.4), S(25.2, 9.4), 0.4, cl);
      seg(S(25.2, 9.6), S(26.8, 4.6), 2.6, D2);                 // lange Gabel: oben dunkel ...
      seg(S(26.8, 4.6), S(wb, 0), 1.7, SV);                     // ... unten silbern
      circ(S(wb, 0), 0.95, ST);
      fender(S, th, wb, r, 58, 122, D);
      cable(S, [22.0, 23.0], [28.4, 17.2], [26.0, 9.4]);
      seg(S(24.9, 9.8), S(21.2, 22.2), 2.4, K);                 // Lenkstange
      seg(S(25.6, 10.4), S(22.1, 21.8), 0.42, hi);
      lettering(S, th, 23.2, 13.2, model.label, 1.4, OR, 106.4);
      circ(S(25.3, 12.4), 1.5, K);                              // Scheinwerfer
      circ(S(25.7, 12.4), 1.0, '#fff3b8');
      seg(S(19.2, 23.5), S(23.6, 23.8), 2.4, D);                // Lenker mit Display
      seg(S(20.0, 24.6), S(22.8, 24.8), 0.6, CY);
      seg(S(20.9, 22.3), S(23.4, 21.4), 0.45, ST);
      circ(S(20.3, 22.8), 1.3, D);
    } else {
      // --- Dualtron X Limited: riesiger Akku-Kasten, eine dicke Lenksäule, fette 13-Zoll-Reifen ---
      const K = '#1c1d24', K2 = '#30323c', SV = '#c9ced6';
      wheel(S(0, 0), r, rotR, 2, c, true, th, spinR, RED);
      wheel(S(wb, 0), r, rotF, 2, c, dual, th, spinF, RED);
      fender(S, th, 0, r, 32, 122, D);
      seg(S(0, 0), S(6.6, 0.6), 3.7, K2);                       // Schwingen
      seg(S(0.8, 1.2), S(6.2, 1.7), 0.45, c);
      circ(S(0, 0), 1.05, ST);
      seg(S(wb, 0), S(23.8, 1.0), 3.7, K2);
      seg(S(24.4, 1.9), S(29.2, 1.1), 0.45, c);
      circ(S(wb, 0), 1.05, ST);
      seg(S(8.2, -3.6), S(6.6, -6.3), 0.7, '#6a6f7a');          // Ständer
      poly([S(-2.7, 8.5), S(-1.9, 9.4), S(5.2, 4.5), S(4.8, 2.4), S(2.6, 2.4)], K);     // Fußstütze hinten
      seg(S(-2.6, 8.4), S(-2.9, 7.3), 1.0, '#ff3b30');
      shock(S(-0.5, 6.5), S(4.0, 3.4), 2.1, SV);                // Federbein hinten
      circ(S(-0.7, 6.7), 0.65, RED);
      poly([S(3.6, 2.4), S(22.6, 2.4), S(23.9, 0.6), S(22.7, -3.7), S(4.8, -3.7), S(3.2, -1.0)], K);    // Akku-Kasten
      poly([S(4.6, 1.3), S(22.6, 1.3), S(22.3, -2.7), S(5.2, -2.7), S(4.2, -0.9)], K2);
      seg(S(4.4, 2.4), S(21.8, 2.4), 0.9, '#3a3b44');           // Griptape
      seg(S(5.4, -0.7), S(7.6, -0.7), 1.5, '#ff3b30');          // Rücklicht in der Seite
      seg(S(5.4, -0.7), S(7.6, -0.7), 0.4, '#ffb0a8');
      lettering(S, th, 8.7, -0.75, model.label, 1.9, cl, 0);
      circ(S(21.1, -0.7), 1.2, '#ffd23f');                      // gelber Ring
      circ(S(21.1, -0.7), 0.72, K);
      seg(S(5.6, -3.25), S(22.0, -3.25), 0.5, c);               // LED-Leiste unten
      poly([S(20.6, 2.4), S(24.4, 0.3), S(26.4, 9.0), S(22.6, 10.2)], K);      // Hals-Block
      seg(S(25.6, 8.3), S(34.2, 7.7), 0.95, K);                 // Schutzblech vorn (gerade Platte)
      shock(S(24.5, 7.3), S(28.6, 2.6), 2.1, SV);               // Federbein vorn
      circ(S(24.3, 7.5), 0.65, RED);
      poly([S(22.1, 9.6), S(26.5, 8.7), S(26.8, 12.3), S(22.7, 13.2)], K2);    // Klapp-Block
      circ(S(23.6, 11.6), 0.5, ST); circ(S(25.5, 10.2), 0.5, ST);
      cable(S, [22.6, 23.4], [29.4, 17], [27.0, 9.4]);
      seg(S(24.5, 12.8), S(21.5, 22.2), 3.7, K);                // dicke Lenksäule
      seg(S(25.8, 13.4), S(22.9, 22.0), 0.42, hi);
      lettering(S, th, 23.55, 15.4, model.label, 1.55, cl, 107.4);
      circ(S(26.2, 13.7), 1.75, K2);                            // runder Scheinwerfer
      circ(S(26.6, 13.7), 1.15, '#fff3b8');
      seg(S(19.6, 23.5), S(23.4, 23.7), 2.5, K);                // Lenker-Klemme und Display
      seg(S(20.3, 25.2), S(22.9, 25.4), 1.3, D);
      seg(S(20.7, 25.6), S(22.5, 25.7), 0.45, CY);
      seg(S(20.9, 22.3), S(23.6, 21.5), 0.5, ST);
      circ(S(20.3, 22.8), 1.4, D);
    }
  }

  // Farben vom Fahrer: kommen aus CUSTOM (applyLook), gezeichnet wird immer nur ein Fahrer
  let SKIN = '#f4c7a1', SKIN_D = '#d79f7a', SHIRT = '#e84a3c', SHIRT_D = '#b8372d';
  let LEG_F = '#33509a', LEG_B = '#25356e', SHOE = '#ededf2', STRIPE = '#ffffff';
  let HELMET_T = 0, HELMET_C = 0x19C2A0, VISOR = '#20232c', PATTERN = 0;
  let RIM_C = null, CAL_C = null;           // Felgen und Bremssättel (null = Serie)
  function pick(list, i, t) {
    // Farbe aus einer CUSTOM-Liste: Regenbogen läuft, "wie Scooter" nimmt die Scooter-Farbe
    const c = list[i][1];
    return c === -1 ? rainbow(t * 0.4) : c === -2 ? G.body : c;
  }
  function applyLook(t) {
    const L = store.look, sk = SKINS[L.skin][1], sh = CLOTH[L.shirt][1], pa = CLOTH[L.pants][1];
    SKIN = hex(sk); SKIN_D = shade(sk, -0.13);
    SHIRT = hex(sh); SHIRT_D = shade(sh, -0.22);
    STRIPE = L.shirt === 3 ? '#2b2c34' : '#ffffff';
    LEG_F = hex(pa); LEG_B = shade(pa, -0.28);
    SHOE = hex(CLOTH[L.shoes][1]);
    HELMET_T = L.helmet; PATTERN = L.pattern;
    HELMET_C = pick(HCOLS, L.hcol, t);
    VISOR = hex(VISORS[L.visor][1]);
    const md = store.mods[store.scooter];
    RIM_C = md[0] === 0 ? null : pick(RIMS, md[0], t);
    CAL_C = md[1] === 0 ? null : hex(CALIPERS[md[1]][1]);
  }

  function drawLeg(g, model, front, o) {
    if (g.bike) { const L = beine(g)[front ? 0 : 1], c = front ? LEG_F : LEG_B; seg(L.ankle, L.knee, 3.2, c); seg(L.knee, g.hip, 3.8, c); seg(L.heel, L.toe, 2.4, SHOE); return; }
    const S = g.S, ax = 5.5, c = front ? LEG_F : LEG_B, dy = model.dy;
    let L;
    if (front) L = frontLeg(g, o, dy);
    else {
      const ankle = S(ax, 2.3 + dy);
      L = { ankle, knee: joint(ankle, g.hip, LEG, LEG, g.cp, -g.sp), heel: S(ax - 1.6, 1.7 + dy), toe: S(ax + 2.2, 1.7 + dy) };
    }
    seg(L.ankle, L.knee, 3.2, c);
    seg(L.knee, g.hip, 3.8, c);
    seg(L.heel, L.toe, 2.4, SHOE);
    if (!front || o.swing === null || o.feet >= 1) { const x = front ? 14.5 : ax; seg(S(x - 1.8, 0.8 + dy), S(x + 2.4, 0.8 + dy), 0.6, '#9a9aa6'); }
  }

  function drawTorso(hip, psi, col) {
    const a = rad(psi), ux = -sin(a), uy = -cos(a), fx = cos(a), fy = -sin(a);
    const P = (al, fr) => [hip[0] + ux * al + fx * (fr || 0), hip[1] + uy * al + fy * (fr || 0)];
    seg(P(0.6), P(TORSO - 0.6), 5.6, SHIRT);                    // Shirt
    seg(P(0.6, -2.0), P(TORSO - 0.8, -2.0), 1.5, SHIRT_D);      // Schatten am Rücken
    if (PATTERN === 0) seg(P(3.2, 0.9), P(TORSO - 2.6, 0.9), 0.9, STRIPE);       // Muster: ein Streifen
    else if (PATTERN === 2) {                                                     // zwei Streifen
      seg(P(3.2, 1.5), P(TORSO - 2.6, 1.5), 0.6, STRIPE);
      seg(P(3.2, 0.2), P(TORSO - 2.6, 0.2), 0.6, STRIPE);
    } else if (PATTERN === 3) seg(P(5.6, -2.3), P(5.6, 2.3), 1.7, hex(col));    // Rennstreifen in Helm-Farbe
    seg(P(TORSO + 0.2, 0.3), P(TORSO + 2.4, 0.5), 2.4, SKIN_D);  // Hals
    const head = P(16.1, 0.5), hc = hex(col), hd = shade(col, -0.3);
    circ(head, 3.7, SKIN);
    if (HELMET_T === 0) {                                       // offener Helm: von der Stirn bis in den Nacken
      ctx.fillStyle = hc;
      ctx.beginPath();
      for (let k = -1; k < 12; k++) {
        const w = rad(8 + k * 17) - a;
        const x = head[0] + 4.5 * cos(w), y = head[1] - 4.5 * sin(w) - 0.2;
        if (k < 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
      seg(P(17.6, 2.0), P(19.3, 0.4), 1.0, 'rgba(255,255,255,0.75)');     // Glanzlicht
      seg(P(16.7, 2.6), P(16.3, 5.9), 1.3, '#20202a');          // Schirm
      circ(P(15.0, 3.0), 0.55, '#20202a');                      // Auge
      seg(P(13.4, -2.6), P(13.0, 0.4), 0.6, '#20202a');         // Kinnriemen
    } else {                                                    // Integral- oder Motocross-Helm: ganzer Kopf
      circ(head, 4.7, hc);
      poly([P(14.0, 0.8), P(12.4, 2.4), P(12.0, 4.4), P(13.6, 5.0), P(15.2, 4.4)], hc);   // Kinnteil
      seg(P(12.5, 1.6), P(12.2, 4.0), 0.5, hd);
      if (HELMET_T === 1) {
        seg(P(16.9, 3.3), P(15.0, 3.7), 2.3, VISOR);           // Visier
        seg(P(17.4, 4.0), P(16.9, 4.6), 0.5, 'rgba(255,255,255,0.55)');
      } else {
        poly([P(12.4, 2.6), P(10.9, 6.4), P(12.2, 6.8), P(14.0, 4.8)], hc);           // Kinnbügel nach vorn
        seg(P(16.6, -4.2), P(16.6, 2.6), 0.9, '#20202a');      // Brillenband
        seg(P(16.9, 2.8), P(15.6, 4.9), 2.0, VISOR);           // Brille
        seg(P(17.1, 3.8), P(16.6, 4.6), 0.45, 'rgba(255,255,255,0.6)');
        poly([P(19.4, 0.4), P(19.6, 7.0), P(18.6, 7.2), P(18.2, 2.4)], hd);           // Schirm oben
      }
      seg(P(18.4, -1.6), P(20.2, 0.2), 0.9, 'rgba(255,255,255,0.6)');      // Glanzlicht
    }
    return P(TORSO);
  }

  const soft = k => k * k * (3 - 2 * k);
  function frontLeg(g, o, dy) {
    // vorderes Bein: steht auf dem Trittbrett, im Wheelie schwingt es frei. o.feet = 1 (Knie-Trick) holt es zurück
    const S = g.S, hip = g.hip, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    let ankle = S(14.5, 2.3 + dy), heel = S(12.9, 1.75 + dy), toe = S(16.9, 1.75 + dy);
    if (o.swing !== null) {
      const ph = o.swing, q = ph + 0.3, k = soft(o.feet || 0);
      const kn = [hip[0] - 8.6 * sin(ph), hip[1] + 8.6 * cos(ph)], ft = [kn[0] - 8.4 * sin(q), min(kn[1] + 8.4 * cos(q), max(g.boden, g.hip0[1] + 8.6 * cos(G.ph) + 8.4 * cos(G.ph + 0.3)))];      // der Fuß geht nicht in die Straße
      ankle = mix(ft, ankle, k);
      heel = mix([ft[0] - cos(q), ft[1] - sin(q)], heel, k);
      toe = mix([ft[0] + 2.8 * cos(q), ft[1] + 2.8 * sin(q)], toe, k);
    }
    return { ankle, heel, toe, knee: joint(ankle, hip, LEG, LEG, g.cp, -g.sp) };
  }

  function schlaff(S0, el, hand) {
    // EINHÄNDER: der linke Arm hängt wie eine Ragdoll. Ellbogen und Hand sind zwei Massen an der Schulter: Schwerkraft, Fahrtwind, Gas und Bremse
    // und jede Bewegung vom Fahrer werfen ihn herum (nur fürs Auge). y zeigt nach unten, 1 m = PX_PER_M
    let R = G.arm; const s0 = R && R.s;
    if (!R || G.t < R.t || G.t - R.t > 0.2 || Math.hypot(S0[0] - s0[0], S0[1] - s0[1]) > 8) R = G.arm = { t: G.t, s: S0.slice(), p: [el.slice(), hand.slice()], v: [[0, 0, 0], [0, 0, 0]] };
    const dt = G.t - R.t; if (dt <= 0) return R;
    const n = Math.ceil(dt * 240), h = dt / n, von = R.s, M = PX_PER_M, w = min(4.5, 0.003 * G.v * G.v + 0.05 * G.v);      // ruhig: viel Dämpfung, wenig Wind
    for (let q = 1; q <= n; q++) {
      const t = R.t + h * q, s = S0.map((v, i) => von[i] + (v - von[i]) * q / n), alt = R.p.map(p => p.slice());
      const bo = w * (1 + 0.10 * sin(t * 3.1)), sei = 0.35 * sin(t * 2.3);
      R.p.forEach((p, i) => { const v = R.v[i], a = [-(bo + clamp(G.accS, -12, 12) * 0.35) * M, 9.81 * M, (sei - 0.8) * M], d = Math.exp(-6 * h); for (let c = 0; c < 3; c++) { v[c] = (v[c] + a[c] * h) * d; p[c] += v[c] * h; } });
      for (let k = 0; k < 6; k++) {
        const [E, H] = R.p, zieh = (a, b, l, wa) => { const D = [0, 1, 2].map(c => b[c] - a[c]), L = Math.hypot(...D) || 0.001, f = (L - l) / L; for (let c = 0; c < 3; c++) { a[c] += D[c] * f * wa; b[c] -= D[c] * f * (1 - wa); } };
        zieh(s.slice(), E, ARM, 0); zieh(E, H, ARM, 0.5);
        const L = Math.hypot(H[0] - s[0], H[1] - s[1], H[2] - s[2]); if (L < 6.5) zieh(s.slice(), H, 6.5, 0);         // der Ellbogen klappt nicht ganz zu
        E[2] = min(E[2], -4.6); H[2] = min(H[2], -5.0);                                                             // nicht durch den Körper
        H[1] = min(H[1], model().r - 1);                                                                            // nicht durch die Straße
      }
      zieheTempo(R, alt, h);
    }
    R.s = S0.slice(); R.t = G.t; return R;
  }
  function bodenHand(s, by) {
    // HAND SCRAPE (E-Bike, Einhänder ganz weit hinten): der gestreckte Arm geht von der Schulter s bis auf die Straße (y = by) und schleift hinterher
    const L = ARM * 1.96, y = by - s[1], v = min((y - 0.15) / 1.20, L), b = Math.sqrt(max(0, L * L - v * v)), ha = [s[0] - b * 0.92, s[1] + v, s[2] - b * 0.39 - 0.4];
    G.hsX = ha[0] - 2.8 * b / L; G.hsZ = ha[2]; G.hsOk = v < L;
    return { el: s.map((c, i) => (c + ha[i]) / 2), ha };
  }
  const zieheTempo = (R, alt, h) => R.p.forEach((p, i) => { for (let c = 0; c < 3; c++) R.v[i][c] = clamp((p[c] - alt[i][c]) / h, -400, 400); });
  function armPose(o, sh, g, psi, side, flat) {
    // Ein Arm, für 2D und 3D gleich. side: 1 = rechts (vorn im Bild), -1 = links. Punkte [x, y, z], z = zur Seite.
    // flat: 2D sieht die Seite nicht, darum gehen die Hände beim Klatschen dort nach oben und unten auseinander.
    const a = rad(psi), up = [-g.sp, -g.cp], fw = [g.cp, -g.sp], S0 = [sh[0], sh[1], side * 3.9];
    const grip = g.grip, hand = [grip[0], grip[1], side * g.gz];
    let pole = [sin(a) - 0.7 * cos(a), cos(a) + 0.7 * sin(a), 0];
    {                                                           // E-Bike: Ellbogen etwas nach außen; beim Gasgeben dreht die rechte Hand am Griff, der Ellbogen sinkt
      const L = G.L, q = side > 0 ? L.gas : 0; pole[1] += 0.55 * q; pole[2] += side * ((g.bike ? 0.40 : 0) + 0.25 * L.k);
      if (flat) { hand[0] -= 0.5 * q; hand[1] += 1.0 * q; }
    }
    const add = (T, P, k) => { for (let i = 0; i < 3; i++) { hand[i] += (T[i] - hand[i]) * k; pole[i] += (P[i] - pole[i]) * k; } };
    if (o.arms === 2 && !o.clap && !o.one) {                    // Sturz: Arme fliegen hoch
      const f = side * 5.5;
      add([sh[0] + fw[0] * f + up[0] * 10.5, sh[1] + fw[1] * f + up[1] * 10.5, side * 5], [fw[0] * side, fw[1] * side, side * 0.5], 1);
    }
    if (o.clap) {                                               // No-Hander: Klatschen über dem Lenker
      const open = Math.abs(cos(PI * G.clapT)), off = side * open * (flat ? 3.4 : 0.8);
      let cx = grip[0] + up[0] * 10 + fw[0] * 2 - sh[0], cy = grip[1] + up[1] * 10 + fw[1] * 2 - sh[1];
      const d = Math.hypot(cx, cy) || 1, r = clamp(d, 7, 11); cx *= r / d; cy *= r / d;
      add([sh[0] + cx + up[0] * off, sh[1] + cy + up[1] * off, side * (0.75 + 6.2 * open)], [-up[0] * 0.7, -up[1] * 0.7, side], soft(o.clap));
    }
    // Ellbogen: gleich weit von Schulter und Hand, in Richtung pole
    const D = [0, 1, 2].map(i => hand[i] - S0[i]), L = Math.hypot(...D) || 0.001, u = D.map(v => v / L);
    const pu = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2], n = pole.map((v, i) => v - pu * u[i]), nl = Math.hypot(...n) || 1;
    const b = Math.sqrt(max(0, ARM * ARM - L * L / 4));
    const el = S0.map((v, i) => v + D[i] / 2 + n[i] / nl * b);
    if (o.one && side < 0) { const R = schlaff(S0, el, hand), k = soft(o.one); for (let i = 0; i < 3; i++) { el[i] += (R.p[0][i] - el[i]) * k; hand[i] += (R.p[1][i] - hand[i]) * k; } }
    else if (side < 0) G.arm = null;
    if (flat && side < 0 && G.hs > 0) { const B = bodenHand([S0[0], S0[1] + 2.5 * G.hs, S0[2]], model().r), k = G.hs * soft(o.one || 0); for (let i = 0; i < 3; i++) { el[i] += (B.el[i] - el[i]) * k; hand[i] += (B.ha[i] - hand[i]) * k; } }
    return { sh: S0, el, hand };
  }

  function drawArm(p, back) {
    seg(p.sh, p.el, 2.6, back ? SHIRT_D : SHIRT);
    seg(p.el, p.hand, 2.2, back ? SKIN_D : SKIN);
    circ(p.hand, 1.5, back ? SKIN_D : SKIN);
  }

  function drawRider(x, y, o) {
    // o: model, col, th, pose, arms, swing (Winkel oder null), lean, rotF, rotR, spinF, spinR,
    //    dual, tilt (Oberkörper neigt sich beim Gasgeben und Bremsen, Grad), brake, light
    const model = o.model, g = body(o.th, o.pose, o.lean, model);
    ctx.save();
    ctx.translate(x, y);
    const lamp = g.S(model.lamp[0], model.lamp[1]), tail = g.S(model.tail[0], model.tail[1]);
    const licht = o.light && !model.ohneLicht;                   // der Stark VARG hat wie in echt kein Licht
    if (licht) {                                                // Lichtkegel vom Scheinwerfer
      ctx.save();
      ctx.translate(lamp[0], lamp[1]);
      ctx.rotate(0.16 - o.th);
      const gr = ctx.createLinearGradient(0, 0, 62, 0);
      gr.addColorStop(0, 'rgba(255,244,190,0.20)'); gr.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(62, -9); ctx.lineTo(62, 13); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (g.bike) drawLeg(g, model, false, o);                    // linkes Bein: hinter dem Bike
    drawScooter(model, g.S, o.th, o.col, o.rotF, o.rotR, o.dual, o.spinF, o.spinR);
    if (o.led !== null && o.led !== undefined) {                 // LED unter dem Trittbrett
      const la = g.S(model.bike ? 9 : 4.5, model.bot), lb = g.S(model.bike ? 17 : 19.5, model.bot);
      ctx.globalCompositeOperation = 'lighter';
      glow(tintSprite(o.led), (la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2, 10, 2.4, 0.7);
      ctx.globalCompositeOperation = 'source-over';
      seg(la, lb, 0.6, hex(o.led));
    }
    if (licht) {
      glow(SPR.warm, lamp[0], lamp[1], 4.2, 0, 0.75);
      glow(SPR.red, tail[0], tail[1], o.brake ? 6.5 : 2.6, 0, o.brake ? 0.95 : 0.5);    // Bremslicht
      if (o.brake) circ(tail, 0.9, '#ffd0c8');
    }
    if (!g.bike) drawLeg(g, model, false, o);
    drawLeg(g, model, true, o);
    const psi = psiOf(g, o);
    const sh = drawTorso(g.hip, psi, HELMET_C);
    circ(g.hip, 2.2, LEG_F);
    if (o.arms || o.one || o.clap) drawArm(armPose(o, sh, g, psi, -1, true), true);
    drawArm(armPose(o, sh, g, psi, 1, true), false);
    ctx.restore();
  }

  // ------------------------------------------------------------------
  // Hintergrund: mehrere Ebenen, die verschieden schnell vorbeiziehen
  // ------------------------------------------------------------------
  const WALLS = ['#f0e7d3', '#f3c9a2', '#c3e0cc', '#cbd8ea', '#e8c7d0', '#f6e3a8'];
  function cells(off, cw, fn) {
    const n0 = floor(off / cw) - 1, n1 = floor((off + W) / cw) + 1;
    for (let n = n0; n <= n1; n++) fn(n, n * cw - off);
  }

  function drawWorld(dist, t) {
    const base = GY - 16;
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, base + 1);
    const sx = W * 0.8, sy = max(13, base * 0.26);            // Sonne mit Schein
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 30);
    sg.addColorStop(0, 'rgba(255,240,170,0.9)');
    sg.addColorStop(0.3, 'rgba(255,236,150,0.35)');
    sg.addColorStop(1, 'rgba(255,236,150,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 30, sy - 30, 60, 60);
    circ([sx, sy], 8, '#ffe27a');

    ctx.fillStyle = 'rgba(255,255,255,0.92)';                   // Wolken
    cells(dist * 0.02 + t * 1.5, 70, (n, x) => {
      const cx = x + hash(n, 1) * 40, cy = 5 + hash(n, 2) * base * 0.42, s = 0.6 + hash(n, 3) * 0.7;
      ctx.beginPath();
      for (const [dx, dy, r] of [[0, 4, 5], [6, 1, 6], [13, 3, 5], [19, 5, 4], [7, 6, 5]]) {
        ctx.moveTo(cx + dx * s + r * s, cy + dy * s);
        ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, 2 * PI);
      }
      ctx.fill();
    });

    cells(dist * 0.06, 15, (n, x) => {                          // Hochhäuser ganz hinten
      const w = 9 + hash(n, 4) * 7, h = 20 + hash(n, 5) * 34;
      ctx.fillStyle = '#a9c4e4';
      ctx.fillRect(x, base - h, w, h + 1);
      ctx.fillStyle = '#c4d9f0';
      for (let wy = base - h + 3; wy < base - 6; wy += 5)
        for (let wx = x + 2; wx < x + w - 2.5; wx += 4)
          if (hash(n * 31 + (wx - x | 0), wy - base | 0) < 0.6) ctx.fillRect(wx, wy, 2, 2);
    });
    cells(dist * 0.16, 24, (n, x) => {                          // Hochhäuser in der Mitte
      const w = 14 + hash(n, 6) * 9, h = 14 + hash(n, 7) * 26;
      ctx.fillStyle = '#8fabd2';
      ctx.fillRect(x, base - h, w, h + 1);
      if (hash(n, 8) < 0.4) ctx.fillRect(x + w / 2 - 0.5, base - h - 6, 1, 6);    // Antenne
      ctx.fillStyle = '#b6cdea';
      for (let wy = base - h + 3; wy < base - 5; wy += 6)
        for (let wx = x + 2; wx < x + w - 3.5; wx += 5)
          if (hash(n * 17 + (wx - x | 0), wy - base | 0) < 0.65) ctx.fillRect(wx, wy, 3, 3);
    });
    ctx.fillStyle = 'rgba(191,227,248,0.35)';                   // Dunst
    ctx.fillRect(0, base - 40, W, 41);

    cells(dist * 0.45, 54, (n, x) => {                          // Häuser an der Straße
      const w = 30 + floor(hash(n, 9) * 3) * 6, h = 22 + hash(n, 10) * 17, hx = x + 2, top = base - h;
      const flat = hash(n, 11) < 0.45, shop = hash(n, 13) < 0.3;
      ctx.fillStyle = WALLS[floor(hash(n, 12) * WALLS.length)];
      ctx.fillRect(hx, top, w, h + 1);
      ctx.fillStyle = 'rgba(0,0,0,0.07)';
      ctx.fillRect(hx + w - 3, top, 3, h + 1);
      if (flat) {
        ctx.fillStyle = '#5c6781';
        ctx.fillRect(hx - 1, top - 2, w + 2, 2.5);
      } else {
        poly([[hx - 2, top + 0.5], [hx + w / 2, top - w * 0.3], [hx + w + 2, top + 0.5]], '#b04e3e');
        poly([[hx + w / 2, top - w * 0.3], [hx + w + 2, top + 0.5], [hx + w - 2, top + 0.5]], '#8f3d30');
      }
      const low = shop ? base - 14 : base - 4;
      for (let wy = top + 4; wy + 7 < low; wy += 10)
        for (let wx = hx + 4; wx + 6 < hx + w - 2; wx += 9) {
          ctx.fillStyle = '#ffffff'; ctx.fillRect(wx - 0.7, wy - 0.7, 6.4, 7.4);
          ctx.fillStyle = '#6c8db8'; ctx.fillRect(wx, wy, 5, 6);
          ctx.fillStyle = '#9fc0e4'; ctx.fillRect(wx, wy, 5, 2.2);
        }
      if (shop) {                                               // Laden mit Markise
        ctx.fillStyle = '#4a5d7a'; ctx.fillRect(hx + 3, base - 10, w - 6, 10);
        ctx.fillStyle = '#9fc0e4'; ctx.fillRect(hx + 4, base - 9, w - 15, 7);
        ctx.fillStyle = '#7a4e36'; ctx.fillRect(hx + w - 9.5, base - 9, 5, 9.5);
        for (let k = 0; k * 3 < w - 2; k++) {
          ctx.fillStyle = k & 1 ? '#ffffff' : '#e84a3c';
          ctx.fillRect(hx + 1 + k * 3, base - 13.5, min(3, w - 2 - k * 3), 3.5);
        }
      } else {
        ctx.fillStyle = '#7a4e36'; ctx.fillRect(hx + 5 + hash(n, 14) * (w - 16), base - 9, 6, 9.5);
      }
      const tx = hx + w + (54 - w) / 2;                         // Baum in der Lücke
      ctx.fillStyle = '#6b4a2b'; ctx.fillRect(tx - 1, base - 13, 2.4, 13.5);
      circ([tx, base - 19], 8, '#3d8f4b');
      circ([tx - 2, base - 22], 5, '#55b462');
      circ([tx + 4, base - 17], 3, '#55b462');
    });

    ctx.fillStyle = '#b9b9c3'; ctx.fillRect(0, base, W, 7.5);    // Gehweg
    ctx.fillStyle = '#9d9da8';
    cells(dist, 20, (n, x) => ctx.fillRect(x, base + 0.5, 0.7, 6.5));
    cells(dist, 20, (n, x) => {
      ctx.fillStyle = 'rgba(0,0,0,' + (hash(n, 21) * 0.07) + ')';
      ctx.fillRect(x + 0.7, base + 0.7, 19.3, 6.3);
    });
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, base + 0.7, W, 1.3);      // Schatten der Häuser
    ctx.fillStyle = '#d0d0d8'; ctx.fillRect(0, base, W, 0.7);
    ctx.fillStyle = '#7a7a86'; ctx.fillRect(0, base + 7, W, 2.6);    // Bordstein
    ctx.setTransform(1, 0, 0, 1, 0, 0);                         // Asphalt: Pixel für Pixel kopieren
    const rw = roadCanvas.width, ry = Math.floor((base + 9.5) * SC);
    for (let x = -Math.round((((dist % ROAD_W) + ROAD_W) % ROAD_W) * SC); x < canvas.width; x += rw)
      ctx.drawImage(roadCanvas, x, ry);
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    ctx.fillStyle = '#8e8e99'; ctx.fillRect(0, base + 9.5, W, 0.8);
    ctx.fillStyle = '#ededed';                                  // Mittelstreifen
    cells(dist * 1.25, 64, (n, x) => ctx.fillRect(x, GY + 12, 32, 2.2));
    ctx.fillStyle = 'rgba(237,237,237,0.55)';
    ctx.fillRect(0, H - 3.4, W, 1.6);
    cells(dist, 330, (n, x) => {                                // Kanaldeckel
      ctx.fillStyle = '#26262e'; ctx.beginPath();
      ctx.ellipse(x + 40 + hash(n, 15) * 200, GY + 5, 5, 1.4, 0, 0, 2 * PI); ctx.fill();
    });

    cells(dist, 80, (n, x) => {                                 // Laternen und Bäume am Gehweg
      const by = base + 6;
      glow(SPR.dark, x + (((n % 3) + 3) % 3 === 1 ? 11 : 7), by + 0.2, ((n % 3) + 3) % 3 === 1 ? 10 : 5, 1.5, 0.45);
      if (((n % 3) + 3) % 3 === 1) {
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x + 6.5, by - 16, 3, 16);
        ctx.fillStyle = '#4d351f'; ctx.fillRect(x + 8.5, by - 16, 1, 16);
        circ([x + 9, by - 17.5], 6.5, '#2f7a3d');
        circ([x + 8, by - 21], 8.5, '#3d8f4b');
        circ([x + 6, by - 24], 5.4, '#55b462');
        circ([x + 12, by - 19], 3.4, '#55b462');
        circ([x + 4.5, by - 25.5], 2.4, '#6cc777');
      } else {
        ctx.fillStyle = '#2e323a'; ctx.fillRect(x + 3, by - 4, 4, 4);
        ctx.fillStyle = '#4a4f5a'; ctx.fillRect(x + 4.2, by - 33, 1.7, 30);
        ctx.fillStyle = '#2e323a'; ctx.fillRect(x + 1, by - 40, 8, 7);
        ctx.fillStyle = '#fff3b8'; ctx.fillRect(x + 2, by - 39, 6, 4.4);
        ctx.fillStyle = '#2e323a'; ctx.fillRect(x + 2, by - 41.5, 6, 2);
      }
    });
  }

  // ------------------------------------------------------------------
  // Rauch, Staub und Boost-Flammen
  // ------------------------------------------------------------------
  // kind: 0 Rauch, 1 Staub, 2 Bremsrauch, 3 Flamme, 4 Funke
  const puffs = [];
  function emitPuff(x, y, vx, vy, life, kind, z) {
    if (puffs.length < 220)
      puffs.push({ x, y, vx, vy, age: 0, life, kind, s: 0.8 + random() * 0.5, z: z || 0, spr: kind === 0 ? smokeSprite() : null });
  }
  function sparks(x, y, n, speed, z) {
    for (let i = 0; i < n; i++)
      emitPuff(x, y, -speed * (0.3 + random()), -20 - random() * 70, 0.18 + random() * 0.3, 4, z);
  }
  function schleifFunken(x, dt, v) {
    // Fender Scrape: ein Büschel heiße Funken direkt am Kotflügel, sie fliegen ein Stück mit und bleiben dann zurück
    G.scrE += dt * 190;                           // 190 Funken pro Sekunde
    for (; G.scrE >= 1; G.scrE--) {
      if (puffs.length > 80) continue;
      const w = random(); emitPuff(x + random() * 2, GY - 0.6, v * PX_PER_M * (0.25 + 0.75 * w), -8 - random() * 62 * (0.4 + w), 0.12 + random() * 0.30, 4, (random() - 0.5) * 0.12);
      puffs[puffs.length - 1].heiss = 0.5 + random();
    }
  }
  function updatePuffs(dt, scroll) {
    const k = Math.pow(0.96, dt * 30);
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.life) { puffs.splice(i, 1); continue; }
      p.x += p.vx * dt - scroll;
      p.y += p.vy * dt;
      if (p.kind === 4) {                       // Funken fallen und springen einmal auf
        p.vy += 330 * dt;
        if (p.y > GY && p.vy > 0) { p.y = GY; p.vy *= -0.35; p.vx *= 0.6; }
      } else {
        p.vx *= k;
        if (p.kind < 3) { p.vy = p.vy * k - 5 * dt; }           // Rauch steigt langsam weiter auf
      }
    }
  }
  function drawPuffs() {
    for (const p of puffs) {
      const f = p.age / p.life, kind = p.kind;
      if (kind === 3) {                                         // Flamme: wird kleiner
        const r = 5.4 - 3.4 * f;
        ctx.globalCompositeOperation = 'lighter';
        glow(SPR.fire, p.x, p.y, r * 2.4, 0, 0.5 * (1 - f));
        ctx.globalCompositeOperation = 'source-over';
        circ([p.x, p.y], r, '#e8473c');
        circ([p.x, p.y], r * 0.75, '#ffb52e');
        circ([p.x, p.y], r * 0.4, '#fff3a0');
      } else if (kind === 4) {                                  // Funke: kurzer heller Strich
        ctx.strokeStyle = f < 0.4 ? '#fff6c8' : f < 0.75 ? '#ffc04a' : '#ff7a2a';
        ctx.lineWidth = 0.55; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.018, p.y - p.vy * 0.018); ctx.stroke();
      } else {                                                  // Rauch und Staub: weich, wird größer und dünner
        const r = (kind === 0 ? 3.4 + 8.5 * f : 2.2 + 5.5 * f) * p.s;
        const a = (kind === 0 ? 0.8 : kind === 1 ? 0.5 : 0.34) * (1 - f) * min(1, p.age * 12);
        glow(kind === 1 ? SPR.dust : p.spr || (f > 0.5 || kind === 2 ? SPR.grey : SPR.smoke), p.x, p.y, r, 0, a);
      }
    }
  }

  // ------------------------------------------------------------------
  // Das Spiel
  // ------------------------------------------------------------------
  const G = {
    state: MENU, t: 0, dist: 0, v: 0, th: 0, om: 0, b: 0, bv: 0, wmode: false, landing: false,
    inWheelie: false, arms: 0, crouch: false, kn: 0, dip: 0, ph: 0, sw: 0, wd: 0, wt: 0, tp: 0,
    burn: false, burnT: 0, boost: false, crashT: 0, shakeT: 0, bannerT: 0, dpx: 0,
    markX: -99, markLen: 0, emit: 0, big: '', sub: '', msg: '', toast: '', toastT: 0, recordT: 0,
    rotF: 0, rotR: 0, crank: 0, sperrT: 0, bikeN: 0, hy: -18, tuning: false, lines: [0, 1, 2, 3].map(() => ({ x: -99, y: 0 })),
    body: 0x19C2A0, fps: 0, frames: 0, fpsT: 0,
    custom: false, ctab: 0, crow: 0, cfx: 0, hack: null,          // CUSTOM-Fenster: offen, Reiter, Zeile, Rauch-Vorschau
    marks: [], skid: 0, accS: 0, scrape: false,       // Bremsspuren, rutschende Reifen, Beschleunigung (geglättet)
    acc: 0, pullT: 0, sag: 1, ttab: 0, wd: null, braking: false, spinR: false, lockR: false, lockF: false, geo: null,   // realistische Physik
    balW: rad(BALANCE_DEG), crashW: CRASH_RAD, balS: rad(S_BALANCE_DEG), crashS: S_CRASH_RAD,
    ps: 0, po: 0, smode: false, slanding: false,      // Stoppie: Winkel (rad), Drehgeschwindigkeit, an, sanft landen
    inStoppie: false, sd: 0, st: 0, crashFwd: false,  // ... Strecke (m), Zeit (s), Sturz nach vorn
    fx: [], pop: null, coinPend: 0, trickAge: 9, riderX: 60, one: 0, clap: 0, clapT: 0, rag: null, look: null,   // Trick-Animation, fliegende Münzen
    knieAn: false, knie: 0, ks: -1, kside: -1, tk: 0,             // E-Bike: Knie auf dem Sitz (0..1), welches Knie (1 rechts, -1 links; kside weich), Nummer vom Trick
    hs: 0, hsX: 0, hsZ: 0, hsOk: false,                           // HAND SCRAPE: 0..1, wo die Hand schleift
    L: lebenNeu(),                                                // E-Bike: Bewegung vom Fahrer, siehe leben()
    scrN: 0, scrT: 0, scrD: 0, scrI: 0, scrE: 0,                        // Fender Scrape: Druck, Zeit, Strecke (m), Kontakt eben noch
  };
  const model = () => SCOOTERS[store.scooter];
  const axleY = () => GY - model().r;

  function resetRide() {
    G.v = 0; G.th = 0; G.om = 0; G.b = 0; G.bv = 0;
    G.wmode = false; G.landing = false; G.inWheelie = false;
    G.arms = 0; G.crouch = false; G.kn = 0; G.dip = 0; G.ph = 0; G.sw = 0;
    G.wd = 0; G.wt = 0; G.tp = 0;
    G.fx = []; G.pop = null; G.coinPend = 0; G.trickAge = 9; G.one = G.clap = G.clapT = 0; G.rag = null; G.look = null;
    G.knieAn = false; G.knie = 0; G.ks = -1; G.kside = -1; G.tk = 0; G.L = lebenNeu(); G.arm = null; G.hs = 0; G.hsOk = false; G.scrN = 0; G.scrT = 0; G.scrD = 0; G.scrI = 0;
    G.burn = false; G.burnT = 0; G.boost = false;
    G.crashT = 0; G.shakeT = 0; G.bannerT = 0; G.dpx = 0;
    G.markX = -99; G.markLen = 0; G.emit = 0;
    G.big = ''; G.sub = ''; G.msg = ''; G.toast = ''; G.toastT = 0;
    puffs.length = 0;
    G.marks.length = 0; G.skid = 0; G.accS = 0; G.scrape = false;
    G.ps = 0; G.po = 0; G.smode = false; G.slanding = false;
    G.acc = 0; G.pullT = 0; G.spinR = false; G.lockR = false; G.lockF = false;
    G.sag = 1;
    G.inStoppie = false; G.sd = 0; G.st = 0; G.crashFwd = false; G.sperrT = 0;
    for (const l of G.lines) l.x = -99;
  }
  function gotoMenu() { G.state = MENU; G.tuning = false; G.custom = false; G.hack = null; resetRide(); }
  function toast(s) { G.toast = s; G.toastT = 1.8; }
  function startGame() {
    saveStore();
    applyTuning();
    G.state = PLAY;
    resetRide();
    toast('LOS!');
    play(SND_START);
  }

  function physics(h, gas, brake) {
    // Ein kleiner Zeitschritt. Gibt true zurück, wenn das Vorderrad aufsetzt.
    const VMAX = car.vmax;
    let v = G.v;
    if (G.boost) {                              // Boost: zieht richtig schnell bis zur Höchstgeschwindigkeit
      // nie schwächer als der normale Motor (sonst bleibt man bei viel Tuning im Boost stecken)
      v += max(car.boost, min(car.accel, car.power / (v + 0.5))) * h;
      if (v >= VMAX || brake || !gas) G.boost = false;
    } else if (gas && !brake) {                 // Motor: unten viel Kraft, oben weniger
      v += min(car.accel, car.power / (v + 0.5)) * h;
    }
    if (brake) v -= car.brake * h * (G.th > 0 ? 0.5 : 1.0);
    v -= (ROLL + AERO * v * v) * h;             // Roll- und Luftwiderstand
    if (v < 0.0) v = 0.0; else if (v > VMAX) v = VMAX;
    G.v = v;

    // Drehung um die Hinterachse: die Schwerkraft zieht das Vorderrad nach unten
    let th = G.th, om = G.om;
    if (th <= 0.0 && om <= 0.0 && !G.wmode) return false;       // beide Räder am Boden
    let a = -GRAVITY * cos(PHI0 + th) - DAMPING * om * (G.crouch ? 1.6 : 1.0), zug = 1;
    if (car.scr) {                              // E-Bike: hinter dem Gleichgewicht fängt sich der Fahrer, der Kotflügel stützt ab und bremst
      const u = th - (PI / 2 - PHI0), N = kotfluegel(th, om, false);
      if (u > 0) { a = GRAVITY * sin(hinten(u)) - DAMPING * om; zug = 1 - 0.35 * clamp((th - 1) / 0.6, 0, 1); }
      if (N > 0) { a -= N; G.v = v = max(0, v - min(2.2, 0.55 * N) * h); }
    }
    if (G.landing) {
      a -= LAND_TORQUE;
    } else if (G.wmode) {
      const f = v / VMAX;
      if (gas) a += LIFT * min(1.0, v * 0.5) * (1.0 - 0.3 * f * f) * zug;
      if (brake) a -= BRAKE_TORQUE * CTRL[G.arms];
      a += WOBBLE[G.arms] * sin(G.t * 3.1);
    }
    om += a * h;
    if (G.landing && om < -LAND_SPEED) om = -LAND_SPEED;
    th += om * h;
    if (th <= 0.0) {
      const landed = G.th > 0.0;
      if (landed) {
        G.bv += BOUNCE * (0.6 - 0.5 * om);      // Aufsetzen: das Vorderrad federt nach
        if (om < -2.4) G.v *= 0.94;             // harte Landung kostet etwas Tempo
      }
      G.th = 0.0; G.om = 0.0;
      return landed;
    }
    G.th = th; G.om = om;
    return false;
  }

  function physicsStoppie(h, gas, brake) {
    // Ein kleiner Zeitschritt im Stoppie. Gibt true zurück, wenn das Hinterrad aufsetzt.
    // Das Hinterrad ist in der Luft: der Motor treibt nicht, Gas macht nichts. Nur die Bremse steuert.
    let v = G.v;
    if (brake) v -= S_BRAKE * h;
    v -= (ROLL + AERO * v * v) * h;
    if (v < 0.0) v = 0.0;
    G.v = v;

    // Drehung um die Vorderachse: die Schwerkraft zieht das Heck nach unten,
    // die Vorderbremse zieht es hoch (nur solange der Scooter noch rollt)
    let ps = G.ps, po = G.po;
    if (ps <= 0.0 && po <= 0.0 && !G.smode) return false;
    let a = -S_GRAVITY * cos(S_PHI0 + ps) - DAMPING * po * (G.crouch ? 1.6 : 1.0);
    if (G.slanding) {
      a -= LAND_TORQUE;
    } else if (G.smode) {
      if (brake) a += S_LIFT * CTRL[G.arms] * min(1.0, v * 0.35);
      else a -= S_DOWN;                         // Bremse los = Heck kommt runter (Gas braucht es nicht)
      a += WOBBLE[G.arms] * sin(G.t * 2.7);
    }
    po += a * h;
    if (G.slanding && po < -LAND_SPEED) po = -LAND_SPEED;
    ps += po * h;
    if (ps <= 0.0) {
      const landed = G.ps > 0.0;
      if (landed && po < -2.4) G.v *= 0.96;     // hartes Aufsetzen kostet etwas Tempo
      G.ps = 0.0; G.po = 0.0;
      return landed;
    }
    G.ps = ps; G.po = po;
    return false;
  }

  // ==================================================================
  // REALISTISCHE PHYSIK
  // Der Scooter mit Fahrer ist ein starrer Körper. Im Wheelie dreht er sich um die
  // Hinterachse, im Stoppie um die Vorderachse. Es wirken: Schwerkraft am Schwerpunkt,
  // Motor- und Bremskraft am Reifen (begrenzt durch den Grip), Luft- und Rollwiderstand.
  // Am Boden verschiebt Beschleunigen das Gewicht nach hinten, Bremsen nach vorn.
  // ==================================================================
  function geom() {
    // Schwerpunkt und Trägheit für die aktuelle Haltung vom Fahrer
    const mdl = model(), L = car.L, rw = car.rw, mS = mdl.kg, mR = RIDER_KG;
    const bk = mdl.bike, xS = (bk ? 0.45 : 0.5) * L, yS = bk ? 0.17 : 0.13, x0 = bk ? mdl.cg[0] : 0.385;     // E-Bike: Akku und Motor in der Mitte
    let lean = 0.04 + 0.16 * min(1, G.v / 38);         // normal: nach vorn, bei Tempo mehr (gegen den Wind)
    if (G.wmode) lean = G.landing ? 0.02 : -0.10;      // Wheelie: Gewicht nach hinten
    else if (G.smode) lean = (G.slanding ? -0.04 : 0.06) + (bk ? 0.30 : 0);    // Stoppie: Gewicht nach vorn
    else if (G.braking) lean = -0.05;                  // Bremsen: nach hinten stemmen
    const tuck = G.gasOn && !G.wmode && !G.smode ? clamp((G.v - 15) / 15, 0, 1) : 0;   // bei Tempo ducken
    const y0 = bk ? mdl.cg[1] + 0.05 * max(G.kn, 2 * G.knie * 0.6) - 0.12 * tuck + (G.smode ? 0.12 : 0) : mdl.dy / PX_PER_M + RIDER_H - 0.12 * max(G.kn, 1.2 * tuck);
    let yR = y0;
    if (G.gasOn && !G.wmode && !G.smode && !G.braking) {
      // Vollgas: der Fahrer sucht die Haltung mit dem meisten Vortrieb (wie weit nach vorn,
      // wie tief in die Knie). Zu weit hinten oder zu hoch kommt das Vorderrad hoch,
      // zu weit vorn oder zu tief hat das Hinterrad zu wenig Gewicht (ohne Dual-Motor).
      let best = -1, bestL = lean, bestY = y0;
      const fade = clamp(1 - G.v / 18, 0, 1);              // tief reingehen nur beim Anfahren
      for (let d = 0; d <= 4; d++) for (let k = 0; k <= 10; k++) {
        const l = 0.04 + 0.034 * k, xr = x0 + l, yR = y0 - (bk ? 0.03 : 0.08) * d * fade;
        const x = (mR * xr + mS * xS) / (mR + mS), y = (mR * yR + mS * yS) / (mR + mS), h = rw + y;
        const aW = G_ACC * x / h;                                     // Grenze: Vorderrad hebt ab
        const aT = car.dual ? car.mu * G_ACC                          // Grenze: Reifen drehen durch
          : car.mu * G_ACC * (L - x) / L / max(0.05, 1 - car.mu * h / L);
        const a = min(aW, aT, car.F / (mR + mS));
        if (a > best + 1e-6) { best = a; bestL = l; bestY = yR; }
      }
      lean = bestL; yR = bestY;
    }
    const xR = x0 + lean;
    const m = mR + mS, x = (mR * xR + mS * xS) / m, y = (mR * yR + mS * yS) / m;
    const ir = mR * (0.28 * 0.28 + xR * xR + yR * yR) + mS * (0.25 * 0.25 + xS * xS + yS * yS);
    const fR = L - xR, fS = L - xS;
    const iF = mR * (0.28 * 0.28 + fR * fR + yR * yR) + mS * (0.25 * 0.25 + fS * fS + yS * yS);
    const balW = Math.atan2(x, y), balS = Math.atan2(L - x, y);    // Gleichgewichtspunkte
    return { m, L, rw, x, y, h: rw + y, ir, iF, balW, balS, tuck,
      hd: bk ? mdl.heck[1] / EB.K : 1,                              // so weit hinter der Achse liegt der Kotflügel beim Fender Scrape auf (m)
      crashW: bk ? mdl.scr + SCRAPE_WEG : min(balW + rad(30), rad(65)), crashS: balS + rad(22),
      cda: CDA_STAND - (CDA_STAND - CDA_TUCK) * (bk ? 0.6 * tuck - 0.25 * G.kn / 2 : max(G.kn / 2, 0.6 * tuck)) };
  }

  function motorForce(v, gas) {
    // Zugkraft vom Motor: unten begrenzt durch den Strom, oben durch die Leistung,
    // ganz oben regelt der Controller ab (außer mit Software-Hack)
    if (!gas && !G.boost) return 0;
    const P = car.P * (G.boost ? 1.6 : 1) * G.sag, Fmax = car.F * (G.boost ? 1.3 : 1) * G.sag;
    let F = min(Fmax, P / max(v, 0.5));
    if (v >= car.vmax - 0.01) F = min(F, 0.5 * RHO * G.geo.cda * v * v + CRR * car.m * G_ACC);   // oben: nur noch Tempo halten
    return F;
  }

  function physicsReal(h, gas, brake) {
    // Ein kleiner Zeitschritt. Gibt true zurück, wenn das Vorderrad aufsetzt.
    const g = G.geo, m = g.m, mg = m * G_ACC;
    const hands = G.arms === 2 ? 0 : G.arms === 1 ? 0.5 : 1;   // ohne Hände: kein Gas, keine Bremse
    gas = gas && G.arms < 2;
    let v = G.v;
    if (G.boost && (v >= car.vmax - 0.3 || brake || !gas)) G.boost = false;
    const Fair = 0.5 * RHO * g.cda * v * v, Froll = v > 0.01 ? CRR * mg : 0;
    const Fm = motorForce(v, gas);
    // Bei hohem Tempo liegt der Fahrer flach über dem Lenker: der Fahrtwind drückt vorne nach unten
    const Fdown = 0.5 * RHO * CLA_F * v * v * g.tuck, FdR = 0.5 * RHO * CLA_R * v * v * g.tuck;
    let th = G.th, om = G.om;
    const air = th > 0 || om > 0;                       // Vorderrad in der Luft
    let Fdr = 0, Fdf = 0, Ffb = 0, Frb = 0;
    G.spinR = false; G.lockR = false; G.lockF = false;
    if (gas && brake && v < 0.5 && !air) {              // Burnout: Vorderbremse hält, Hinterrad dreht durch
      G.v = 0; G.spinR = true;
      return false;
    }
    if (!air) {
      // Gewichtsverteilung mit der Beschleunigung vom letzten Schritt
      let Nf = (mg * g.x - (m * G.acc + Fair) * g.h) / g.L + Fdown;
      Nf = clamp(Nf, 0, mg + Fdown + FdR);
      const Nr = mg + Fdown + FdR - Nf;
      // Antrieb (mit Dual-Motor auf beide Räder verteilt), begrenzt durch den Grip
      let want = Fm;
      if (!G.wmode) want = min(want, 0.97 * (mg * g.x + Fdown * g.L) / g.h + Froll);   // Fahrer drückt vorne runter
      want = min(want, 0.98 * car.mu * (car.dual ? mg + Fdown + FdR : Nr));   // Schlupf-Regelung: Reifen soll nicht durchdrehen
      if (car.dual) {
        const wr = want * Nr / (mg + Fdown + FdR), wf = want - wr;   // Kraft nach dem Gewicht auf den Rädern verteilen
        Fdr = wr; Fdf = wf;
        if (wr > car.mu * Nr) { Fdr = SLIDE * car.mu * Nr; G.spinR = true; }
        if (wf > car.mu * Nf) Fdf = SLIDE * car.mu * Nf;
      } else {
        Fdr = want;
        if (want > car.mu * Nr) { Fdr = SLIDE * car.mu * Nr; G.spinR = true; }
      }
      if (brake && v > 0.01) {
        // Bremsen: 60 % vorn, 40 % hinten. Der Fahrer bremst vorne nur so fest,
        // dass er sich nicht überschlägt. Zu viel Bremse = Rad blockiert und rutscht.
        let Fb = car.Fb * hands;
        const endo = 0.95 * mg * (g.L - g.x) / g.h - Fair;
        Fb = min(Fb, max(0, endo));
        Ffb = 0.6 * Fb; Frb = 0.4 * Fb;
        if (Ffb > car.mu * Nf) { Ffb = SLIDE * car.mu * Nf; G.lockF = true; }
        if (Frb > car.mu * Nr) { Frb = SLIDE * car.mu * Nr; G.lockR = true; }
      }
    } else {
      // im Wheelie: alles Gewicht auf dem Hinterrad, nur die Hinterradbremse wirkt
      Fdr = min(Fm, 0.98 * car.mu * mg);                 // Schlupf-Regelung auch im Wheelie
      if (brake && v > 0.01) {
        Frb = min(0.8 * car.Fb * hands, car.mu * mg);   // ganzes Gewicht hinten: Bremse packt kräftig zu
      }
    }
    const N = car.scr ? kotfluegel(th, om, true) * g.ir / g.hd : 0, Fk = v > 0.01 ? 0.4 * min(N, mg) : 0;      // Fender Scrape: Druck und Reibung vom Kotflügel (N)
    let a = (Fdr + Fdf - Ffb - Frb - Fair - Froll - Fk) / m;
    if (v <= 0.01 && a < 0) a = 0;
    const vOld = v;
    v = max(0, v + a * h);
    if (v > car.vmax && v > vOld) v = max(vOld, car.vmax);    // der Motor schiebt nie über das TUNING-Tempo
    G.v = v; G.acc = a;

    // Drehung um die Hinterachse (Vorderrad hoch)
    const ct = cos(th), st = sin(th);
    let X = g.x * ct - g.y * st; const Y = g.x * st + g.y * ct;      // Schwerpunkt ab Hinterachse
    if (car.scr && th > g.balW) X = -Math.hypot(g.x, g.y) * sin(hinten(th - g.balW));      // E-Bike: hinter dem Gleichgewicht fängt sich der Fahrer
    let tau = (Fdr - Frb - Fk) * (g.rw + Y) - Froll * Y - mg * X - Fdown * g.L * ct - N * g.hd;
    if (!air && tau <= 0 && !G.pullT) { G.th = 0; G.om = 0; return false; }   // bleibt am Boden
    if (G.pullT > 0) { tau += PULL_TORQUE; G.pullT = max(0, G.pullT - h); }   // Fahrer reißt am Lenker
    if (G.landing) tau -= BODY_TORQUE * (car.scr ? 2 : 1);                  // Fahrer lehnt sich nach vorn
    else if (air && brake) tau -= 0.6 * BODY_TORQUE;    // beim Bremsen wirft er das Gewicht mit nach vorn
    tau += g.ir * WOBBLE[G.arms] * sin(G.t * 3.1);
    let al = tau / g.ir - 1.6 * om * (G.crouch ? 1.6 : 1.0);
    om += al * h;
    if (G.landing && om < -LAND_SPEED) om = -LAND_SPEED;
    th += om * h;
    if (th <= 0) {
      const landed = G.th > 0, hit = -om * g.L;         // so schnell schlägt das Vorderrad auf (m/s)
      if (landed) {
        G.bv += BOUNCE * (0.6 - 0.5 * om);
        if (hit > 2.4) G.v *= 0.94;                     // harte Landung kostet Tempo
      }
      G.th = 0; G.om = 0;
      return landed;
    }
    G.th = th; G.om = om;
    return false;
  }

  function physicsStoppieReal(h, gas, brake) {
    // Ein kleiner Zeitschritt im Stoppie. Gibt true zurück, wenn das Hinterrad aufsetzt.
    // Gas macht nichts (Hinterrad in der Luft). Nur die Vorderbremse hält das Heck oben.
    void gas;
    const g = G.geo, m = g.m, mg = m * G_ACC;
    const hands = G.arms === 2 ? 0 : G.arms === 1 ? 0.5 : 1;
    let v = G.v;
    const Fair = 0.5 * RHO * g.cda * v * v, Froll = v > 0.01 ? CRR * mg : 0;
    G.spinR = false; G.lockR = false; G.lockF = false;
    let Ffb = 0;
    if (brake && v > 0.05 && !G.slanding) Ffb = min(0.95 * car.Fb * hands, car.mu * mg);
    let a = -(Ffb + Fair + Froll) / m;
    v = max(0, v + a * h);
    if (v === 0) a = 0;
    G.v = v; G.acc = a;
    let ps = G.ps, po = G.po;
    if (ps <= 0 && po <= 0 && !G.smode) return false;
    const cp = cos(ps), sp = sin(ps), xf = g.L - g.x;
    const X = xf * cp - g.y * sp, Y = xf * sp + g.y * cp;        // Schwerpunkt hinter der Vorderachse
    let tau = Ffb * (g.rw + Y) + Froll * Y - mg * X;
    if (G.pullT > 0) { tau += PULL_TORQUE * 0.6; G.pullT = max(0, G.pullT - h); }   // Gewicht nach vorn werfen
    if (!brake || G.slanding) tau -= BODY_TORQUE;      // Bremse los: Fahrer drückt sich zurück
    tau += g.iF * WOBBLE[G.arms] * sin(G.t * 2.7);
    const al = tau / g.iF - 1.6 * po * (G.crouch ? 1.6 : 1.0);
    po += al * h;
    if (G.slanding && po < -LAND_SPEED) po = -LAND_SPEED;
    ps += po * h;
    if (ps <= 0) {
      const landed = G.ps > 0;
      if (landed && -po * g.L > 2.4) G.v *= 0.96;
      G.ps = 0; G.po = 0;
      return landed;
    }
    G.ps = ps; G.po = po;
    return false;
  }

  function updatePlay(dt) {
    const bk = model().bike, free = !bk && (held & BTN_RIGHT) !== 0;      // No-Hander (nur E-Scooter): beide Hände weg vom Lenker, also kein Gas und keine Bremse
    const gas = (held & BTN_A) !== 0 && !free, brake = (held & BTN_B) !== 0 && !free, ay = axleY();
    const dual = car.dual, real = store.real;
    G.braking = brake; G.gasOn = gas && !brake;
    // Ein Knopf für beides: WHEELIE-Knopf allein = Wheelie, mit gehaltener Bremse = Stoppie
    const upStop = (pressed & BTN_UP) && (G.smode || (brake && !G.wmode && G.th === 0));
    if ((pressed & BTN_STOP) || upStop) {
      if (G.smode) {
        if (G.ps > 0) G.slanding = true;                                     // nochmal: sanft landen
        else G.smode = false;
      } else if (G.wmode || G.th > 0) {
        // im Wheelie geht kein Stoppie
      } else if (G.v * 3.6 < S_MIN_KMH) {
        toast('SCHNELLER FÜR STOPPIE!');
      } else {
        G.smode = true; G.slanding = false; G.boost = false;                 // Heck hochreißen
        if (real) G.pullT = PULL_TIME; else G.po += S_POP;
      }
    }
    const inS = G.smode || G.ps > 0;            // im Stoppie
    if ((pressed & BTN_UP) && free && (held & BTN_B) && !G.wmode && !inS && G.th === 0) {
      toast('HÄNDE AN DEN LENKER!');            // Stoppie braucht die Bremse
    } else if ((pressed & BTN_UP) && !inS && !upStop) {
      if (!G.wmode) {                                                        // Vorderrad hochreißen
        G.wmode = true; G.landing = false; G.L.ruck = 0;
        if (real) G.pullT = PULL_TIME; else G.om += POP;
      }
      else if (G.th > 0) G.landing = true;                                   // nochmal: sanft landen
      else G.wmode = false;
    }
    const arms = free ? 2 : (held & BTN_LEFT ? 1 : 0);
    let tausch = false;
    if (bk && (pressed & BTN_RIGHT)) {          // KNIE AUF SITZ: jedes Antippen wechselt das Knie
      tausch = true; G.ks = -G.ks;
      if (!G.knieAn) { G.knieAn = true; G.kside = G.ks; if (!G.knieTipp) { G.knieTipp = true; toast('NOCHMAL = KNIE WECHSELN, STEHEN = ABSITZEN'); } }
    } else if (bk && (pressed & BTN_DOWN)) G.knieAn = false;
    const crouch = (held & BTN_DOWN) !== 0 && !G.knieAn;
    const tk = G.knieAn ? (arms ? 5 : 2) : arms + (crouch ? 3 : 0);          // Nummer vom Trick (siehe NAMES und NAMES_B)
    if (tk !== G.tk || tausch || arms !== G.arms || crouch !== G.crouch) {
      G.arms = arms; G.crouch = crouch; G.tk = tk;
      if ((G.inWheelie || G.inStoppie) && tk) { play(SND_TRICK); trickFx(tk); }
    }
    G.knie = clamp(G.knie + (G.knieAn ? dt : -dt) * 4.5, 0, 1);
    G.kside = clamp(G.kside + G.ks * dt * 6, -1, 1);
    G.kn = clamp(G.kn + (crouch ? dt * 14.0 : dt * -14.0), 0.0, 2.0);        // weich in die Hocke und zurück
    if (G.dip > 0) G.dip -= dt;
    // HAND SCRAPE: Einhänder ganz hinten auf dem E-Bike. Er lässt sich nach hinten und zur Seite hängen, bis die Hand auf der Straße schleift
    const hsAn = bk && arms === 1 && !crouch && !G.knieAn && G.th > car.scr - (G.hs > 0 ? 0.36 : 0.28);
    G.hs = clamp(G.hs + (hsAn ? dt * 3.5 : -dt * 5), 0, 1);
    if (G.hs > 0.9 && G.hsOk && G.v > 1) {
      if (random() < dt * 45) emitPuff(RX + G.hsX, GY - 0.8, -6 - random() * 24, -4 - random() * 10, 0.4 + random() * 0.3, 1, G.hsZ / PX_PER_M);
      if (random() < dt * 14) sparks(RX + G.hsX, GY - 0.6, 1, 20 + G.v * 2, G.hsZ / PX_PER_M);
    }
    leben(dt, gas, brake);
    // Arme (nur fürs Auge): Einhänder = Arm hängt schlaff, siehe schlaff(), No-Hander = Klatschen über dem Lenker
    G.one = clamp(G.one + (arms === 1 ? dt : -dt) * 7, 0, 1);
    G.clap = clamp(G.clap + (arms === 2 ? dt : -dt) * 7, 0, 1);
    if (G.clap > 0) {
      const c0 = G.clapT; G.clapT += dt * 2.6;
      if (arms === 2 && floor(c0 + 0.5) !== floor(G.clapT + 0.5)) clapSound();       // Hände treffen sich
    } else G.clapT = 0;

    // Burnout: Gas + Bremse im Stand. Nach 1 Sekunde Bremse loslassen = Boost!
    const burn = gas && brake && G.v < 0.4 && G.th === 0 && !G.wmode && !inS;
    if (burn !== G.burn) {
      G.burn = burn;
      G.sub = '';
      if (burn) {
        G.burnT = 0.0; G.bannerT = 0.0; G.markLen = 0; G.markX = RX + 3;
        G.big = 'BURNOUT!';
      } else if (gas && G.burnT >= BURNOUT_TIME) {
        G.boost = true;
        G.big = 'BOOST!';
        play(SND_BOOST);
        buzz(60);
      } else {
        G.big = '';
      }
    }
    if (burn) {
      const t0 = G.burnT, t1 = G.burnT = t0 + dt;
      G.markLen = min(40, t1 * 30);             // Reifenspur wird länger
      if (t1 >= BURNOUT_TIME && BURNOUT_TIME > t0) play(SND_READY);
      if (t1 >= BURNOUT_TIME) G.sub = floor(G.t * 5) & 1 ? 'BREMSE LOS = BOOST!' : '';
      G.emit += dt * 22;                        // Rauch am Hinterrad
      while (G.emit >= 1) {
        G.emit -= 1;
        emitPuff(RX - 2 + randint(-2, 2), GY - 1.5, -18 - random() * 40, -6 - random() * 16,
          0.9 + random() * 0.9, 0);
        if (dual)                               // Dual-Motor: auch das Vorderrad dreht durch
          emitPuff(RX + model().wb - 2 + randint(-2, 2), GY - 1.5, -18 - random() * 40,
            -6 - random() * 16, 0.9 + random() * 0.9, 0);
      }
      G.rotR += dt * 45;
      if (dual) G.rotF += dt * 45;
    } else if (G.boost) {                       // Flammen hinten raus
      G.emit += dt * 20;
      if (G.emit >= 1) {
        G.emit -= 1;
        emitPuff(RX - 8, ay - 2 + randint(-2, 2), -60 - random() * 60, randint(-12, 12), 0.25, 3);
      }
    }

    if (gas && !brake && model().bike && sperre(store.scooter) < Infinity && G.v > car.vmax - 0.15) {     // an der Tempo-Sperre: der Motor schiebt nicht mehr
      if ((G.sperrT += dt) > 1.2) { toast('GESPERRT BEI ' + car.kmh + ' KM/H: AUFMACHEN IM TUNING'); G.sperrT = -9; }
    }
    // Physik in kleinen Schritten
    const v0 = G.v, wasBoost = G.boost;
    let landed = false;
    const n = floor(dt * 60) + 1, h = dt / n;
    if (real) {                                 // Schwerpunkt, Gleichgewicht und Sturz-Winkel für jetzt
      G.geo = geom();
      G.balW = G.geo.balW; G.crashW = G.geo.crashW; G.balS = G.geo.balS; G.crashS = G.geo.crashS;
    } else {
      G.balW = rad(BALANCE_DEG); G.crashW = car.scr ? car.scr + SCRAPE_WEG : CRASH_RAD; G.balS = rad(S_BALANCE_DEG); G.crashS = S_CRASH_RAD;
    }
    const step_ = inS ? (real ? physicsStoppieReal : physicsStoppie) : (real ? physicsReal : physics);
    G.sag = 1;                                  // kein Akkustand: der Motor hat immer volle Kraft
    for (let i = 0; i < n; i++) if (step_(h, gas, brake)) { landed = true; break; }
    let v = G.v;
    if (wasBoost && !G.boost) {
      G.big = '';
      if (v >= car.vmax - 0.5) toast(car.kmh + ' KM/H!');
    }

    // Wippen: im Boost wird das Vorderrad leicht, beim Landen federt es nach
    const sq = G.th === 0 && !inS ? clamp(((v - v0) / dt - 7.0) * 0.03, 0.0, 0.21) : 0.0;
    G.bv += ((sq - G.b) * 90.0 - G.bv * 12.0) * dt;
    G.b += G.bv * dt;
    if (G.b < 0.0) { G.b = 0.0; if (G.bv < 0.0) G.bv = 0.0; }

    // Im Wheelie steht nur ein Fuß auf dem Scooter (beim Knie-Trick beide), das andere Bein schwingt frei:
    // die Schwerkraft zieht es nach unten, Gas wirft es nach hinten, Kippen bewegt es.
    if (G.th > 0 && G.kn < 0.3 && !model().bike) {       // (auf dem E-Bike bleiben beide Füße auf den Rasten)
      let ph = G.ph;
      let sw = G.sw + (cos(ph) * (v - v0) / dt * 0.5 + G.om * 4.0 - 16.0 * sin(ph) - 1.2 * G.sw) * dt;
      ph += sw * dt;
      let k = (model().r - G.hy) / LEG_REACH;   // Hüfte so tief, dass der Fuß den Boden trifft?
      k = k < 1.0 ? Math.acos(k) : -1.0;
      if (ph < k) {                             // Fuß schlägt auf dem Boden auf und prallt ab
        ph = k;
        if (sw < -0.8) {
          G.v = v = v * 0.985;
          emitPuff(RX + 2 - LEG_REACH * sin(k), GY - 1, -20.0, -16.0, 0.45, 1);
          play(SND_TICK);
        }
        sw = sw * -0.5 + 1.5;
      } else if (ph > 1.3) {
        ph = 1.3;
        sw *= -0.4;
      }
      G.ph = ph; G.sw = sw;
    } else {
      G.ph = G.sw = 0.0;
    }

    const d = v * dt;
    G.dpx = d * PX_PER_M;

    // Nur fürs Auge und Ohr (ändert die Fahr-Physik nicht):
    G.accS += ((v - v0) / dt - G.accS) * min(1, dt * 7);          // Beschleunigung, geglättet
    const skid = real ? (G.lockR || G.lockF) && v > 1.5 && !G.burn
      : brake && G.th === 0 && v > 7 && !G.burn && !inS;           // Vollbremsung: Reifen rutschen
    if (real && G.spinR && !G.burn && v > 0.5) {                  // Hinterrad dreht durch: Rauch
      G.emit += dt * 18;
      G.rotR += dt * 30;
      if (G.emit >= 1) { G.emit -= 1; emitPuff(RX - 2, GY - 1.5, -15 - random() * 30, -6 - random() * 12, 0.7, 0); }
    }
    if (skid) {
      if (!G.skid) G.marks.push({ x: RX, len: 0, f: real ? (G.lockF ? 1 : 0) + (G.lockR ? 2 : 0) : 3 });
      const mk = G.marks[G.marks.length - 1];
      mk.x = RX + G.dpx; mk.len += G.dpx;
      G.emit += dt * 14;
      if (G.emit >= 1) { G.emit -= 1; emitPuff(RX - 1, GY - 1, -8 - random() * 14, -5 - random() * 8, 0.5 + random() * 0.3, 2); }
    }
    G.skid = skid ? min(1, v / 20) : 0;
    if (inS && brake && v > 3) G.skid = 0.25;                     // im Stoppie quietscht der Vorderreifen leise
    if (bk) {                                                     // FENDER SCRAPE: der Kotflügel schleift auf der Straße
      const m = model(), hx = RX + m.heck[0] * cos(G.th) - m.heck[1] * sin(G.th), da = G.scrN > 0 && v > 1;
      G.scrI = da ? 0.25 : max(0, G.scrI - dt);                   // kurzes Abheben zählt noch dazu
      G.scrape = da;
      if (G.scrN > 0 && v < 0.6) G.landing = true;                // ausgerollt: vorne wieder herunter lassen
      if (G.scrI > 0) {
        const t0 = G.scrT; G.scrT += dt; G.scrD += d;
        if (t0 < 0.2 && G.scrT >= 0.2) { play(SND_TRICK); trickFx(6); buzz(60); }
      } else G.scrT = 0;
      if (da) {
        schleifFunken(hx, dt, v);
        if (random() < dt * 16) emitPuff(hx, GY - 1, -8 - random() * 20, -4 - random() * 8, 0.5, 1);
      }
    } else G.scrape = G.th > G.crashW - rad(6) && v > 1;          // kurz vor dem Umkippen schleift das Heck
    if (G.scrape && !bk) sparks(RX - model().r * 0.9, GY - 0.5, random() < dt * 70 ? 2 : 0, 30 + v * 3);

    if (G.th > 0 && !G.inWheelie) {
      G.inWheelie = true;
      G.wd = 0.0; G.wt = 0.0; G.tp = 0.0; G.scrD = 0; G.scrT = 0; G.bannerT = 0.0; G.msg = '';
    }
    if (G.inWheelie) {
      G.wd += d;
      G.wt += dt;
      G.tp += d * RATE[tk] + (G.scrI > 0 ? d * RATE[6] : 0);
    }
    if (G.ps > 0 && !G.inStoppie) {
      G.inStoppie = true;
      G.sd = 0.0; G.st = 0.0; G.tp = 0.0; G.bannerT = 0.0; G.msg = '';
    }
    if (G.inStoppie) {
      G.sd += d;
      G.st += dt;
      G.tp += d * RATE[tk];
    }
    if (G.th >= G.crashW || G.ps >= G.crashS) { crash(); return; }
    if (landed && inS) {
      G.smode = false; G.slanding = false; G.dip = 0.16; G.knieAn = false;
      if (v > 2) for (let i = 0; i < 3; i++)      // Staub, wenn das Hinterrad aufsetzt
        emitPuff(RX + randint(-2, 2), GY - 1, -10.0 - random() * 20, -8.0 - random() * 12, 0.5, 1);
      if (G.inStoppie) endStoppie();
    } else if (landed) {
      G.wmode = false; G.landing = false; G.dip = 0.16; G.knieAn = false;
      if (v > 2) for (let i = 0; i < 3; i++)      // Staub beim Aufsetzen
        emitPuff(RX + model().wb + randint(-2, 2), GY - 1, -10.0 - random() * 20, -8.0 - random() * 12, 0.5, 1);
      if (G.inWheelie) endWheelie();
    }
    if (G.bannerT > 0) {
      G.bannerT -= dt;
      if (G.bannerT <= 0) { G.big = ''; G.sub = ''; G.msg = ''; }
    }
  }

  // --- Trick-Animation: Name springt auf, Sterne fliegen, Münzen fliegen zum Zähler ---
  function trickFx(k) {
    G.pop = { name: trick(k), rate: RATE[k], age: 0, k };
    G.trickAge = 0;
    const x = G.riderX + 14, y = GY - 44;
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * 2 * PI + random() * 0.3, sp = 38 + random() * 34;
      G.fx.push({ kind: 0, x, y, vx: cos(a) * sp, vy: sin(a) * sp - 12, age: 0, life: 0.7 + random() * 0.4,
        c: rainbow(i / 18), s: 1.4 + random() * 1.4, r: random() * PI });
    }
  }
  function coinFx(won) {
    if (won <= 0) return;
    const n = min(won, 14);
    let left = won;
    for (let i = 0; i < n; i++) {
      const val = i === n - 1 ? left : floor(won / n); left -= val;
      G.fx.push({ kind: 1, x0: G.riderX + 10 + (random() - 0.5) * 10, y0: GY - 30 - random() * 12, age: -i * 0.07, life: 0.75, val,
        bx: (random() - 0.5) * 40, by: -30 - random() * 25 });
    }
    G.coinPend += won;
    G.fx.push({ kind: 2, age: 0, life: 1.6, txt: '+' + won });
  }
  function updateFx(dt) {
    if (G.pop) { G.pop.age += dt; if (G.pop.age > 1.5) G.pop = null; }
    G.trickAge += dt;
    for (const f of G.fx) {
      f.age += dt;
      if (f.kind === 0) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 70 * dt; f.vx *= 1 - 1.5 * dt; f.r += dt * 6; }
      if (f.kind === 1 && f.age >= f.life && !f.done) {                     // Münze ist angekommen
        f.done = true; G.coinPend = max(0, G.coinPend - f.val);
        for (let i = 0; i < 4; i++) G.fx.push({ kind: 0, x: IL + 6.5, y: 13.3, vx: (random() - 0.5) * 50, vy: (random() - 0.5) * 50, age: 0, life: 0.35, c: 0xffd23f, s: 1, r: 0 });
        if (store.sound && random() < 0.5) play(SND_TICK);
      }
    }
    G.fx = G.fx.filter(f => f.age < f.life || (f.kind === 1 && !f.done));
  }
  function star(x, y, r, rot, c) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + i * PI / 5, rr = i & 1 ? r * 0.45 : r;
      ctx.lineTo(x + cos(a) * rr, y + sin(a) * rr);
    }
    ctx.closePath(); ctx.fillStyle = c; ctx.fill();
  }
  function drawFx() {
    const P = G.pop;
    if (P) {                                                                // Trick-Name mit Strahlen
      const a = P.age, x = min(W - IR - 26, G.riderX + 50), y = 60;
      const sc = a < 0.18 ? 0.3 + 0.9 * (a / 0.18) : 1 + 0.18 * Math.exp(-(a - 0.18) * 7) * cos((a - 0.18) * 26);
      const al = a > 1.1 ? max(0, 1 - (a - 1.1) / 0.4) : 1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.08 + 0.05 * sin(a * 9));
      ctx.globalAlpha = al * 0.55;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {                                        // drehende Strahlen
        const b = a * 1.6 + i * PI / 6;
        ctx.fillStyle = hex(rainbow((i / 12 + a * 0.6) % 1));
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(cos(b - 0.09) * 30 * sc, sin(b - 0.09) * 16 * sc); ctx.lineTo(cos(b + 0.09) * 30 * sc, sin(b + 0.09) * 16 * sc);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = al;
      ctx.scale(sc, sc);
      text(P.name, 0, -5, 7.2, hex(rainbow((a * 1.2) % 1)), 1);
      text('+' + P.rate + ' PUNKTE / M', 0, 3.5, 3.8, '#ffffff', 1);
      ctx.restore(); ctx.globalAlpha = 1;
    }
    for (const f of G.fx) {
      if (f.kind === 0) {
        ctx.globalAlpha = max(0, 1 - f.age / f.life);
        star(f.x, f.y, f.s, f.r, hex(f.c));
      } else if (f.kind === 1 && f.age >= 0 && !f.done) {                   // Münze auf einem Bogen zum Zähler
        const k = min(1, f.age / f.life), e = k * k * (3 - 2 * k), tx = IL + 6.5, ty = 13.3;
        const mx = (f.x0 + tx) / 2 + f.bx, my = (f.y0 + ty) / 2 + f.by;
        const x = (1 - e) * (1 - e) * f.x0 + 2 * (1 - e) * e * mx + e * e * tx, y = (1 - e) * (1 - e) * f.y0 + 2 * (1 - e) * e * my + e * e * ty;
        const w = Math.abs(cos(f.age * 14)) * 2.1 + 0.3;                         // Münze dreht sich
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#b8860b'; ctx.beginPath(); ctx.ellipse(x, y, w, 2.4, 0, 0, 2 * PI); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.72, 1.75, 0, 0, 2 * PI); ctx.fill();
      } else if (f.kind === 2) {                                            // "+N" beim Münz-Zähler
        const k = f.age / f.life;
        ctx.globalAlpha = k < 0.7 ? 1 : max(0, 1 - (k - 0.7) / 0.3);
        text(f.txt, IL + 4 + 26, 11 - 4 * k, 5.2, '#ffd23f', 0);
      }
    }
    ctx.globalAlpha = 1;
  }

  function endWheelie() {
    G.inWheelie = false;
    if (G.wd < MIN_WHEELIE) { G.big = ''; G.sub = ''; return; }
    G.bannerT = 3.0;
    G.big = G.wd.toFixed(1) + ' M';
    const tp = floor(G.tp), won = floor(G.wd * COIN_PER_M + tp * COIN_PER_TRICK);
    store.coins += won;
    G.msg = G.scrD >= 1 ? 'FENDER SCRAPE ' + G.scrD.toFixed(1) + ' M' : '';
    if (tp > 0 && tp > store.tbest) { store.tbest = tp; G.msg = 'TRICK-REKORD!' + (G.msg ? '   ' + G.msg : ''); }
    toast((tp > 0 ? 'TRICKS +' + tp + '   ' : '') + '+' + won + ' MÜNZEN');
    coinFx(won);
    if (G.wd > store.best) {
      store.best = G.wd;
      G.recordT = 2.5;
      G.sub = 'NEUER REKORD!';
      play(SND_RECORD);
    } else {
      const d = G.wd;
      G.sub = (d < 10 ? 'OK!' : d < 30 ? 'NICE!' : d < 80 ? 'STARK!' : d < 200 ? 'MEGA!' :
        d < 500 ? 'WAHNSINN!' : 'LEGENDE!') + '  ' + G.wt.toFixed(1) + ' S';
      play(SND_LAND);
    }
    saveStore();
  }

  function endStoppie() {
    G.inStoppie = false;
    if (G.sd < MIN_WHEELIE) { G.big = ''; G.sub = ''; return; }
    G.bannerT = 3.0;
    G.big = G.sd.toFixed(1) + ' M';
    const tp = floor(G.tp), won = floor(G.sd * COIN_PER_M_STOPPIE + tp * COIN_PER_TRICK);
    store.coins += won;
    G.msg = '';
    if (tp > 0 && tp > store.tbest) { store.tbest = tp; G.msg = 'TRICK-REKORD!'; }
    toast((tp > 0 ? 'TRICKS +' + tp + '   ' : '') + '+' + won + ' MÜNZEN');
    coinFx(won);
    if (G.sd > store.sbest) {
      store.sbest = G.sd;
      G.recordT = 2.5;
      G.sub = 'NEUER STOPPIE-REKORD!';
      play(SND_RECORD);
    } else {
      const d = G.sd;
      G.sub = 'STOPPIE ' + (d < 3 ? 'OK!' : d < 10 ? 'NICE!' : d < 25 ? 'STARK!' : d < 60 ? 'MEGA!' : 'LEGENDE!') +
        '  ' + G.st.toFixed(1) + ' S';
      play(SND_LAND);
    }
    saveStore();
  }

  // ==================================================================
  // STURZ: Fahrer als Ragdoll (Punkte mit festen Abständen, schlaffe Gelenke), der Scooter
  // fliegt als eigener Körper davon. Meter; x nach vorn, y nach oben, z nach rechts.
  // ==================================================================
  const HIP = 0, CHEST = 1, HEAD = 2, SHR = 3, SHL = 4, ELR = 5, ELL = 6, HAR = 7, HAL = 8, HPR = 9, HPL = 10,
    KNR = 11, KNL = 12, ANR = 13, ANL = 14, AXR = 15, AXF = 16, GRR = 17, GRL = 18, DECK = 19, STEM = 20, NRAG = 15, NPT = 21;
  const PT_R = [0.11, 0.12, 0.15, 0.07, 0.07, 0.046, 0.046, 0.04, 0.04, 0.085, 0.085, 0.06, 0.06, 0.075, 0.075, 0, 0, 0.03, 0.03, 0.05, 0.04];
  const v3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    at: (p, a, k, b, m) => [p[0] + a[0] * k + (b ? b[0] * m : 0), p[1] + a[1] * k + (b ? b[1] * m : 0), p[2] + a[2] * k + (b ? b[2] * m : 0)],
  };
  // Achsen aus zwei Richtungen: y (oder x) genau, z möglichst nach rechts
  const basisUp = (up, right) => { const y = v3.norm(up), x = v3.norm(v3.cross(y, right)); return [x, y, v3.cross(x, y)]; };
  const torsoAxes = p => basisUp(v3.sub(p[CHEST], p[HIP]), v3.at(v3.sub(p[SHR], p[SHL]), v3.sub(p[HPR], p[HPL]), 1));
  const scootAxes = p => { const x = v3.norm(v3.sub(p[AXF], p[AXR])), y = v3.norm(v3.cross(v3.sub(p[GRR], p[GRL]), x)); return [x, y, v3.cross(x, y)]; };

  function startWreck() {
    const mdl = model(), U = 1 / PX_PER_M, fwd = G.crashFwd, th = fwd ? -G.ps : G.th;
    const bx = fwd ? mdl.wb * (1 - cos(G.ps)) * U : 0, by = (mdl.r + (fwd ? mdl.wb * sin(G.ps) : 0)) * U;
    // genau die Haltung vom letzten Bild übernehmen
    const o = Object.assign({ pose: G.kn, lean: fwd ? S_LEAN : LEAN, swing: null, tilt: 0, one: 0, clap: 0, feet: 0, arms: 0 }, G.look, { th });
    const g = body(th, o.pose, o.lean, mdl), psi = psiOf(g, o), a = rad(psi), S = g.S, bn = g.bike ? beine(g) : null;
    const T = (al, fr, z) => [g.hip[0] - sin(a) * al + cos(a) * fr, g.hip[1] - cos(a) * al - sin(a) * fr, z];
    const sh = T(TORSO - 0.6, 0, 0), aR = armPose(o, sh, g, psi, 1, false), aL = armPose(o, sh, g, psi, -1, false), fl = bn ? bn[0] : frontLeg(g, o, mdl.dy);
    const an = bn ? bn[1].ankle : S(5.5, 2.3 + mdl.dy), kn = bn ? bn[1].knee : joint(an, g.hip, LEG, LEG, g.cp, -g.sp), gr = mdl.grip || [20.3, 22.8], sc = (x, y, z) => [...S(x, y), z];
    const pts = [T(0, 0, 0), sh, T(16.1, 0.5, 0), T(TORSO - 0.6, 0, 3.9), T(TORSO - 0.6, 0, -3.9), aR.el, aL.el, aR.hand, aL.hand, T(0, 0, 2.6), T(0, 0, -2.6),
      [...fl.knee, 2.6], [...kn, -2.6], [...fl.ankle, 2.6], [...an, -2.6],
      sc(0, 0, 0), sc(mdl.wb, 0, 0), sc(gr[0], gr[1], g.gz), sc(gr[0], gr[1], -g.gz), g.bike ? sc(mdl.wb * 0.42, 4, 0) : sc(9.5, 1, 0), g.bike ? sc(gr[0] + 1.5, gr[1] - 5, 0) : sc(22.4, 13, 0)];
    const p = pts.map(q => [bx + q[0] * U, by - q[1] * U, q[2] * U]);
    const L = [], len = (i, j) => Math.hypot(...v3.sub(p[i], p[j])), link = (i, j, d, kind) => L.push([i, j, d === undefined ? len(i, j) : d, kind || 0]);
    const stiff = ids => ids.forEach((i, k) => ids.slice(k + 1).forEach(j => link(i, j)));
    stiff([HIP, CHEST, SHR, SHL, HPR, HPL]); stiff([AXR, AXF, GRR, GRL, DECK, STEM]);
    link(CHEST, HEAD); link(HIP, HEAD, 0.55, 1); link(SHR, HEAD, 0.2, 1); link(SHL, HEAD, 0.2, 1);   // 1 = mindestens so weit weg
    for (const [s0, e, h, hp, k, f] of [[SHR, ELR, HAR, HPR, KNR, ANR], [SHL, ELL, HAL, HPL, KNL, ANL]]) {
      link(s0, e, ARM * U); link(e, h, ARM * U); link(s0, h, 0.13, 1); link(HIP, h, 0.17, 1); link(CHEST, h, 0.19, 1); link(HEAD, h, 0.19, 1); link(HIP, e, 0.17, 1);
      link(hp, k, LEG * U); link(k, f, LEG * U); link(hp, f, 0.24, 1); link(CHEST, k, 0.25, 1);
    }
    link(KNR, KNL, 0.14, 1); link(ANR, ANL, 0.14, 1);
    const w = { p, v: p.map(() => [0, 0, 0]), L, mdl, t: 0, acc: 0, c: 0, cv: G.v, x0: 0, kickR: 0.3, kickS: 0.2, nR: 0, nS: 0, hits: 0, thud: 0, clank: 0, scrape: false, deb: [], floor: 0, pr: mdl.r * U };
    for (let i = 0; i < 25; i++) solveWreck(w, false);
    // Anfangs-Schwung: Fahrt + Drehung um die Achse, die noch am Boden ist, dazu der Schleuder-Effekt
    const v = G.v, piv = fwd ? [mdl.wb * U, mdl.r * U] : [0, mdl.r * U], om = fwd ? -G.po : G.om, side = random() < 0.5 ? -1 : 1, s1 = min(1, v / 12);
    for (let i = 0; i < NPT; i++) { const x = p[i][0] - piv[0], y = p[i][1] - piv[1]; const k = i < NRAG ? 0.35 : 0.8; w.v[i] = [v - om * y * k, om * x * k, 0]; }
    if (fwd) {                                  // über den Lenker: der Fahrer fliegt voraus
      push(w, 0, NRAG, [0.5 + 0.8 * s1, 1.6 + 2.4 * s1, side * 0.35], [side * 1.5 * s1, side * 1.0, -2.5 - 4.5 * s1]);
      push(w, NRAG, NPT, [-0.18 * v, 0.8 + 1.8 * s1, -side * 0.6], [-side * 3.5 * s1 - side, -side * 1.5, -2 - 3 * s1]);
    } else {                                    // nach hinten: der Scooter schießt unter den Füßen weg
      push(w, 0, NRAG, [-0.4 - 0.08 * v, 0.6 + 2.6 * s1, side * 0.35], [side * 1.5 * s1, side * 1.2, 1.2 + 4.2 * s1]);
      push(w, NRAG, NPT, [0.9 + 0.06 * v, 0.8 + 2.4 * s1, -side * 0.6], [-side * 3.5 * s1 - side, -side * 2, 2 + 4 * s1]);
    }
    for (let i = 0, n = 5 + floor(9 * s1); i < n; i++) {      // Trümmer: Kunststoff, Schrauben, Glas
      const q = p[[AXR, DECK, STEM, GRR, GRL][i % 5]];
      w.deb.push({ p: q.slice(), v: [v * (0.7 + random() * 0.45), 1 + random() * 4 * (0.4 + s1), (random() - 0.5) * 3], r: [random() * 6, random() * 6, random() * 6],
        w: [(random() - 0.5) * 30, (random() - 0.5) * 30, (random() - 0.5) * 30], s: [0.02 + random() * 0.07, 0.008 + random() * 0.015, 0.015 + random() * 0.04], c: i % 4 });
    }
    G.rag = w;
  }
  function push(w, a, b, dv, om) {
    // gibt den Punkten a..b einen Stoß und eine Drehung um ihren Mittelpunkt
    const m = [0, 0, 0];
    for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) m[k] += w.p[i][k] / (b - a);
    for (let i = a; i < b; i++) { const c = v3.cross(om, v3.sub(w.p[i], m)); for (let k = 0; k < 3; k++) w.v[i][k] += dv[k] + c[k]; }
  }
  function solveWreck(w, ground) {
    const p = w.p;
    for (const [i, j, d, kind] of w.L) {
      const a = p[i], b = p[j], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1e-6;
      if (kind === 1 && l >= d) continue;
      const k = (l - d) / l * 0.5;
      a[0] += x * k; a[1] += y * k; a[2] += z * k; b[0] -= x * k; b[1] -= y * k; b[2] -= z * k;
    }
    // Gelenke: Knie knicken nur nach vorn, Ellbogen nur nach hinten, der Oberschenkel geht nicht weit nach hinten
    const f = torsoAxes(p)[0];
    const hinge = (a, m, b, sign, lim) => {
      const e = sign * ((p[m][0] - (p[a][0] + p[b][0]) / 2) * f[0] + (p[m][1] - (p[a][1] + p[b][1]) / 2) * f[1] + (p[m][2] - (p[a][2] + p[b][2]) / 2) * f[2]) - lim;
      if (e < 0) for (let k = 0; k < 3; k++) { const c = -e * sign * f[k] * 0.4; p[m][k] += c; p[a][k] -= c / 2; p[b][k] -= c / 2; }
    };
    hinge(HPR, KNR, ANR, 1, 0.01); hinge(HPL, KNL, ANL, 1, 0.01); hinge(SHR, ELR, HAR, -1, 0.0); hinge(SHL, ELL, HAL, -1, 0.0);
    for (const [h, k] of [[HPR, KNR], [HPL, KNL]]) {
      const e = v3.dot(v3.sub(p[k], p[h]), f) + 0.12;
      if (e < 0) for (let q = 0; q < 3; q++) { p[k][q] -= e * f[q] * 0.4; p[h][q] += e * f[q] * 0.4; }
    }
    if (!ground) return;
    if (w.t > 0.3) for (const i of [DECK, STEM, AXR, AXF]) for (const j of [HIP, CHEST, HEAD, KNR, KNL]) {   // Fahrer und Scooter stoßen zusammen
      const d = v3.sub(p[j], p[i]), l = Math.hypot(...d) || 1e-6, m = 0.2;
      if (l < m) for (let q = 0; q < 3; q++) { const c = d[q] / l * (m - l) * 0.25; p[j][q] += c; p[i][q] -= c; }
    }
    for (let i = 0; i < NPT; i++) {
      const r = i === AXR || i === AXF ? w.wr : PT_R[i];
      if (p[i][1] < r) { p[i][1] = r; w.hit[i] = 1; }
      if (p[i][2] < -1.3) p[i][2] = -1.3; else if (p[i][2] > 1.1) p[i][2] = 1.1;      // bleibt auf unserer Spur
    }
  }
  function stepWreck(w, h) {
    const { p, v } = w, old = p.map(q => q.slice()), vy = [];
    w.t += h; w.hit = new Uint8Array(NPT);
    const ez = scootAxes(p)[2]; w.wr = w.pr * Math.sqrt(max(0, 1 - ez[1] * ez[1])) + 0.045 * Math.abs(ez[1]);    // Rad: hoch, wenn es steht, flach, wenn es liegt
    for (let i = 0; i < NPT; i++) { v[i][1] -= 9.81 * h; vy[i] = v[i][1]; for (let k = 0; k < 3; k++) p[i][k] += v[i][k] * h; }
    for (let k = 0; k < 8; k++) solveWreck(w, true);
    for (let i = 0; i < NPT; i++) for (let k = 0; k < 3; k++) v[i][k] = (p[i][k] - old[i][k]) / h;
    const calm = w.t > 2 && v[HIP][0] < 1 ? 3 * h : 0;      // am Schluss ruhig liegen bleiben
    for (const q of v) { const k = max(0.5, 1 - 0.0075 * Math.abs(q[0]) * h - calm); q[0] *= k; q[2] *= 1 - calm; }     // Luftwiderstand
    let rider = 0, scoot = 0, nr = 0, ns = 0, at = null;
    for (let i = 0; i < NPT; i++) if (w.hit[i]) { if (i < NRAG) nr++; else ns++; }
    for (let i = 0; i < NPT; i++) {
      if (!w.hit[i]) continue;
      const isR = i < NRAG, imp = max(0, -vy[i]), q = v[i], sp = Math.hypot(q[0], q[2]);
      if (imp > 0.7) q[1] = max(q[1], imp * (isR ? 0.28 : 0.38));
      if (isR) rider = max(rider, imp); else if (imp >= scoot) { scoot = imp; }
      if (!isR) at = at === null || random() < 0.5 ? i : at;
      const dec = (isR ? 0.75 : 0.5) * (9.81 * h * min(6, (isR ? NRAG : 6) / (isR ? nr : ns)) + 0.35 * imp) + 0.45 * sp * h;    // Reibung auf dem Asphalt
      const f = sp > dec ? 1 - dec / sp : 0; q[0] *= f; q[2] *= f;
    }
    for (const [i, j, , kind] of w.L) if (!kind && i < NRAG) for (let k = 0; k < 3; k++) { const d = (v[i][k] - v[j][k]) * 0.006; v[i][k] -= d; v[j][k] += d; }   // Gelenke bremsen etwas
    // Bei Tempo bleibt immer wieder etwas am Boden hängen: es wirft Fahrer und Scooter neu hoch
    const vr = v[HIP][0], vs = v[DECK][0], rnd = () => random() - 0.5;
    w.kickR -= h; w.kickS -= h;
    if (nr && w.kickR <= 0 && vr > 4) { w.kickR = 0.25 + random() * 0.4; const e = min(1, vr / 22) * Math.pow(0.84, w.nR++); push(w, 0, NRAG, [0, 0.4 + 2.7 * e, rnd() * 0.8], [rnd() * 5 * e, rnd() * 4 * e, (G.crashFwd || random() < 0.6 ? -1 : 1) * (2 + 5 * e)]); }
    if (ns && w.kickS <= 0 && vs > 3) { w.kickS = 0.2 + random() * 0.4; const e = min(1, vs / 22) * Math.pow(0.84, w.nS++); push(w, NRAG, NPT, [0, 0.4 + 2.8 * e, rnd() * 1.0], [rnd() * 9 * e, rnd() * 5 * e, -(2 + 6 * e)]); }
    // Der Scooter bleibt in der Nähe, damit man beide Unfälle sieht
    const gap = p[DECK][0] - p[HIP][0], far = gap > 1.7 ? gap - 1.7 : gap < -1.2 ? gap + 1.2 : 0;
    if (far) for (let i = NRAG; i < NPT; i++) v[i][0] -= (clamp(far, -3, 3) * 9 + (vs - vr) * 2.5) * h;
    // Folgen vom Aufprall: Ton, Staub, Funken, Wackeln
    w.thud -= h; w.clank -= h;
    const px = i => RX + (p[i][0] - w.c) * PX_PER_M;
    if (rider > 1.6 && w.thud <= 0) {
      w.thud = 0.12; noiseHit(170 + random() * 60, 0.8, min(1.6, 0.35 * rider), 0.16, 'lowpass');
      if (rider > 3) { G.shakeT = max(G.shakeT, 0.12); if (w.hits++ < 3) buzz(60); }
      for (let i = 0; i < min(6, 2 + rider); i++) emitPuff(px(HIP) + rnd() * 12, GY - 1, 10 + rnd() * 40, -6 - random() * 14, 0.5 + random() * 0.4, 1, p[HIP][2]);
    }
    if (scoot > 1.2 && w.clank <= 0) {
      w.clank = 0.1; noiseHit(1900 + random() * 1800, 7, min(2, 0.5 * scoot), 0.2); noiseHit(420, 2, min(1, 0.25 * scoot), 0.1);
      if (at !== null) sparks(px(at), GY - 0.5, 5, 25 + max(0, vs) * 2, p[at][2]);
    }
    w.scrape = ns > 0 && vs > 1.5;
    if (w.scrape && at !== null && random() < h * 70) sparks(px(at), GY - 0.5, 2, 20 + vs * 2.5, p[at][2]);
    for (const d of w.deb) {
      d.v[1] -= 9.81 * h;
      for (let k = 0; k < 3; k++) { d.p[k] += d.v[k] * h; d.r[k] += d.w[k] * h; }
      if (d.p[1] < 0.012) { d.p[1] = 0.012; const k = d.v[1] < -0.8 ? 0.7 : max(0, 1 - 5 * h); d.v = [d.v[0] * k, d.v[1] < -0.8 ? -0.4 * d.v[1] : 0, d.v[2] * k]; d.w = d.w.map(x => x * k); if (k < 0.99 && d.v[1] === 0) { d.r[0] *= 1 - 9 * h; d.r[2] *= 1 - 9 * h; } }
    }
    // Die Kamera folgt dem Fahrer weich (w.c = Strecke, w.cv = Tempo)
    w.cv = max(0, w.cv + ((p[HIP][0] - 0.25 - w.c) * 14 + (vr - w.cv) * 7) * h);
    w.c += w.cv * h;
  }

  function crash() {
    G.state = CRASH;
    G.crashFwd = G.ps > 0;                      // aus dem Stoppie: über den Lenker
    const dist = G.crashFwd ? G.sd : G.wd;
    startWreck();
    G.inWheelie = false; G.wmode = false; G.landing = false; G.burn = false; G.boost = false;
    G.inStoppie = false; G.smode = false; G.slanding = false; G.marks = [];
    G.crashT = 0.0; G.shakeT = 0.25; G.bannerT = 0.0; G.skid = 0;
    sparks(G.crashFwd ? RX + model().wb + 3 : RX - 4, GY - 1, 14, 60 + G.v * 3);
    G.big = 'GESTÜRZT!';
    G.sub = dist >= MIN_WHEELIE ? dist.toFixed(1) + ' M ZÄHLT NICHT' : G.crashFwd ? 'ÜBER DEN LENKER!' : 'AUTSCH!';
    G.msg = '';
    play(SND_CRASH);
    buzz(200);
  }

  function updateCrash(dt) {
    G.crashT += dt;
    const w = G.rag, T = G.crashT, c0 = w.c;
    G.th = G.ps = 0;                            // ab jetzt bestimmt die Sturz-Physik, wo alles ist
    const slow = T < 0.12 ? 1 : T < 0.8 ? 0.38 : min(1, 0.38 + (T - 0.8) * 2);     // kurze Zeitlupe beim Abflug
    w.acc = min(w.acc + dt * slow, 0.11);
    while (w.acc >= 1 / 120) { stepWreck(w, 1 / 120); w.acc -= 1 / 120; }
    G.v = w.cv;
    G.dpx = (w.c - c0) * PX_PER_M;
    G.scrape = w.scrape;
    if (G.crashT > 1.0) {
      G.msg = floor(G.t * 2.5) & 1 ? '' : (usedTouch ? 'TIPPEN = NOCHMAL' : 'START = NOCHMAL');
      if ((pressed & (BTN_START | BTN_A)) || (taps.length && !tapped(W - IR - 41, 20, 38, 12))) {
        G.state = PLAY;
        resetRide();
      }
    }
  }

  function drawWreck(w, o) {
    // Sturz in 2D: alles leicht von oben gesehen, damit man auch Liegendes sieht
    const tip = 0.3 * min(1, w.t * 4), ct = cos(tip), st = sin(tip), mdl = o.model;
    const flat = a => [a[0], -(a[1] * ct - a[2] * st)];                       // Richtung im Bild
    const Q = a => [RX + (a[0] - w.c) * PX_PER_M, GY - (a[1] * ct - a[2] * st) * PX_PER_M];
    const p = w.p, q = p.map(Q), frame = (at, x, y, mx, my) => {              // Zeichnung in die gedrehte Ebene legen
      let X = flat(x), Y = flat(y); const lx = Math.hypot(...X), ly = Math.hypot(...Y);
      if (ly < my) Y = ly < 0.01 ? [0, -my] : [Y[0] * my / ly, Y[1] * my / ly];
      if (lx < mx || Math.abs(X[0] * Y[1] - X[1] * Y[0]) < mx * 0.6 * Math.hypot(...Y)) { const n = Math.hypot(...Y), s1 = X[1] * Y[0] - X[0] * Y[1] < 0 ? -1 : 1; X = [-Y[1] / n * mx * s1, Y[0] / n * mx * s1]; }
      ctx.save(); ctx.transform(X[0], X[1], -Y[0], -Y[1], at[0], at[1]);
    };
    const shadow = (a, rx) => { const g = Q([a[0], 0, a[2]]), k = clamp(1 - a[1] * 0.4, 0.3, 1); glow(SPR.dark, g[0], g[1], rx * k, 2.6, 0.55 * k); };
    shadow(p[DECK], 17); shadow(p[HIP], 15);
    for (const d of w.deb) {
      const a = Q(d.p); ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(d.r[2]);
      ctx.fillStyle = [hex(o.col), '#2b2d36', '#c9ced6', '#ff4a3a'][d.c]; ctx.fillRect(-d.s[0] * 13, -d.s[1] * 20, d.s[0] * 26, d.s[1] * 40); ctx.restore();
    }
    const sx = scootAxes(p), scooter = () => { frame(q[AXR], sx[0], sx[1], 0.3, 0.3); drawScooter(mdl, (x, y) => [x, -y], 0, o.col, o.rotF, o.rotR, o.dual, 0, 0); ctx.restore(); };
    const tx = torsoAxes(p);
    const limbs = R => {
      const [s0, e, h, hp, k, a] = R ? [SHR, ELR, HAR, HPR, KNR, ANR] : [SHL, ELL, HAL, HPL, KNL, ANL], front = R === (tx[2][2] > 0);
      const leg = front ? LEG_F : LEG_B, up = v3.norm(v3.sub(p[k], p[a])), toe = basisUp(up, tx[2])[0], f = i => Q(v3.at(p[a], toe, i, up, -0.02));
      seg(q[a], q[k], 3.2, leg); seg(q[k], q[hp], 3.8, leg); seg(f(-0.05), f(0.1), 2.4, SHOE);
      seg(q[s0], q[e], 2.6, front ? SHIRT : SHIRT_D); seg(q[e], q[h], 2.2, front ? SKIN : SKIN_D); circ(q[h], 1.5, front ? SKIN : SKIN_D);
    };
    const near = p[DECK][2] > p[HIP][2];
    if (!near) scooter();
    limbs(tx[2][2] <= 0);
    frame(q[HIP], tx[0], tx[1], 0.75, 0.45); drawTorso([0, 0], 0, HELMET_C); circ([0, 0], 2.2, LEG_F); ctx.restore();
    limbs(tx[2][2] > 0);
    if (near) scooter();
  }

  // ---------------- Menü ----------------
  function setColor(dir) {
    const n = COLORS.length, i = store.scooter;
    store.color[i] = (store.color[i] + dir + n) % n;
    play(SND_TICK);
  }
  const artVon = b => SCOOTERS.map((s, i) => i).filter(i => !!SCOOTERS[i].bike === !!b);      // alle Scooter oder alle E-Bikes
  function setScooter(dir) {
    const L = artVon(model().bike);             // die Pfeile bleiben in der gleichen Art
    store.scooter = L[(L.indexOf(store.scooter) + dir + L.length) % L.length];
    applyTuning();
    play(SND_TICK);
  }
  const zuletzt = [0, SCOOTERS.findIndex(s => s.bike)];
  function setArt(b) {
    // zwischen E-SCOOTER und E-BIKE umschalten, das zuletzt gewählte Modell kommt wieder
    if (!!model().bike === b) return;
    zuletzt[b ? 0 : 1] = store.scooter;
    store.scooter = zuletzt[b ? 1 : 0]; G.wd = null;
    applyTuning();
    play(SND_TICK);
  }
  function startOrBuy() {
    const i = store.scooter;
    if (store.owned[i]) { startGame(); return; }
    if (store.coins >= SCOOTERS[i].price) {
      store.coins -= SCOOTERS[i].price;
      store.owned[i] = true;
      saveStore();
      toast('GEKAUFT!');
      play(SND_BUY);
    } else {
      toast('ZU WENIG MÜNZEN');
      play(SND_OFF);
    }
  }
  function partPrice(i, level, k) {
    if (SCOOTERS[i].bike) return k === CHIP ? SCOOTERS[i].sperre[2] : Math.round(BIKE_TEILE[k](SCOOTERS[i])[2][level] * SCOOTERS[i].cost / 10) * 10;
    return Math.round((k === DUAL ? DUAL_PRICE : PART_PRICE[level]) * SCOOTERS[i].cost / 10) * 10;
  }
  function buyPart(k) {
    const i = store.scooter, lv = store.tune[i][k];
    if (lv >= levels(k)) return;
    const p = partPrice(i, lv, k);
    if (store.coins < p) { toast('ZU WENIG MÜNZEN'); play(SND_OFF); return; }
    store.coins -= p;
    store.tune[i][k] = lv + 1;
    applyTuning();
    saveStore();
    if (k === CHIP) toast(SCOOTERS[i].alpha ? 'ALPHA: JETZT 80 PS!' : 'OFFEN! IN ECHT NUR AUF PRIVATGELÄNDE');
    play(SND_BUY);
  }

  function button(x, y, w, h, label, o) {
    // zeichnet einen Knopf; gibt true zurück, wenn er angetippt wurde
    o = o || {};
    const hit = !o.inert && tapped(x, y, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(x, y + 1.2, w, h, 3); ctx.fill();
    ctx.fillStyle = o.off ? '#5b6072' : (o.color || '#2f4a8f'); rrect(x, y, w, h, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rrect(x + 0.8, y + 0.8, w - 1.6, h * 0.42, 2.4); ctx.fill();
    const size = o.size || min(6.2, h * 0.5);
    if (o.price !== undefined) coins(o.price, x + w / 2, y + (h - size) / 2 - 0.2, size, 1, o.off ? '#c8ccd8' : '#ffffff');
    else if (label === '<' || label === '>') {                 // Pfeil als Dreieck
      const d = label === '<' ? -1 : 1, mx = x + w / 2, my = y + h / 2, q = size * 0.5;
      poly([[mx + d * q, my], [mx - d * q * 0.8, my - q], [mx - d * q * 0.8, my + q]], '#ffffff');
    } else if (label) text(label, x + w / 2, y + (h - size) / 2 - 0.2, size, o.off ? '#c8ccd8' : (o.tc || '#ffffff'), 1);
    return hit;
  }

  function customLayout() {
    // links das Fenster mit den Einstellungen, rechts die Vorschau
    const px = IL + 4, pw = clamp(W - IL - IR - 112, 100, 136), area = W - IR - (px + pw);
    const zoom = area >= 110 ? 1.45 : area >= 80 ? 1.2 : 1.0;   // Vorschau so groß, wie Platz ist
    return { px, py: 3, pw, ph: H - 6, pcx: (px + pw + W - IR) / 2, area, zoom };
  }
  function changeCustom(row, dir) {
    const [, list, key] = row;
    if (G.ctab === 0) store.look[key] = (store.look[key] + dir + list.length) % list.length;
    else if (key < 0) { setColor(dir); return; }
    else {
      const m = store.mods[store.scooter];
      m[key] = (m[key] + dir + list.length) % list.length;
      if (key === 3) G.cfx = 1.3;               // neue Rauchfarbe gleich zeigen
    }
    play(SND_TICK);
  }
  function randomCustom() {
    // ZUFALL: alles auf der offenen Seite neu würfeln
    if (G.ctab === 0) for (const [, list, key] of LOOK_ROWS) store.look[key] = floor(random() * list.length);
    else {
      store.color[store.scooter] = floor(random() * COLORS.length);
      const m = store.mods[store.scooter];
      for (const [, list, key] of MOD_ROWS) if (key >= 0) m[key] = floor(random() * list.length);
      G.cfx = 1.3;
    }
    play(SND_BUY);
  }
  function closeCustom() {
    G.custom = false;
    saveStore();
    play(SND_TICK);
  }

  function updateMenu(dt) {
    void dt;
    const i = store.scooter;
    if (G.custom) {
      const rows = G.ctab ? MOD_ROWS : LOOK_ROWS;
      if (pressed & BTN_UP) G.crow = (G.crow + rows.length - 1) % rows.length;
      if (pressed & BTN_DOWN) G.crow = (G.crow + 1) % rows.length;
      if (pressed & BTN_LEFT) changeCustom(rows[G.crow], -1);
      if (pressed & BTN_RIGHT) changeCustom(rows[G.crow], 1);
      if (pressed & BTN_B) { G.ctab ^= 1; G.crow = 0; play(SND_TICK); }
      if (pressed & BTN_START) closeCustom();
      if (G.cfx > 0) {                          // Vorschau vom Rauch: kurzer Burnout
        G.cfx -= dt;
        G.rotR += dt * 45;
        G.emit += dt * 22;
        const L = customLayout(), m = model();
        while (G.emit >= 1) {
          G.emit -= 1;
          emitPuff(L.pcx - m.wb * L.zoom / 2 + randint(-2, 2), GY - 2, -18 - random() * 40, -6 - random() * 16,
            0.9 + random() * 0.9, 0);
        }
      }
      return;
    }
    if (G.hack) { updateHack(dt); return; }
    if (G.tuning) {
      if (pressed & BTN_START) G.tuning = false;
      return;
    }
    if (pressed & BTN_LEFT) setColor(-1);
    if (pressed & BTN_RIGHT) setColor(1);
    if (pressed & BTN_UP) setScooter(-1);
    if (pressed & BTN_DOWN) setScooter(1);
    if (pressed & BTN_B) setArt(!model().bike);
    if (pressed & BTN_START) startOrBuy();
    void i;
  }

  function drawCustom() {
    const { px, py, pw, ph, pcx, area } = customLayout(), i = store.scooter, mdl = SCOOTERS[i];
    ctx.fillStyle = 'rgba(20,30,64,0.93)'; rrect(px, py, pw, ph, 4); ctx.fill();
    ctx.strokeStyle = '#4c66b8'; ctx.lineWidth = 0.8; rrect(px, py, pw, ph, 4); ctx.stroke();
    text('CUSTOM', px + 5, py + 4, 7, '#ffd23f', 0, '#8c3b2e');
    const tw = (pw - 46) / 2;                   // zwei Reiter: Fahrer und Scooter
    for (const [k, name] of [[0, 'FAHRER'], [1, mdl.bike ? 'E-BIKE' : 'SCOOTER']]) {
      if (button(px + 42 + k * (tw + 1.5), py + 3, tw, 10, name, { size: 4.2, color: G.ctab === k ? '#8a4fd6' : '#33406e' })) {
        if (G.ctab !== k) { G.ctab = k; G.crow = 0; play(SND_TICK); }
      }
    }
    const rows = G.ctab ? MOD_ROWS : LOOK_ROWS, rh = min(12, (ph - 17) / rows.length);
    const bL = px + 41, vx = bL + 10, vw = pw - 4 - 10 - 51, bR = px + pw - 4 - 9;
    rows.forEach((row, r) => {
      const [name, list, key] = row, y = py + 16 + r * rh, bh = rh - 2.4;
      const idx = G.ctab === 0 ? store.look[key] : key < 0 ? store.color[i] : store.mods[i][key];
      if (!usedTouch && r === G.crow) {         // mit Tastatur: ausgewählte Zeile
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; rrect(px + 2, y - 0.6, pw - 4, rh - 1, 2); ctx.fill();
      }
      text(name, px + 5, y + (bh - 3.8) / 2, 3.8, '#9fb4e8', 0, false);
      if (button(bL, y, 9, bh, '<', { size: 5 })) changeCustom(row, -1);
      if (button(bR, y, 9, bh, '>', { size: 5 })) changeCustom(row, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; rrect(vx, y, vw, bh, 2); ctx.fill();
      if (tapped(vx, y, vw, bh)) changeCustom(row, 1);
      const c = list[idx][1], sw = c !== -3 && vw >= 44;
      if (sw) {                                 // kleines Farbmuster
        const col = c === -1 ? rainbow(G.t * 0.4) : c === -2 ? (key === 'hcol' || key === 0 ? G.body : key === 3 ? 0xE6E6EA : -2) : c;
        if (col === -2) { ctx.strokeStyle = '#9fb4e8'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(vx + 4, y + bh / 2, 2, 0, 2 * PI); ctx.stroke(); }
        else {
          circ([vx + 4, y + bh / 2], 2.1, hex(col));
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.4;     // heller Rand: auch Schwarz sieht man
          ctx.beginPath(); ctx.arc(vx + 4, y + bh / 2, 2.1, 0, 2 * PI); ctx.stroke();
        }
      }
      text(list[idx][0], vx + (sw ? 7.5 : 0) + (vw - (sw ? 7.5 : 0)) / 2, y + (bh - 4.2) / 2, 4.2, '#ffffff', 1, false);
    });
    // rechts über der Vorschau: Name; unten: ZUFALL und FERTIG
    const title = G.ctab ? mdl.name : 'DEIN FAHRER', fit = (str, size) => min(size, size * (area - 6) / textWidth(str, size));
    text(title, pcx, 6, fit(title, 5.4), '#ffffff', 1);
    if (G.ctab === 0) text('GILT ÜBERALL', pcx, 13, fit('GILT ÜBERALL', 3.6), 'rgba(255,255,255,0.85)', 1);
    if (area >= 84) {                           // nebeneinander ...
      if (button(pcx - 39, H - 17, 37, 13, 'ZUFALL', { size: 5.6, color: '#d08a1f' })) randomCustom();
      if (button(pcx + 2, H - 17, 37, 13, 'FERTIG', { size: 5.6, color: '#2e9e48' })) closeCustom();
    } else {                                    // ... oder übereinander, wenn wenig Platz ist
      const bw = area - 6, bx = pcx - bw / 2;
      if (button(bx, H - 30, bw, 12, 'ZUFALL', { size: 5, color: '#d08a1f' })) randomCustom();
      if (button(bx, H - 16, bw, 12, 'FERTIG', { size: 5, color: '#2e9e48' })) closeCustom();
    }
  }

  function drawMenu() {
    if (G.custom) { drawCustom(); return; }
    const i = store.scooter, mdl = SCOOTERS[i], owned = store.owned[i], inert = G.tuning;
    const cx = W / 2;
    // Titel und Rekorde
    text('E-SCOOTER', IL + 6, 4, 5.5, '#ffffff', 0);
    text('WHEELIE', IL + 6, 10, 13, '#ffd23f', 0, '#8c3b2e');
    const recs = ['REKORD ' + store.best.toFixed(1) + ' M', 'STOPPIE-REKORD ' + store.sbest.toFixed(1) + ' M'];
    if (store.tbest) recs.push('TRICK-REKORD ' + store.tbest);
    let recRight = IL + 6;
    recs.forEach((r, k) => {
      text(r, IL + 6, 27 + k * 5.5, 4.2, '#ffffff', 0);
      recRight = max(recRight, IL + 6 + textWidth(r, 4.2));
    });
    // Münzen und Ton
    coins(store.coins, W - IR - 21, 6, 6.5, 2);
    modeButtons(W - IR - 40.5, 28.5, inert);
    if (button(W - IR - 37, 38.5, 33, 9, store.view3d ? 'ANSICHT: 3D' : 'ANSICHT: 2D',
      { inert, size: 3.4, color: store.view3d ? '#1f9e9a' : '#4a4f63' })) {
      store.view3d = !store.view3d;
      if (store.view3d && !V3.ok && !V3.tried) init3d();
      if (store.view3d && !V3.ok) { store.view3d = false; toast('3D GEHT AUF DIESEM GERÄT NICHT'); }
      else toast(store.view3d ? '3D BEIM FAHREN' : 'KLASSISCH 2D');
      saveStore(); play(SND_TICK);
    }
    if (button(W - IR - 37, 18, 33, 9, store.real ? 'PHYSIK: REAL' : 'PHYSIK: ARCADE',
      { inert, size: 3.4, color: store.real ? '#2e7d5b' : '#6a4fa0' })) {
      store.real = !store.real;
      saveStore();
      toast(store.real ? 'REALISTISCHE PHYSIK' : 'ARCADE-PHYSIK (WIE PYBADGE)');
      play(SND_TICK);
    }
    if (button(W - IR - 17, 3, 13, 13, store.sound ? 'TON' : 'AUS', { inert, size: 4.2, color: store.sound ? '#2f4a8f' : '#6a3340' })) {
      store.sound = !store.sound;
      saveStore();
      toast(store.sound ? 'TON AN' : 'TON AUS');
      play(SND_TICK);
    }
    // Scooter-Name
    const ny = max(4, GY - 88);
    let ns = 7, nw = max(64, textWidth(mdl.name, ns) + 10);
    let nx = cx - nw / 2;                       // auf schmalen Bildschirmen neben die Rekorde schieben ...
    if (nx < recRight + 3) {
      const room = W - IR - 4 - (recRight + 3);
      if (nw > room) { ns = 7 * (room - 10) / (nw - 10); nw = room; }      // ... und wenn nötig kleiner schreiben
      nx = min(recRight + 3, W - IR - 4 - nw);
    }
    const ncx = nx + nw / 2;
    ctx.fillStyle = 'rgba(16,24,58,0.72)'; rrect(nx, ny + 15, nw, 17, 3); ctx.fill();
    text(mdl.name, ncx, ny + 17 + (7 - ns) / 2, ns, '#ffffff', 1);
    for (const [b, t] of [[false, 'E-SCOOTER'], [true, 'E-BIKES']]) {                  // Scooter oder E-Bikes
      const an = !!mdl.bike === b;
      if (button(ncx - 29.5 + (b ? 30 : 0), ny + 5, 29, 8.6, t, { inert, size: 4, color: an ? BIKE_AN : '#33406e' }) && !an) setArt(b);
    }
    const zu = sperre(i) < Infinity ? '  (GESPERRT)' : '';
    if (owned) text('TOP ' + shownTop(i) + ' KM/H' + zu, ncx, ny + 25.5, 4.4, '#ffe27a', 1);
    else coins(mdl.price, ncx, ny + 25.5, 4.6, 1, '#ffe27a');
    // Pfeile links und rechts vom Scooter
    if (button(cx - 56, GY - 32, 14, 20, '<', { inert, size: 8 })) setScooter(-1);
    if (button(cx + 42, GY - 32, 14, 20, '>', { inert, size: 8 })) setScooter(1);
    if (G.toast && !inert) text(G.toast, cx, GY + 3.5, 5.6, '#ffffff', 1);
    else { const L = artVon(mdl.bike); text((L.indexOf(i) + 1) + ' / ' + L.length, cx, GY + 5, 4, 'rgba(255,255,255,0.8)', 1); }
    // unten: Farbe, Tuning, Start
    const by = H - 17, bh = 13;
    const sw = 40 + clamp((W - 160) * 0.3, 0, 24), sx = W - IR - 6 - sw, fx = IL + 6;
    const farbe = fx + 71 + 74 <= sx;           // schnelle Farbwahl, wenn Platz ist (sonst in CUSTOM)
    if (farbe) {
      if (button(fx, by, 11, bh, '<', { inert })) setColor(-1);
      ctx.fillStyle = 'rgba(16,24,58,0.72)'; rrect(fx + 12.5, by, 43, bh, 3); ctx.fill();
      text('FARBE', fx + 34, by + 1.3, 3.4, '#9fb4e8', 1, false);
      text(COLORS[store.color[i]][0], fx + 34, by + 5.6, 4.6, luma(G.body) < 70 ? '#c9ced6' : hex(G.body), 1);
      if (button(fx + 57, by, 11, bh, '>', { inert })) setColor(1);
    }
    const bx0 = farbe ? fx + 71 : fx, cxb = (bx0 + sx - 3) / 2;
    if (button(cxb - 35.5, by, 34, bh, 'CUSTOM', { inert, color: '#1f9e9a', size: 5.6 })) {
      G.custom = true; G.ctab = 0; G.crow = 0; play(SND_TICK);
    }
    const tx = cxb + 1.5;
    if (button(tx, by, 34, bh, 'TUNING', { inert, off: !owned, color: '#8a4fd6', size: 5.6 })) {
      if (owned) { G.tuning = true; play(SND_TICK); } else toast('ERST KAUFEN');
    }
    if (owned) {
      if (button(sx, by, sw, bh, 'START', { inert, color: '#2e9e48', size: 7 })) startGame();
    } else if (button(sx, by, sw, bh, '', { inert, price: mdl.price, color: '#d08a1f', off: store.coins < mdl.price, size: 6 })) {
      startOrBuy();
    }
    if (!owned) text('KAUFEN', sx + sw / 2, by - 6, 4.2, '#ffe27a', 1);
    if (G.tuning) {
      if (G.hack) {                             // Laptop offen: das Tuning dahinter reagiert nicht
        const t0 = taps; taps = [];
        drawTuning();
        taps = t0;
        drawHack();
      } else drawTuning();
    }
  }

  // ------------------------------------------------------------------
  // SOFTWARE HACK: ein Laptop hängt am Scooter. Auf dem Bildschirm tauchen
  // grüne Knöpfe auf, die man rechtzeitig antippen muss. Rote ALARM-Knöpfe
  // darf man nicht antippen. 3 Fehler = Verbindung weg. Jede Stufe ist schwerer.
  // ------------------------------------------------------------------
  const HACK_STEPS = ['FIRMWARE AUSLESEN', 'TEMPO-SPERRE ENTFERNEN', 'NEU FLASHEN'];
  const HACK_WORDS = ['0x7F', 'ROOT', 'SUDO', 'KEY', 'BYPASS', 'PATCH', '0xA3', 'ECU', 'UNLOCK', 'CHMOD', '0x1C', 'DUMP'];
  const HACK_LINES = ['> connect ble://scooter', '> read fw 0x08000000', '> crc32 OK', '> find speed_limit',
    '> limit = 0x19 (25)', '> patch 0x2F4C', '> mov r3, #0xFF', '> verify ...', '> erase sector 4', '> write ok',
    '> reboot esc', '> unlock motor', '> pwr_max *= 1.15', '> checksum fix', '> handshake ok'];
  function startHack() {
    const lv = store.tune[store.scooter][HACK];
    G.hack = { lv, step: 0, hits: 0, need: 5 + min(lv, 6), err: 0, maxErr: 3, t: 0, spawn: 0.4,
      targets: [], fx: [], lines: [], lineT: 0, state: 'run', flash: 0, endT: 0 };
    play(SND_START);
  }
  function hackLayout() {
    // Laptop mitten auf dem Bildschirm: Deckel mit Bildschirm, darunter die Tastatur
    const lw = min(W - IL - IR - 10, 190), lh = min(H - 8, 112);
    const lx = (W - lw) / 2, ly = (H - lh) / 2 - 2, sh = lh * 0.76;
    return { lx, ly, lw, lh, sx: lx + 6, sy: ly + 5, sw: lw - 12, sh: sh - 9 };
  }
  function hackLife(H_) { return max(0.6, 1.55 - 0.18 * H_.step - 0.06 * H_.lv); }
  function updateHack(dt) {
    const H_ = G.hack;
    if (!H_) return;
    if (pressed & BTN_START) { G.hack = null; play(SND_OFF); return; }    // Enter = abbrechen
    H_.t += dt;
    H_.flash = max(0, H_.flash - dt);
    for (const f of H_.fx) f.t += dt;
    H_.fx = H_.fx.filter(f => f.t < 0.5);
    H_.lineT -= dt;                             // Code läuft durch
    if (H_.lineT <= 0) {
      H_.lineT = H_.state === 'run' ? 0.18 : 0.5;
      H_.lines.push(HACK_LINES[floor(random() * HACK_LINES.length)] + (random() < 0.4 ? ' ' + floor(random() * 65536).toString(16).toUpperCase() : ''));
      if (H_.lines.length > 40) H_.lines.shift();
    }
    if (H_.state !== 'run') { H_.endT += dt; return; }
    const L = hackLayout(), life = hackLife(H_);
    for (const t of H_.targets) t.age += dt;
    for (const t of H_.targets) if (t.age >= t.life && !t.bad) hackError('ZU LANGSAM!');      // verpasst
    H_.targets = H_.targets.filter(t => t.age < t.life);
    if (!G.hack || H_.state !== 'run') return;
    H_.spawn -= dt;
    const most = H_.step >= 1 ? 3 : 2;
    if (H_.spawn <= 0 && H_.targets.length < most) {
      H_.spawn = 0.35 + random() * 0.4 - 0.04 * min(H_.lv, 5);
      const bad = H_.step >= 1 && random() < 0.22 + 0.03 * min(H_.lv, 6);   // ab Schritt 2: rote Fallen
      const r = 7.5;
      for (let tries = 0; tries < 20; tries++) {                // Platz suchen, nicht über anderen Knöpfen
        const x = L.sx + r + 2 + random() * (L.sw - 2 * r - 4), y = L.sy + 14 + r + random() * (L.sh - 2 * r - 18);
        if (H_.targets.every(o => Math.hypot(o.x - x, o.y - y) > 2 * r + 3)) {
          H_.targets.push({ x, y, r, age: 0, life: bad ? life * 1.4 : life, bad,
            word: bad ? 'ALARM' : HACK_WORDS[floor(random() * HACK_WORDS.length)] });
          break;
        }
      }
    }
  }
  function hackError(why) {
    const H_ = G.hack;
    H_.err++;
    H_.flash = 0.35;
    play(SND_OFF);
    buzz(80);
    toast(why);
    if (H_.err >= H_.maxErr) { H_.state = 'fail'; H_.endT = 0; H_.targets = []; play(SND_CRASH); }
  }
  function hackHit(t) {
    const H_ = G.hack;
    H_.fx.push({ x: t.x, y: t.y, t: 0 });
    H_.hits++;
    play(SND_TICK);
    if (H_.hits >= H_.need) {                   // Schritt geschafft
      H_.step++;
      H_.hits = 0;
      H_.targets = [];
      H_.spawn = 0.7;
      if (H_.step >= HACK_STEPS.length) {       // alles geschafft: Hack ist drauf
        H_.state = 'win'; H_.endT = 0;
        const i = store.scooter;
        store.tune[i][HACK] = H_.lv + 1;
        applyTuning();
        saveStore();
        play(SND_RECORD);
        buzz(120);
      } else play(SND_READY);
    }
  }
  function drawHack() {
    const H_ = G.hack, L = hackLayout(), { lx, ly, lw, lh, sx, sy, sw, sh } = L, t = H_.t;
    ctx.fillStyle = 'rgba(4,6,12,0.7)'; ctx.fillRect(0, 0, W, H);
    // Laptop: Tastatur unten (schräg), Deckel oben
    const ky = ly + lh * 0.76;
    poly([[lx - 4, ly + lh], [lx + lw + 4, ly + lh], [lx + lw - 4, ky], [lx + 4, ky]], '#3a3d48');
    ctx.fillStyle = '#2a2c35';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 14; c++) {
      const f = (r + 0.5) / 3, kx = lx + 8 - f * 6 + c * (lw - 16 + f * 12) / 14;
      ctx.fillRect(kx, ky + 2 + r * (lh - lh * 0.76 - 6) / 3, (lw - 18) / 14 - 1.2, (lh - lh * 0.76 - 8) / 3);
    }
    ctx.fillStyle = '#1c1e26'; rrect(lx, ly, lw, ky - ly + 1, 3); ctx.fill();      // Deckel
    ctx.strokeStyle = '#4a4e5c'; ctx.lineWidth = 0.6; rrect(lx, ly, lw, ky - ly + 1, 3); ctx.stroke();
    circ([lx + lw / 2, ly + 2.4], 0.6, H_.state === 'run' ? '#3cff6a' : '#555');           // Kamera-Licht
    // Bildschirm
    ctx.save();
    rrect(sx, sy, sw, sh, 1.5); ctx.clip();
    ctx.fillStyle = H_.flash > 0 ? 'rgb(' + floor(60 * H_.flash / 0.35 + 6) + ',6,10)' : '#050a07';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.font = '700 3.1px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const rows = floor((sh - 4) / 3.8);
    H_.lines.slice(-rows).forEach((ln, k) => {                   // Code im Hintergrund
      ctx.fillStyle = 'rgba(60,255,120,' + (0.12 + 0.2 * k / rows) + ')';
      ctx.fillText(ln, sx + 2, sy + 2 + k * 3.8);
    });
    for (let y = sy; y < sy + sh; y += 1.2) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(sx, y, sw, 0.4); }   // Bildschirm-Linien
    // Kopfzeile
    ctx.fillStyle = 'rgba(5,20,10,0.92)'; ctx.fillRect(sx, sy, sw, 12);
    const mono = (str, x, y, size, col, al) => {
      ctx.font = '800 ' + size + 'px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = al === 1 ? 'center' : al === 2 ? 'right' : 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = col; ctx.fillText(str, x, y);
    };
    mono('ESC-HACK v' + (3 + H_.lv) + '.0  //  ' + SCOOTERS[store.scooter].name, sx + 2, sy + 1.3, 3.2, '#3cff6a');
    if (H_.state === 'run') {
      mono((H_.step + 1) + '/3 ' + HACK_STEPS[H_.step] + (floor(t * 3) & 1 ? '_' : ''), sx + 2, sy + 6, 3.6, '#c8ffd6');
      for (let k = 0; k < H_.maxErr; k++)                    // Fehler: rote Punkte
        circ([sx + sw - 16 + k * 4.5, sy + 4], 1.4, k < H_.err ? '#ff3b3b' : '#1f3a26');
      const bx = sx + sw - 44, bw = 24;                        // Fortschritt
      ctx.fillStyle = '#123a1e'; ctx.fillRect(bx, sy + 7, bw, 3);
      ctx.fillStyle = '#3cff6a'; ctx.fillRect(bx, sy + 7, bw * H_.hits / H_.need, 3);
      // Knöpfe: grün antippen, rot (ALARM) nicht. Der Ring zeigt, wie lange er noch da ist.
      for (const tg of H_.targets) {
        const f = tg.age / tg.life, pop = min(1, tg.age * 8), r = tg.r * (0.6 + 0.4 * pop);
        const c1 = tg.bad ? '#ff3b3b' : '#3cff6a', c2 = tg.bad ? '#3a0c0c' : '#0c3a1a';
        ctx.globalAlpha = 0.35; circ([tg.x, tg.y], r + 2.2, c1); ctx.globalAlpha = 1;
        circ([tg.x, tg.y], r, c2);
        ctx.strokeStyle = c1; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, r - 0.4, -PI / 2, -PI / 2 + 2 * PI * (1 - f)); ctx.stroke();
        mono(tg.word, tg.x, tg.y - 1.9, tg.word.length > 4 ? 3 : 3.6, c1, 1);
      }
      for (const fx of H_.fx) {                                // Treffer: Ring geht auf
        ctx.globalAlpha = 1 - fx.t / 0.5; ctx.strokeStyle = '#c8ffd6'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, 6 + fx.t * 24, 0, 2 * PI); ctx.stroke(); ctx.globalAlpha = 1;
      }
    } else if (H_.state === 'win') {
      const k = min(1, H_.endT * 3);
      mono('HACK ERFOLGREICH', sx + sw / 2, sy + sh * 0.3, 8 * (0.7 + 0.3 * k), '#3cff6a', 1);
      mono('STUFE ' + (H_.lv + 1) + ': +12 KM/H, +15% LEISTUNG', sx + sw / 2, sy + sh * 0.3 + 11, 4.4, '#c8ffd6', 1);
      mono('TOP JETZT ' + shownTop(store.scooter) + ' KM/H', sx + sw / 2, sy + sh * 0.3 + 18, 4.4, '#ffe27a', 1);
    } else {
      mono('VERBINDUNG GETRENNT', sx + sw / 2, sy + sh * 0.3, 7, '#ff3b3b', 1);
      mono('3 FEHLER - DER SCOOTER HAT DICH BEMERKT', sx + sw / 2, sy + sh * 0.3 + 10, 3.6, '#ffb0b0', 1);
    }
    ctx.restore();
    // Eingabe: Treffer auf dem Bildschirm
    if (H_.state === 'run') {
      for (const p of taps) {
        if (p.x < sx || p.x > sx + sw || p.y < sy + 12 || p.y > sy + sh) continue;   // nur auf dem Bildschirm
        let best = null, bd = 1e9;
        for (const tg of H_.targets) { const d = Math.hypot(p.x - tg.x, p.y - tg.y); if (d < tg.r + 3 && d < bd) { bd = d; best = tg; } }
        if (!best) continue;                    // daneben getippt: nichts passiert
        H_.targets.splice(H_.targets.indexOf(best), 1);
        if (best.bad) hackError('ALARM AUSGELÖST!'); else hackHit(best);
        if (!G.hack || H_.state !== 'run') break;
      }
      if (button(lx + lw - 15, ly + lh * 0.76 - 10.5, 12, 8, 'X', { size: 4.6, color: '#6a3340' })) { G.hack = null; play(SND_OFF); }
    } else if (H_.endT > 0.6) {
      const by = ly + lh * 0.76 - 22;
      if (H_.state === 'fail' && button(lx + lw / 2 - 42, by, 40, 12, 'NOCHMAL', { size: 5, color: '#127a3a' })) { startHack(); return; }
      if (button(H_.state === 'fail' ? lx + lw / 2 + 2 : lx + lw / 2 - 20, by, 40, 12, H_.state === 'fail' ? 'ABBRECHEN' : 'FERTIG',
        { size: 5, color: H_.state === 'fail' ? '#6a3340' : '#2f4a8f' })) G.hack = null;
    }
  }

  function drawWorkshop(i, px, py, pw, ph) {
    // WERKSTATT: links einstellen, rechts die Zeichnung, unten bauen
    const akku = G.ttab === 1, sc = SCOOTERS[i], count = store.tune[i][DUAL] ? 2 : 1;
    if (!G.wd || G.wd.i !== i) G.wd = { i, pack: packOf(i).slice(), motor: motorOf(i).slice() };
    const pk = G.wd.pack, mo = G.wd.motor, lw = pw * 0.56, x0 = px + 4, y0 = py + 20, rh = 10.4;
    const rows = akku ? [
      ['ZELLEN', CELLS[pk[0]][0], d => { pk[0] = (pk[0] + d + CELLS.length) % CELLS.length; }],
      ['SERIELL', pk[1] + 'S = ' + Math.round(CELL_V * pk[1]) + ' V', d => { pk[1] = clamp(pk[1] + d, serien(i)[0], serien(i)[1]); }],
      ['PARALLEL', pk[2] + 'P', d => { pk[2] = clamp(pk[2] + d, P_RANGE[0], P_RANGE[1]); }],
    ] : ['STATOR', 'WICKLUNG', 'MAGNETE', 'KÜHLUNG'].map((name, k) =>
      [name, MOTOR_PARTS[k][mo[k]][0], d => { mo[k] = (mo[k] + d + MOTOR_PARTS[k].length) % MOTOR_PARTS[k].length; }]);
    rows.forEach(([name, val, change], r) => {
      const y = y0 + r * rh;
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; rrect(x0, y, lw, rh - 1.2, 2); ctx.fill();
      text(name, x0 + 3, y + (rh - 1.2 - 3.4) / 2, 3.4, '#9fb4e8', 0, false);
      if (button(x0 + lw - 50, y + 0.8, 8, rh - 2.8, akku && r ? '-' : '<', { size: 4.6 })) { change(-1); play(SND_TICK); }
      if (button(x0 + lw - 9, y + 0.8, 8, rh - 2.8, akku && r ? '+' : '>', { size: 4.6 })) { change(1); play(SND_TICK); }
      text(val, x0 + lw - 29.5, y + (rh - 1.2 - 3.8) / 2, 3.8, '#ffffff', 1, false);
    });
    // Zahlen zum Umbau
    const b = packInfo(pk), m = motorInfo(mo, count, sc.mf), b0 = packInfo(sc.pack), m0 = motorInfo(sc.motor, count, sc.mf);
    const tooBig = akku && b.n > sc.cells;
    let sy = y0 + rows.length * rh + 1.5;
    const line = (str, col) => { text(str, x0 + 2, sy, 3.3, col || '#c8d4f0', 0, false); sy += 4.6; };
    if (akku) {
      line(Math.round(b.V) + ' V  ·  ' + b.Ah.toFixed(0) + ' AH  ·  ' + Math.round(b.Wh) + ' WH');
      line('MAX ' + Math.round(b.A) + ' A  ·  ' + b.kg.toFixed(1) + ' KG  ·  ' + b.n + ' ZELLEN');
      if (tooBig) line('PASST NICHT ' + (sc.fach || 'INS TRITTBRETT') + '! MAX ' + sc.cells + ' ZELLEN', '#ff6a5c');
    } else {
      line(Math.round(m.W) + ' W' + (count > 1 ? ' (2 MOTOREN)' : '') + '  ·  ' + m.kg.toFixed(1) + ' KG');
      line('DREHMOMENT ×' + (m.T / m0.T).toFixed(2) + '  ·  DREHZAHL ×' + (m.rpm / m0.rpm).toFixed(2));
    }
    // Zeichnung rechts
    const bx = x0 + lw + 4, bw = px + pw - 4 - bx, bh = 44, by_ = y0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; rrect(bx, by_, bw, bh, 2.5); ctx.fill();
    if (akku) {
      // Akku-Pack: S Reihen × P Zellen, Nickelstreifen, BMS
      const bl = Math.ceil(pk[1] / 30), nr = Math.ceil(pk[1] / bl), nc = pk[2] * bl;      // viele Reihen: in Blöcken nebeneinander
      const cs = min((bw - 8) / nc, (bh - 10) / nr, 5), gw = cs * nc, gh = cs * nr;
      const gx = bx + (bw - gw) / 2, gy = by_ + 3 + (bh - 10 - gh) / 2, col = CELLS[pk[0]][5];
      ctx.fillStyle = '#2a2d38'; rrect(gx - 1.2, gy - 1.2, gw + 2.4, gh + 2.4, 1); ctx.fill();
      for (let r = 0; r < nr; r++) {
        for (let c = 0; c < nc; c++) if (floor(c / pk[2]) * nr + r < pk[1]) circ([gx + (c + 0.5) * cs, gy + (r + 0.5) * cs], cs * 0.42, col);
        ctx.fillStyle = 'rgba(210,215,225,0.55)'; ctx.fillRect(gx, gy + (r + 0.5) * cs - cs * 0.08, gw, cs * 0.16);
      }
      if (tooBig) { ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 0.8; rrect(gx - 1.6, gy - 1.6, gw + 3.2, gh + 3.2, 1); ctx.stroke(); }
      ctx.fillStyle = '#1f9e9a'; rrect(bx + bw / 2 - 7, by_ + bh - 6.5, 14, 4.5, 1); ctx.fill();
      text('BMS', bx + bw / 2, by_ + bh - 6.2, 3, '#ffffff', 1, false);
      text('+', gx - 3.6, gy - 1.5, 3.6, '#ff6a5c', 1, false);
      text('-', gx - 3.6, gy + gh - 3.5, 3.6, '#9fb4e8', 1, false);
    } else {
      // Nabenmotor im Schnitt: Gehäuse, Magnete (drehen), Stator mit Kupferwicklung, Kühlung
      const cx = bx + bw / 2, cy = by_ + bh / 2, R = min(bw, bh) / 2 - 2, rot = G.t * 1.6;
      circ([cx, cy], R, '#30333d');
      if (mo[3] === 1) { ctx.globalAlpha = 0.55; circ([cx, cy], R - 1.2, '#0b0c10'); ctx.globalAlpha = 1; }   // Ferrofluid
      const nm = 16 + 4 * mo[0];
      for (let k = 0; k < nm; k++) {             // Magnete, abwechselnd Nord/Süd
        const a = rot + k * 2 * PI / nm;
        seg([cx + cos(a) * (R - 2.6), cy + sin(a) * (R - 2.6)], [cx + cos(a) * (R - 1.2), cy + sin(a) * (R - 1.2)],
          1.6 + 0.4 * mo[2], k & 1 ? '#e8322b' : '#2f7de1');
      }
      const rs = R - 4.2, teeth = 12 + 3 * mo[0], wire = mo[1] === 0 ? 1.7 : mo[1] === 1 ? 1.3 : 0.9;
      circ([cx, cy], rs, '#7c838f');
      for (let k = 0; k < teeth; k++) {          // Stator-Zähne mit Kupfer
        const a = k * 2 * PI / teeth;
        seg([cx + cos(a) * rs * 0.45, cy + sin(a) * rs * 0.45], [cx + cos(a) * rs * 0.95, cy + sin(a) * rs * 0.95], wire, '#c87533');
      }
      circ([cx, cy], rs * 0.42, '#5b606c');
      if (mo[3] === 2) for (let k = 0; k < 5; k++) {    // Lüfter
        const a = -G.t * 9 + k * 2 * PI / 5;
        seg([cx, cy], [cx + cos(a) * rs * 0.38, cy + sin(a) * rs * 0.38], 1.1, '#d6dae0');
      }
      circ([cx, cy], 1.2, '#d6dae0');
      text(STATORS[mo[0]][0] + (count > 1 ? '  ×2' : ''), bx + 2, by_ + 1.5, 3.2, '#9fb4e8', 0, false);
    }
    // Was bringt's? (im Vergleich zur Serie)
    const f = wsFactors(i, akku ? pk : packOf(i), akku ? motorOf(i) : mo), ey = by_ + bh + 2;
    const fx = (label, v, good, k) => text(label + ' ' + v, bx + 1, ey + k * 4.4, 3.3, good ? '#7dffa0' : '#ff9d8f', 0, false);
    fx('TEMPO ×', f.spd.toFixed(2), f.spd >= 1, 0);
    fx('LEISTUNG ×', f.pow.toFixed(2), f.pow >= 1, 1);
    fx('KRAFT ×', f.force.toFixed(2), f.force >= 1, 2);
    fx('GEWICHT', (f.dm >= 0 ? '+' : '') + f.dm.toFixed(1) + ' KG', f.dm <= 0, 3);
    // unten: Serie, Preis und bauen
    const cur = akku ? packOf(i) : motorOf(i), draft = akku ? pk : mo, stock = akku ? sc.pack : sc.motor;
    const same = sameArr(cur, draft), isStock = sameArr(draft, stock), price = isStock ? 0 : (akku ? b.price : m.price);
    const yb = py + ph - 16;
    if (button(px + 6, yb, 30, 12, 'SERIE', { size: 4.6, color: '#4a4f63' })) {
      if (akku) G.wd.pack = sc.pack.slice(); else G.wd.motor = sc.motor.slice();
      play(SND_TICK);
    }
    text(akku ? 'AKKU' : 'MOTOR', px + 40, yb + 0.8, 3.4, '#9fb4e8', 0, false);
    text(same ? 'IST EINGEBAUT' : isStock ? 'ZURÜCK ZUR SERIE: GRATIS' : 'NEU BAUEN', px + 40, yb + 5.6, 4, '#ffffff', 0, false);
    if (same || tooBig) button(px + pw - 54, yb, 47, 12, same ? 'EINGEBAUT' : 'ZU GROSS', { off: true, size: 4.6 });
    else if (button(px + pw - 54, yb, 47, 12, '', { price, size: 5, color: '#2e9e48', off: store.coins < price })) {
      if (store.coins < price) { toast('ZU WENIG MÜNZEN'); play(SND_OFF); }
      else {
        store.coins -= price;
        if (akku) store.packs[i] = isStock ? null : pk.slice(); else store.motors[i] = isStock ? null : mo.slice();
        applyTuning(); saveStore();
        toast(akku ? 'AKKU EINGEBAUT!' : 'MOTOR EINGEBAUT!');
        play(SND_BUY);
      }
    }
    if (G.toast) text(G.toast, px + pw / 2, py + ph - 24, 4.4, '#ffe27a', 1);
  }

  function drawTuning() {
    const i = store.scooter, mdl = SCOOTERS[i];
    ctx.fillStyle = 'rgba(8,10,24,0.6)'; ctx.fillRect(0, 0, W, H);
    const pw = min(W - IL - IR - 8, 176), px = (W - pw) / 2, py = max(4, (H - 112) / 2), ph = 112;
    ctx.fillStyle = '#18244a'; rrect(px, py, pw, ph, 4); ctx.fill();
    ctx.strokeStyle = '#4c66b8'; ctx.lineWidth = 0.8; rrect(px, py, pw, ph, 4); ctx.stroke();
    text('TUNING', px + 6, py + 4, 8, '#ffd23f', 0, '#8c3b2e');
    text(mdl.name, px + 6, py + 13.5, 4, '#9fb4e8', 0, false);
    coins(store.coins, px + pw - 22, py + 6, 6, 2);
    if (button(px + pw - 17, py + 3, 13, 13, 'X', { size: 6.5, color: '#6a3340' }) || !tapped(px, py, pw, ph) && taps.length) {
      G.tuning = false;
      return;
    }
    const tw = min(22, (pw - 96) / 3);           // Reiter: Teile kaufen, Akku bauen, Motor bauen
    ['TEILE', 'AKKU', 'MOTOR'].forEach((name, k) => {
      if (button(px + 44 + k * (tw + 1.5), py + 3.5, tw, 9, name, { size: 3.6, color: G.ttab === k ? '#8a4fd6' : '#33406e' }) && G.ttab !== k) {
        G.ttab = k; G.wd = null; play(SND_TICK);
      }
    });
    if (G.ttab) { drawWorkshop(i, px, py, pw, ph); return; }
    const teileL = teileVon(i), rh = min(12.6, 75.6 / teileL.length), q = rh / 12.6, bh = 9.2 * q;      // Zeilen: beim E-Bike eine mehr
    teileL.forEach((k, r) => {
      const y = py + 20 + r * rh, lv = store.tune[i][k], n = levels(k), bt = mdl.bike && k !== HACK ? (k === CHIP ? mdl.sperre : BIKE_TEILE[k](mdl)) : null;
      const stock = (k === DUAL && mdl.dual) || (k === CHIP && !mdl.limit && !mdl.alpha), p = bt ? { name: bt[0], info: () => bt[1] } : PARTS[k];
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; rrect(px + 4, y, pw - 8, rh - 1, 2.5); ctx.fill();
      text(p.name, px + 8, y + 0.9 * q, 4.8 * q, '#ffffff', 0);
      if (k === HACK) {                                   // Software-Hack: am Laptop, ohne Limit
        text(lv ? 'STUFE ' + lv + '. NOCHMAL = +12 KM/H UND +15% LEISTUNG' : 'TEMPO-SPERRE KNACKEN: +12 KM/H (MIT LAPTOP)',
          px + 8, y + 7.2 * q, 3.2, '#7dffa0', 0, false);
        if (lv) text('LV ' + lv, px + pw - 52, y + 3 * q, 4.4, '#7dffa0', 2, false);
        if (button(px + pw - 46, y + 1.2 * q, 39, bh, lv ? 'NOCHMAL' : 'HACKEN', { size: 4.8 * q, color: '#127a3a' })) startHack();
        return;
      }
      text(stock && !mdl.bike ? 'HAT ER SCHON AB WERK' : p.info(mdl.gain), px + 8, y + 7.2 * q, mdl.bike ? 2.9 : 3.2, k === CHIP && sperre(i) < Infinity ? '#ffb46a' : '#9fb4e8', 0, false);
      for (let s = 0; s < n; s++) {                       // Stufen-Anzeige
        ctx.fillStyle = s < lv ? '#3ccb5a' : '#33406e';
        rrect(px + pw - 74 + (s + PART_LEVELS - n) * 8, y + 2.8 * q, 6 * q, 6 * q, 1.4); ctx.fill();
      }
      if (lv >= n || stock) {
        button(px + pw - 46, y + 1.2 * q, 39, bh, stock ? 'SERIE' : k === DUAL || (k === CHIP && mdl.alpha) ? 'DRIN' : k === CHIP ? 'OFFEN' : 'MAX', { off: true, size: 5 * q });
      } else {
        const price = partPrice(i, lv, k);
        if (button(px + pw - 46, y + 1.2 * q, 39, bh, '', { price, size: 5 * q, color: '#2e9e48', off: store.coins < price })) buyPart(k);
      }
    });
    const y = py + 20 + 75.6 + 2;
    text('TOP ' + shownTop(i) + ' KM/H', px + 8, y + 2.5, 7, '#ffe27a', 0);
    if (sperre(i) < Infinity) text('GESPERRT, OFFEN ' + topSpeed(i, true), px + 12 + textWidth('TOP ' + shownTop(i) + ' KM/H', 7), y + 4.6, 3.6, '#ffb46a', 0, false);
    if (button(px + pw - 54, y, 47, 13, 'FERTIG', { color: '#2f4a8f', size: 6 })) G.tuning = false;
    if (G.toast) text(G.toast, W / 2, py + ph - 9, 5, '#ff9d8f', 1);
  }

  // ---------------- Zeichnen ----------------
  function drawPads() {
    for (const b of pads) {
      const off = G.arms === 2 && (b.bit & (BTN_A | BTN_B)) !== 0;      // No-Hander: GAS und BREMSE gehen nicht
      const on = (touchHeld & b.bit) === b.bit && !off;
      ctx.globalAlpha = on ? 0.75 : off ? 0.12 : 0.34;
      circ([b.x, b.y], b.r, on ? b.c : '#10121c');
      ctx.globalAlpha = on ? 1 : off ? 0.25 : 0.8;
      ctx.strokeStyle = b.c; ctx.lineWidth = b.t ? 1.1 : 0.7;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 0.5, 0, 2 * PI); ctx.stroke();
      if (b.t) text(b.t, b.x, b.y - (b.r > 12 ? 3.2 : b.r > 8 ? 2.0 : 1.6), b.r > 12 ? 6.2 : b.r > 8 ? 3.5 : 2.9,
        on ? '#101018' : '#ffffff', 1, false);
      if (b.t2) text(b.t2, b.x, b.y + 2.4, 1.9, on ? '#101018' : '#ffe27a', 1, false);
      ctx.globalAlpha = 1;
    }
  }

  function drawMeter(x, y, ang, bal, crashDeg, scr) {
    // Winkelanzeige: grün = sicher, gelb = Gleichgewicht, rot = Absturzgefahr
    const w = 84, k = w / crashDeg;
    ctx.fillStyle = '#101018'; rrect(x - 1, y - 1, w + 2, 7, 2); ctx.fill();
    ctx.fillStyle = '#3ccb5a'; ctx.fillRect(x, y, (bal - 12) * k, 5);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + (bal - 12) * k, y, 17 * k, 5);
    ctx.fillStyle = '#e84a3c'; ctx.fillRect(x + (bal + 5) * k, y, w - (bal + 5) * k, 5);
    if (scr) {                                  // E-Bike: weit hinten (orange) geht noch, bei SCRAPE schleift der Kotflügel
      ctx.fillStyle = '#ff9a2e'; ctx.fillRect(x + (bal + 5) * k, y, (scr - 0.5 - bal - 5) * k, 5);
      ctx.fillStyle = '#35c8ff'; ctx.fillRect(x + (scr - 0.5) * k, y, 5 * k, 5);
      text('SCRAPE', x + (scr + 2) * k, y + 8.2, 2.9, G.scrI > 0 ? '#ffffff' : '#7fd8ff', 1, false);
    }
    const mx = x + min(ang / rad(crashDeg), 1.0) * w;
    ctx.fillStyle = '#101018'; ctx.fillRect(mx - 1.6, y - 2.6, 3.2, 10.2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(mx - 0.7, y - 1.8, 1.4, 8.6);
  }

  function draw(dt) {
    const st = G.state, t = G.t, mdl = model(), menu = st === MENU;
    // 3D beim Fahren, im Startbildschirm und in der CUSTOM-Vorschau
    const use3d = store.view3d && !G.photo && (V3.ok || (!V3.tried && init3d()));
    if (V3.ok) V3.cv.style.display = use3d ? 'block' : 'none';
    if (use3d) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    let shx = 0, shy = 0;
    if (G.shakeT > 0) {                         // Wackeln beim Sturz
      G.shakeT -= dt;
      shx = randint(-2, 2); shy = randint(-1, 1);
      ctx.translate(shx * 0.5, shy * 0.5);
    }
    if (st !== PAUSE) {
      G.dist += G.dpx;
      G.rotF += G.dpx / mdl.r;
      G.rotR += G.dpx / mdl.r;
      if (mdl.kurbel) {                         // E-Mountainbike: beim Gasgeben tritt der Fahrer mit, sonst stehen die Pedale waagrecht
        if (mdl.pedal && st === PLAY && (held & BTN_A) && !(held & BTN_B) && G.arms < 2 && G.ps === 0 && !G.crouch && !G.knieAn) G.crank += dt * clamp(G.v / 0.9, 3, 9.8);
        else { const z = G.knieAn ? G.ks * PI / 2 : G.crouch ? PI / 2 : 0; G.crank += (Math.round((G.crank - z) / (2 * PI)) * 2 * PI + z - G.crank) * min(1, dt * 9); }      // (im Trick steht das Pedal vom Standbein oben)
      }
      if (G.markLen && !G.burn) { G.markX -= G.dpx; if (G.markX < -50) G.markLen = 0; }
      for (let i = G.marks.length - 1; i >= 0; i--) {
        G.marks[i].x -= G.dpx;
        if (G.marks[i].x < -5) G.marks.splice(i, 1);
      }
      updatePuffs(dt, G.dpx);
    }
    if (!use3d) drawWorld(G.dist, t);

    // Farbe (Regenbogen wechselt)
    const rgb = COLORS[store.color[store.scooter]][1];
    G.body = rgb < 0 ? rainbow(t * 0.4) : rgb;

    ctx.fillStyle = 'rgba(20,20,26,0.5)';         // Bremsspuren
    if (!use3d) for (const mk of G.marks) {
      if (mk.f & 2) ctx.fillRect(mk.x - mk.len, GY - 0.3, mk.len, 1.3);             // Hinterrad
      if (mk.f & 1) ctx.fillRect(mk.x - mk.len + mdl.wb, GY - 0.3, mk.len, 1.3);    // Vorderrad
    }
    if (G.markLen && !use3d) {                  // Reifenspur
      ctx.fillStyle = '#1e1e24';
      ctx.fillRect(G.markX - G.markLen, GY - 0.6, G.markLen, 2);
      if (car.dual)                               // Dual-Motor: zweite Spur vom Vorderrad
        ctx.fillRect(G.markX - G.markLen + mdl.wb, GY - 0.6, G.markLen, 2);
    }
    // Scooter und Fahrer
    const cl = menu && G.custom ? customLayout() : null, custom = cl !== null;
    const pcx = custom ? cl.pcx : 0, zoom = custom && !use3d ? cl.zoom : 1;
    let x = custom && !use3d ? pcx - mdl.wb / 2 : menu ? W / 2 - mdl.wb / 2 - 1 : RX, y = GY - mdl.r;
    if (zoom !== 1) {                           // CUSTOM: der Scooter steht größer in der Vorschau
      ctx.save();
      ctx.translate(pcx, GY); ctx.scale(zoom, zoom); ctx.translate(-pcx, -GY);
    }
    applyLook(t);
    if (G.ps > 0) {                             // Stoppie: die Vorderachse bleibt am Boden, das Heck geht hoch
      x += mdl.wb * (1 - cos(G.ps));
      y -= mdl.wb * sin(G.ps);
    }
    if (shx || shy) { x += shx; y += shy; }
    else if (G.burn && st === PLAY) x += floor(t * 30) & 1 ? 0.7 : 0;      // Burnout: der Scooter zittert
    const ang = min(max(G.th, G.ps), 1.5), lift = sin(ang);    // weicher Schatten, wird im Wheelie kürzer
    if (!use3d && st !== CRASH) glow(SPR.dark, x + mdl.wb / 2 * cos(ang) + 1, GY + 1, mdl.wb / 2 + mdl.r + 3 - 7 * lift, 2.6, 0.55);
    if (!use3d && st !== CRASH) glow(SPR.dark, G.ps > 0 ? x + mdl.wb * cos(ang) : x, GY + 0.6, mdl.r + 1.5, 1.6, 0.5);
    const ledI = store.mods[store.scooter][2], led = ledI ? pick(LEDS, ledI, t * 1.5) : null;
    if (led !== null && lift < 0.9 && !use3d && st !== CRASH) { // LED leuchtet auf die Straße
      ctx.globalCompositeOperation = 'lighter';
      glow(tintSprite(led), x + mdl.wb / 2 * cos(ang) + 1, GY + 0.8, mdl.wb / 2 + 8 - 8 * lift, 3.6, 0.8 * (1 - lift));
      ctx.globalCompositeOperation = 'source-over';
    }
    const dualOn = car.dual, wspin = G.v * PX_PER_M / mdl.r;
    G.riderX = use3d ? RX : x;
    const o = { model: mdl, col: G.body, rotF: G.rotF, rotR: G.rotR, dual: dualOn, light: true, led,
      spinR: G.burn ? 45 : wspin, spinF: G.burn && dualOn ? 45 : wspin,
      brake: (st === PLAY && (held & BTN_B) !== 0 && G.arms < 2) || st === CRASH };
    const wreck = st === CRASH ? G.rag : null;
    if (wreck) {                                // Sturz: siehe drawWreck / wreck3d
      o.th = 0; o.pose = 0; o.arms = 0; o.swing = null; o.lean = LEAN; o.rag = wreck;
    } else if (G.ps > 0) {                      // Stoppie: der Fahrer bleibt fast aufrecht und lehnt sich zurück
      o.th = -G.ps;
      o.pose = max(G.kn, 1.2);
      o.arms = G.arms; o.lean = S_LEAN; o.swing = null;
      o.tilt = clamp(-G.accS * 0.85, -9, 8) * 0.6 + 14;
    } else {
      o.th = G.th + G.b; if (car.scr && o.th > car.scr) o.th = car.scr + (o.th - car.scr) * 0.25;      // der Kotflügel biegt sich, statt in der Straße zu verschwinden
      o.pose = G.dip > 0 ? max(G.kn, sin(clamp(G.dip / 0.16, 0, 1) * PI)) : G.kn;
      o.arms = G.arms; o.lean = LEAN;
      o.swing = G.th > 0 ? clamp(G.ph + G.L.bein, -0.9, 1.3) : null;
      { const g = body(o.th, o.pose, LEAN, mdl); G.hy = (g.hip0 || g.hip)[1]; }
      // Der Fahrer geht mit: beim Gasgeben nach vorn, beim Bremsen nach hinten und leicht in die Knie
      o.tilt = clamp(-G.accS * 0.85, -9, 8) * (G.th > 0 ? 0.35 : 1);
      if (G.th === 0 && G.b < 0.01) o.pose = max(o.pose, clamp(-G.accS * 0.07, 0, 0.55));
      if (mdl.bike) { o.swing = null; if (G.th === 0) o.tilt -= 17 * clamp((G.v - 11) / 20, 0, 1); }     // E-Bike: Füße auf den Rasten, bei Tempo legt er sich flach
    }
    if (st !== CRASH) { o.one = G.one; o.clap = G.clap; o.feet = clamp(G.kn, 0, 1); }
    if (st === PLAY && (G.inWheelie || G.inStoppie)) {
      if (G.crouch) o.pose = min(2, o.pose + 0.18 * sin(t * 9));                                 // Knie federn
    }
    if (st === PLAY) G.look = o;                // der Sturz fängt mit genau dieser Haltung an
    if (menu && !custom && !store.owned[store.scooter]) ctx.globalAlpha = 0.6;
    o.custom = custom ? pcx / W : 0;
    if (use3d) try { render3d(o, (x - RX) / PX_PER_M, (GY - y) / PX_PER_M, dt); } catch (e) { V3.ok = false; V3.err = String(e && e.stack || e); V3.cv.style.display = 'none'; }   // geht 3D kaputt, läuft das Spiel in 2D weiter
    else if (wreck) drawWreck(wreck, o);
    else drawRider(x, y, o);
    ctx.globalAlpha = 1;
    if (zoom !== 1) ctx.restore();
    if (!use3d) drawPuffs();

    // Fahrtwind-Streifen bei hohem Tempo
    const n = st === PLAY && !use3d ? floor((G.v - 15.0) / 3.0) : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (let k = 0; k < 4; k++) {
      const l = G.lines[k];
      if (k < n) {
        l.x -= 900 * dt * (st === PAUSE ? 0 : 1);
        if (l.x < -22) { l.x = W + randint(0, 50); l.y = randint(24, floor(GY) - 14); }
        ctx.fillRect(l.x, l.y, 26, 0.45);
      } else {
        l.x = -99;
      }
    }
    if (G.boost) {                              // Boost: blauer Schein am Rand
      const g = ctx.createLinearGradient(0, 0, W * 0.35, 0);
      g.addColorStop(0, 'rgba(90,150,255,0.35)'); g.addColorStop(1, 'rgba(90,150,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W * 0.35, H);
    }
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!use3d) ctx.drawImage(lightCanvas, 0, 0);               // Sonnenlicht und dunklere Ränder
    ctx.setTransform(SC, 0, 0, SC, 0, 0);

    if (G.photo) return;                        // nur das Bild, ohne Anzeigen (für das App-Icon)
    if (menu) { drawMenu(); return; }

    // Anzeigen
    const cx = W / 2;
    if (G.inStoppie || G.smode) text('STOPPIE-REKORD ' + store.sbest.toFixed(1) + ' M', IL + 4, 4, 5, '#ffffff', 0);
    else text('REKORD ' + store.best.toFixed(1) + ' M', IL + 4, 4, 5, '#ffffff', 0);
    if (st !== PAUSE) updateFx(dt);
    coins(store.coins - (G.coinPend || 0), IL + 4, 11, 4.6, 0);
    text(Math.round(G.v * 3.6) + ' KM/H', W - IR - 20, 3.5, 8, '#ffffff', 2);
    if (car.kmh > (model().limit || model().kmh)) text('TUNING ' + car.kmh, W - IR - 20, 13, 3.8, '#c9a6ff', 2);
    if (st === PLAY || st === PAUSE) modeButtons(W - IR - 40, 19, st !== PLAY);
    if (st === PLAY || st === CRASH) {
      if (button(W - IR - 17, 3, 14, 14, 'II', { size: 6.5, color: 'rgba(24,36,74,0.8)', inert: st === CRASH }))
        setPause(true);
    }
    const wheelie = st === PLAY && G.inWheelie, stoppie = st === PLAY && G.inStoppie;
    if (wheelie && G.wd >= 0.3) {
      G.big = G.wd.toFixed(1) + ' M';
      const k = G.tk;
      G.sub = G.scrI > 0 ? 'FENDER SCRAPE' + (k ? ' + ' + (G.hs > 0.5 ? trick(7) : trick(k)) : '') + ' +' + floor(G.tp) : k ? (G.hs > 0.5 ? trick(7) : trick(k)) + ' +' + floor(G.tp) : G.wt.toFixed(1) + ' S';
    }
    if (stoppie && G.sd >= 0.3) {
      G.big = G.sd.toFixed(1) + ' M';
      const k = G.tk;
      G.sub = k ? 'STOPPIE ' + trick(k) + ' +' + floor(G.tp) : 'STOPPIE ' + G.st.toFixed(1) + ' S';
    }
    const bigc = st === CRASH ? '#ff6a5c' : G.boost ? '#7fb6ff' : G.recordT > 0 ? hex(rainbow(t * 3)) : '#ffffff';
    if (G.recordT > 0) G.recordT -= dt;
    if (G.big) text(G.big, cx, 9, 14, bigc, 1);
    if (G.sub) text(G.sub, cx, 25.5, 6.4, '#ffe27a', 1);
    const deg = a => a * 180 / PI;
    if (wheelie) drawMeter(cx - 42, 36, G.th, deg(G.balW), deg(G.crashW), car.scr && deg(car.scr));
    else if (stoppie) drawMeter(cx - 42, 36, G.ps, deg(G.balS), deg(G.crashS));
    else if (G.msg) text(G.msg, cx, 35, 6, '#ffffff', 1);
    if (G.toast) text(G.toast, cx, 46, 5.6, '#ffffff', 1);
    drawFx();

    if (st === PAUSE) {
      ctx.fillStyle = 'rgba(8,10,24,0.55)'; ctx.fillRect(0, 0, W, H);
      text('PAUSE', cx, H * 0.2, 16, '#ffffff', 1);
      if (button(cx - 62, H * 0.52, 58, 17, 'WEITER', { color: '#2e9e48', size: 7 })) setPause(false);
      if (button(cx + 4, H * 0.52, 58, 17, 'MENÜ', { size: 7 })) { saveStore(); gotoMenu(); }
      return;
    }
    if (usedTouch || pointers.size) drawPads();
    else if (st === PLAY && G.v === 0 && !G.burn)
      text('TASTEN: X = GAS   C = BREMSE   OBEN = WHEELIE   C + OBEN = STOPPIE   PFEILE = TRICKS', cx, H - 9, 4, 'rgba(255,255,255,0.85)', 1);
    if (st === CRASH && G.crashT > 1.0 && button(W - IR - 41, 20, 38, 12, 'MENÜ', { size: 5.6 })) gotoMenu();
  }

  function setPause(on) {
    if (on && G.state === PLAY) { G.state = PAUSE; taps = []; }
    else if (!on && G.state === PAUSE) { G.state = PLAY; G.bannerT = 0; }
  }

  // ==================================================================
  // 3D-ANSICHT (three.js). Gleiches Spiel, gleiche Physik: nur das Fahren wird in 3D gezeichnet.
  // Einheiten: Meter. x = Fahrtrichtung, y = oben, z = zur Kamera hin. Der Scooter fährt bei z = 0.
  // ==================================================================
  const V3 = { ok: false, tried: false, start: 58 + floor(random() * 6) * 150 + random() * 70 };   // start: irgendwo am Strand (die Gegenden stehen in miami.js)
  function col(c, v) {
    // Farbe setzen (sRGB -> linear, weil die 3D-Ausgabe mit Farbmanagement arbeitet)
    if (typeof v === 'number') c.setHex(v & 0xffffff); else c.set(v);
    c.convertSRGBToLinear();
    return c;
  }
  function init3d() {
    V3.tried = true;
    if (!window.THREE || !window.makeWelt) return false;
    try {
      const T = THREE;
      const cv = document.createElement('canvas');
      cv.addEventListener('webglcontextlost', e => {        // das Handy hat die Grafik im Hintergrund verworfen: in 2D weiter, die App lädt 3D neu
        e.preventDefault(); V3.ok = false; V3.err = 'Grafik verloren'; cv.style.display = 'none'; setPause(true); saveStore(); G.toast = '3D WEG - SPIEL NEU ÖFFNEN'; G.toastT = 4;
        if (window.Capacitor) cv.addEventListener('webglcontextrestored', () => location.reload());
      });
      cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;display:none;touch-action:none;';
      canvas.parentNode.insertBefore(cv, canvas);
      const r = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
      r.outputEncoding = T.LinearEncoding;              // Farben und Film-Look macht welt.js ganz am Schluss
      r.toneMapping = T.NoToneMapping;
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 16 / 9, 0.15, 4000);
      const W3 = window.makeWelt(T, r, scene);          // Himmel, Sonne, Landschaft, Häuser, Verkehr
      const mat = (c, o) => { const m = new T.MeshStandardMaterial(Object.assign({ roughness: 0.75, metalness: 0.05 }, o || {})); col(m.color, c); return m; };
      const hell = m => { m.blending = T.CustomBlending; m.blendSrc = T.SrcAlphaFactor; m.blendDst = T.OneFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; return m; };   // Licht dazuzählen (Alpha bleibt: dort steht, wo es nass ist)
      const basic = (c, k) => { const m = new T.MeshBasicMaterial(); col(m.color, c); m.color.multiplyScalar(k || 1); return m; };   // k > 1: strahlt
      const box = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(1, 1, 1, 24), ball = new T.SphereGeometry(1, 24, 16);
      // --- Fahrtwind-Streifen bei hohem Tempo ---
      const windM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const winds = [];
      for (let k = 0; k < 22; k++) {
        const w = new T.Mesh(box, windM); w.scale.set(2.5, 0.006, 0.006); scene.add(w);
        winds.push({ w, x: random() * 40, y: 0.3 + random() * 2.6, z: -3 + random() * 6 });
      }
      // --- Rauch, Staub, Flammen, Funken ---
      const sprTex = new Map(), texOf = c => { if (!sprTex.has(c)) { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; sprTex.set(c, t); } return sprTex.get(c); };
      const puffS = [];
      for (let k = 0; k < 90; k++) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: texOf(SPR.smoke), transparent: true, depthWrite: false }));
        sp.visible = false; scene.add(sp); puffS.push(sp);
      }
      // --- weicher Kontakt-Schatten unter dem Scooter ---
      const blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(SPR.dark), transparent: true, opacity: 0.5, depthWrite: false }));
      blob.rotation.x = -PI / 2; scene.add(blob);
      // --- Scooter (Rahmen kippt im Wheelie/Stoppie) und Fahrer ---
      const rig = new T.Group(), frame = new T.Group(), riderG = new T.Group();
      rig.add(frame, riderG); scene.add(rig);
      const shadowOn = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
      V3.k = { T, r, scene, cam, W3, winds, windM, puffS, texOf, hell, blob, rig, frame, riderG, mat, basic, box, cyl, ball, shadowOn, deb: [], lc: {}, fig: null, built: null,
        camPos: new T.Vector3(-3, 1.6, 5), camLook: new T.Vector3(1, 0.7, 0) };
      V3.cv = cv;
      V3.ok = true;
      resize3d();
      W3.laden('strand');                               // Fotos und Modelle auspacken, dauert ein paar Sekunden
      return true;
    } catch (e) {
      V3.ok = false; V3.err = String(e && e.stack || e);
      return false;
    }
  }
  function resize3d() {
    if (!V3.ok) return;
    const k = V3.k, w = window.innerWidth || 320, h = window.innerHeight || 240;
    k.W3.resize(w, h);
    k.cam.aspect = w / h;
    k.cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize3d);

  function limb3(T, m, a, b) {
    // Körperteil zwischen zwei Punkten im Raum
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 0.001;
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    m.scale.y = l; m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(l));
  }
  function limb(m, a, b, z) {
    // Zylinder von Punkt a nach Punkt b (in der Ebene x/y, bei z)
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 0.001;
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
    m.scale.y = L;
    m.rotation.set(0, 0, Math.atan2(dy, dx) - PI / 2);
  }
  function roundedPanel(T, len, h, depth, rr) {
    // abgerundetes Trittbrett (Seitenansicht abgerundet, in z ausgezogen)
    const s = new T.Shape(), x0 = -len / 2, y0 = -h / 2;
    s.moveTo(x0 + rr, y0); s.lineTo(x0 + len - rr, y0); s.quadraticCurveTo(x0 + len, y0, x0 + len, y0 + rr);
    s.lineTo(x0 + len, y0 + h - rr); s.quadraticCurveTo(x0 + len, y0 + h, x0 + len - rr, y0 + h);
    s.lineTo(x0 + rr, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rr); s.lineTo(x0, y0 + rr); s.quadraticCurveTo(x0, y0, x0 + rr, y0);
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    return g;
  }
  function fertig3d(k, B) {
    // LED-Schein auf der Straße, Fahrer und Schatten: für Scooter und E-Bikes gleich
    const T = k.T, ledGlow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: k.texOf(SPR.warm), transparent: true, opacity: 0, depthWrite: false }));
    k.hell(ledGlow.material);
    ledGlow.rotation.x = -PI / 2; k.rig.parent.add(ledGlow);
    if (!k.fig) { k.fig = window.makeFigur(T, k.W3.noiT); k.riderG.add(k.fig.group); }      // Fahrer: siehe figur.js
    if (k.built && k.built.ledGlow) k.built.ledGlow.parent.remove(k.built.ledGlow);
    k.built = Object.assign(B, { ledGlow });
  }
  function bike3d(mdl, key) {
    // E-Bike: Netze kommen aus ebike.js und werden behalten (beim Umschalten geht es dann sofort)
    const k = V3.k, T = k.T, u = v => v / PX_PER_M, f = k.frame, C = k.bikes || (k.bikes = {});
    while (f.children.length) f.remove(f.children[0]);
    let E = C[key];
    if (!E) {
      E = C[key] = EB.bau3d(T, k, EB.teile(mdl.id, store.tune[SCOOTERS.indexOf(mdl)]));
      const ledM = k.basic(0x111111), led = new T.Mesh(k.box, ledM); led.position.set(u(mdl.wb * 0.46), u(mdl.bot) - 0.004, 0); led.scale.set(u(mdl.wb * 0.26), 0.007, 0.11); E.root.add(led); led.position.divideScalar(EB.V); led.scale.divideScalar(EB.V);
      E.ledM = ledM; E.led = led;
    }
    E.zeit = ++G.bikeN;                            // höchstens 7 behalten, die ältesten weg (sonst wird der Speicher voll beim Tunen)
    const alt = Object.keys(C).sort((a, b) => C[a].zeit - C[b].zeit); while (alt.length > 7) { const q = alt.shift(); C[q].root.traverse(x => { if (x.geometry && x.geometry !== k.box) x.geometry.dispose(); }); delete C[q]; }
    f.add(E.root);
    const M = E.mats;
    col(M.sitz.color, mdl.sitzfarbe || 0x18181b);
    fertig3d(k, { id: key, body: M.lack, rim: M.felge, cal: M.zange, ledM: E.ledM, led: E.led, glowR: M.rueck, wheels: [E.gr.hinten, E.gr.vorn], kurbel: E.gr.kurbel, rgbM: null, rim0: 0x1c1d22, cal0: 0x24262c, akzent: M.akzent, auto: E.auto });
  }
  function build3d(mdl) {
    // Scooter-Rahmen für ein Modell bauen (Teile in Metern, Nullpunkt = Hinterachse)
    const k = V3.k, T = k.T, u = v => v / PX_PER_M, f = k.frame;
    while (f.children.length) f.remove(f.children[0]);
    const body = new T.MeshPhysicalMaterial({ metalness: 0.3, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });   // Lack
    const dark = k.mat(0x1c1d24, { metalness: 0.4, roughness: 0.4 }), rubber = k.mat(0x26272e, { roughness: 0.95 });
    const tire = k.mat(0x18181d, { roughness: 0.92 }), rim = k.mat(0xaeb4bd, { metalness: 0.85, roughness: 0.28 });
    const cal = k.mat(0xd8262c, { roughness: 0.4 }), steel = k.mat(0xc9ced6, { metalness: 1, roughness: 0.25 });
    const glowW = k.basic(0xfff3c4, 9), glowR = k.basic(0x661010), ledM = k.basic(0x111111), screen = k.basic(0x2bd4ff, 2.5);
    const wide = mdl.id === 'dx' ? 0.12 : mdl.id === 'dt3' ? 0.105 : mdl.id === 'g4' || mdl.id === 'ww' ? 0.095 : mdl.id === 'nami' || mdl.id === 'v10' || mdl.id === 'ph' ? 0.085 : 0.065;
    const knobby = mdl.id === 'g4' || mdl.id === 'ww';
    const r = u(mdl.r), wheels = [];
    for (const x of [0, u(mdl.wb)]) {                    // Räder: runder Reifen mit Profil, Felge, Bremsscheibe
      const w = new T.Group();
      const tube = min(r * 0.3, wide * 0.55);
      const t = new T.Mesh(new T.TorusGeometry(r - tube, tube, 12, 36), tire); t.scale.z = wide / (2 * tube);
      const spin = new T.Group();
      if (knobby) for (let s = 0; s < 18; s++) {         // Stollen
        const kb = new T.Mesh(k.box, rubber), a = s * 2 * PI / 18;
        kb.scale.set(0.022, 0.022, wide * 0.9); kb.position.set(cos(a) * (r - 0.004), sin(a) * (r - 0.004), 0); kb.rotation.z = a;
        spin.add(kb);
      }
      const Ri = r - 2 * tube + 0.012, rm = new T.Group();          // Felge: Ringe, Speichen, dunkles Innenleben
      const tief = new T.Mesh(k.cyl, dark); tief.scale.set(Ri, wide * 0.3, Ri); tief.rotation.x = PI / 2; rm.add(tief);
      for (const z of [-1, 1]) {
        const ri = new T.Mesh(new T.TorusGeometry(Ri - 0.006, 0.0085, 8, 40), rim); ri.position.z = z * wide * 0.36; rm.add(ri);
        for (let s = 0; s < 10; s++) {
          const a = floor(s / 2) * 2 * PI / 5 + (s & 1 ? 0.2 : -0.2), a0 = floor(s / 2) * 2 * PI / 5, sp = new T.Mesh(k.cyl, rim);
          limb(sp, [cos(a0) * r * 0.2, sin(a0) * r * 0.2], [cos(a) * (Ri - 0.004), sin(a) * (Ri - 0.004)], z * wide * 0.3); sp.scale.x = 0.0075; sp.scale.z = 0.006;
          spin.add(sp);
        }
      }
      const disc = new T.Mesh(k.cyl, steel); disc.scale.set(r * 0.46, 0.006, r * 0.46); disc.rotation.x = PI / 2; disc.position.z = wide * 0.42;
      spin.add(disc);
      const hub = new T.Mesh(k.cyl, dark); hub.scale.set(r * 0.26, wide * 1.05, r * 0.26); hub.rotation.x = PI / 2;
      const c = new T.Mesh(k.box, cal); c.scale.set(0.045, 0.055, 0.03); c.position.set(-r * 0.3, r * 0.32, wide * 0.46);
      w.add(t, rm, spin, hub, c);
      w.position.set(x, 0, 0);
      f.add(w);
      wheels.push(spin);
    }
    const part = (m, a, b, z, rad) => { const c = new T.Mesh(k.cyl, m); c.scale.set(rad, 1, rad); limb(c, a.map(u), b.map(u), z); f.add(c); return c; };
    const blk = (m, x, y, z, sx, sy, sz, rz) => { const c = new T.Mesh(k.box, m); c.position.set(u(x), u(y), z); c.scale.set(u(sx), u(sy), sz); if (rz) c.rotation.z = rz; f.add(c); return c; };
    const ball_ = (m, x, y, z, rr) => { const c = new T.Mesh(k.ball, m); c.position.set(u(x), u(y), z); c.scale.setScalar(rr); f.add(c); return c; };
    const deck = (m, x0, x1, yb, yt, depth) => {                         // abgerundetes Trittbrett / Akku-Kasten
      const d = new T.Mesh(roundedPanel(T, u(x1 - x0), u(yt - yb), depth, min(0.025, u(yt - yb) * 0.3)), m);
      d.position.set(u((x0 + x1) / 2), u((yb + yt) / 2), 0); f.add(d); return d;
    };
    const shock3 = (a, b, coil, rr) => {                                 // Federbein: Stange + Federwindungen
      part(steel, a, b, 0, rr * 0.45);
      const n = 7, cm = k.mat(coil, { metalness: 0.5, roughness: 0.35 });
      for (let i = 1; i < n; i++) {
        const t0 = 0.15 + 0.7 * i / n, pa = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0];
        const pb = [pa[0] + (b[0] - a[0]) * 0.025, pa[1] + (b[1] - a[1]) * 0.025];
        part(cm, pa, pb, 0, rr);
      }
    };
    const fenderR = (m, a0, a1, rr, w) => {                              // Schutzblech als Bogen ums Rad
      const g = new T.Mesh(new T.TorusGeometry(rr, 0.012, 6, 20, rad(a1 - a0)), m);
      g.rotation.z = rad(a0); g.scale.z = w / 0.024; return g;
    };
    const fend = (x, m, a0, a1, w) => { const g = fenderR(m, a0, a1, u(mdl.r) + 0.035, w); g.position.set(u(x), 0, 0); f.add(g); };
    const K = k.mat(0x1c1d24, { metalness: 0.4, roughness: 0.4 }), K2 = k.mat(0x30323c, { metalness: 0.4, roughness: 0.45 });
    const accent = c => k.mat(c, { metalness: 0.3, roughness: 0.35 });
    const dy = mdl.dy, wb = mdl.wb, id = mdl.id;
    let rgbM = null;
    // --- jedes Modell nach seiner echten Form ---
    if (id === 'g3' || id === 'x4') {
      // Ninebot / Xiaomi: schlank, Lenkstange in Wagenfarbe, langes Schutzblech
      deck(body, 3.6, 20.4, -2.2 + dy, 0.9 + dy, 0.16);
      blk(rubber, 11.8, 0.95 + dy, 0, 14, 0.4, 0.14);
      fend(0, id === 'x4' ? body : K, 20, 165, 0.09); fend(wb, id === 'x4' ? body : K, 45, 150, 0.08);
      part(K, [wb, 0], [23.8, 5.4], 0, 0.02);
      part(body, [18.6, -0.6], [23.2, 6.0], 0, 0.04);                   // Hals
      ball_(K2, 23.4, 6.5, 0, 0.035);                                   // Klapp-Gelenk
      part(body, [23.4, 7.0], [21.0, 22.3], 0, 0.024);                  // Lenkstange
      if (id === 'g3') { shock3([25.0, 3.4], [23.8, 7.2], 0xd8262c, 0.03); shock3([1.3, 2.5], [5.0, 0.5], 0xd8262c, 0.028); }
      blk(K, 10.2, -3.4, 0.06, 0.4, 2.6, 0.02, -0.5);                   // Ständer
    } else if (id === 'g4') {
      // Kukirin G4: kantiger grauer Rahmen, dicke schwarze Lenkstange, Federbein vorn, Fußstütze
      const O = accent(0xff7a1a);
      deck(body, 3.2, 21.6, -1.7 + dy, 1.5 + dy, 0.2);
      blk(rubber, 12, 1.55 + dy, 0, 15, 0.4, 0.17);
      for (const x of [5, 8, 17]) blk(O, x, 0.2 + dy, 0.105, 1.2, 1.2, 0.01);    // orange Karos
      part(body, [0, 0], [5.8, 0.2], 0, 0.035); shock3([0.9, 3.0], [5.0, 1.2], 0x9aa0aa, 0.03);
      blk(K, -0.2, 6.0, 0, 7.6, 0.7, 0.12, -0.45);                       // Fußstütze hinten
      fend(0, K, 38, 142, 0.11); fend(wb, K, 52, 128, 0.11);
      part(body, [19.4, -0.2], [23.8, 7.6], 0, 0.048);                  // Träger zum Lenkkopf
      part(body, [24.2, 2.7], [wb, 0], 0, 0.035);                       // Schwinge vorn
      shock3([26.1, 7.6], [26.9, 1.5], 0x9aa0aa, 0.036);
      ball_(K2, 24.3, 8.9, 0, 0.045);
      part(K, [24.3, 9.9], [21.3, 22.0], 0, 0.04);                      // dicke Lenkstange
      blk(K, 22.2, 24.2, 0, 5, 2.4, 0.16, -0.15);                       // Cockpit
    } else if (id === 'v10') {
      // VSETT 10+: schwarz, Schwingen vorn und hinten, orange Federn, orange Linie
      const O = accent(0xff8a1f);
      deck(body, 2.8, 21.6, -2.4 + dy, 1.6 + dy, 0.2);
      blk(rubber, 12.2, 1.65 + dy, 0, 16, 0.4, 0.17);
      blk(O, 11.8, -0.4 + dy, 0.105, 15.6, 0.5, 0.01);
      part(K, [0, 0], [6.0, 0.6], 0, 0.035); shock3([1.0, 3.0], [5.4, 0.8], 0xff8a1f, 0.032);
      fend(0, K, 30, 140, 0.1); fend(wb, K, 55, 130, 0.1);
      const neck = blk(K, 22.4, 5.2, 0, 3, 9, 0.11, -0.38);
      void neck;
      part(K, [wb, 0], [24.2, 3.0], 0, 0.035); shock3([25.6, 7.4], [26.6, 2.2], 0xff8a1f, 0.034);
      part(K, [24.2, 9.4], [21.2, 22.4], 0, 0.033);
      const ring = new T.Mesh(new T.TorusGeometry(0.045, 0.012, 8, 20), O); ring.position.set(u(23.8), u(10.8), 0); ring.rotation.x = PI / 2; f.add(ring);
    } else if (id === 'ww') {
      // Kaabo Wolf Warrior: Motorrad-Gabel bis zum Lenker, zwei Scheinwerfer, Gepäckträger
      const R = accent(0xd8262c);
      deck(body, 3.2, 21.4, -2.6 + dy, 2.1 + dy, 0.2);
      blk(rubber, 12, 2.15 + dy, 0, 16, 0.4, 0.17);
      part(K, [0, 0], [6.6, 0.8], 0, 0.04); shock3([1.0, 3.6], [5.8, 1.4], 0xd8262c, 0.033);
      part(K, [2.4, 2.1], [-0.4, 6.4], 0.06, 0.012); part(K, [-0.4, 6.4], [-5.6, 6.0], 0.06, 0.012);     // Gepäckträger
      part(K, [2.4, 2.1], [-0.4, 6.4], -0.06, 0.012); part(K, [-0.4, 6.4], [-5.6, 6.0], -0.06, 0.012);
      fend(0, K, 40, 138, 0.11); fend(wb, K, 60, 120, 0.1);
      blk(K, 22.2, 5.2, 0, 3, 8, 0.12, -0.42);
      shock3([21.2, 2.8], [23.6, 8.0], 0xd8262c, 0.04);
      for (const z of [-0.06, 0.06]) {
        part(steel, [wb, 0], [26.9, 5.6], z, 0.022);                    // silberne Standrohre
        part(K, [26.9, 5.6], [22.2, 22.6], z, 0.026);                   // schwarze Rohre bis zum Lenker
      }
      blk(K, 24.6, 12.4, 0, 1.6, 0.8, 0.2); blk(K, 22.5, 21.4, 0, 1.6, 0.8, 0.2);   // Gabelbrücken
      for (const z of [-0.045, 0.045]) ball_(glowW, 26.6, 12.8, z, 0.04);           // zwei Scheinwerfer
      void R;
    } else if (id === 'ph') {
      // Apollo Phantom: großer gebogener Bügel vorn, bunte LED-Leiste an der Lenkstange
      rgbM = k.basic(0xff00ff);
      deck(body, 3.0, 21.2, -2.2 + dy, 1.6 + dy, 0.19);
      blk(rubber, 12, 1.65 + dy, 0, 15.6, 0.4, 0.16);
      blk(rgbM, 12, -2.4 + dy, 0, 15.4, 0.3, 0.16);                     // LED unten
      part(K, [0, 0], [6.0, 0.4], 0, 0.035); shock3([1.2, 2.8], [5.4, 0.6], 0xc9ced6, 0.03);
      fend(0, K, 30, 140, 0.1); fend(wb, K, 55, 130, 0.1);
      const arc = [[19.6, 0.6], [23.2, 2.4], [25.9, 5.8], [26.4, 9.8], [25.2, 13.2]];
      for (let i = 0; i < arc.length - 1; i++) { part(body, arc[i], arc[i + 1], 0.05, 0.035); part(body, arc[i], arc[i + 1], -0.05, 0.035); }
      for (const pt of arc.slice(1, -1)) { ball_(body, pt[0], pt[1], 0.05, 0.035); ball_(body, pt[0], pt[1], -0.05, 0.035); }
      part(K, [wb, 0], [25.8, 5.0], 0, 0.025); shock3([26.2, 5.6], [27.4, 1.4], 0xc9ced6, 0.03);
      part(K, [25.2, 13.2], [21.4, 22.4], 0, 0.034);
      part(rgbM, [25.9, 13.4], [22.1, 22.0], 0.02, 0.01);               // bunte LED-Leiste
    } else if (id === 'gt2') {
      // Segway GT2: langes flaches Trittbrett, große Titan-Gussform vorn, Schwinge vorn
      const O = accent(0xff8a2a);
      deck(K, 2.6, 21.8, -2.6 + dy, 1.6 + dy, 0.2);
      blk(body, 12, 1.0 + dy, 0.101, 17, 1.2, 0.01); blk(body, 12, 1.0 + dy, -0.101, 17, 1.2, 0.01);   // Titan-Blende
      blk(O, 11.9, -0.7 + dy, 0.102, 15, 0.4, 0.01);
      part(K, [0, 0], [6.2, 0.4], 0, 0.033); shock3([1.4, 2.6], [5.6, 0.5], 0xd6dae0, 0.03);
      fend(0, K, 28, 140, 0.1); fend(wb, K, 50, 140, 0.09);
      const cast = new T.Shape(), pts = [[16.4, 1.6], [21.2, 1.6], [26.0, 11.2], [23.0, 12.6], [20.4, 7.2]];
      cast.moveTo(u(pts[0][0]), u(pts[0][1])); for (const q of pts.slice(1)) cast.lineTo(u(q[0]), u(q[1]));
      const cg = new T.ExtrudeGeometry(cast, { depth: 0.16, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
      cg.translate(0, 0, -0.08); const cm = new T.Mesh(cg, body); f.add(cm);                   // Gussform
      part(body, [25.4, 9.6], [wb, 0], 0, 0.036); shock3([26.6, 10.4], [28.4, 3.4], 0xd6dae0, 0.032);
      ball_(K2, 24.4, 12.4, 0, 0.04);
      part(K, [24.2, 13.2], [21.0, 22.2], 0, 0.026);
    } else if (id === 'nami') {
      // NAMI Burn-E 2: Gitterrohr-Rahmen, Akku darin, lange Gabel
      blk(K2, 12, 0 + dy, 0, 16, 4, 0.14);                              // Akku im Rahmen
      for (const z of [-0.08, 0.08]) {
        part(body, [2.6, 2.7 + dy], [21.6, 2.7 + dy], z, 0.022);        // Rahmen oben ...
        part(body, [4.2, -2.8 + dy], [20.0, -2.8 + dy], z, 0.022);      // ... unten ...
        for (let s = 0; s < 5; s++) part(body, [4.4 + s * 3.2, -2.8 + dy], [6.0 + s * 3.2, 2.7 + dy], z, 0.014);   // ... Streben
        part(body, [21.0, 2.7 + dy], [25.0, 10.2], z, 0.024); part(body, [20.0, -2.8 + dy], [25.6, 8.0], z, 0.024);
      }
      blk(rubber, 12, 3.2 + dy, 0, 18, 0.5, 0.2);
      part(K, [0, 0], [7.0, 0.2], 0, 0.038); shock3([3.2, -2.4], [7.6, 0.9], 0xcfd4da, 0.034);
      fend(0, K, 42, 132, 0.1); fend(wb, K, 58, 122, 0.1);
      part(K2, [25.2, 9.6], [26.8, 4.6], 0, 0.032); part(steel, [26.8, 4.6], [wb, 0], 0, 0.022);     // lange Gabel
      part(K, [24.9, 9.8], [21.2, 22.2], 0, 0.03);
    } else if (id === 'dt3') {
      // Dualtron Thunder 3: hoher Akku-Kasten, eisblaue LED, Gummi-Federung, dicke Lenksäule
      deck(K, 3.0, 23.6, -3.0 + dy, 2.0 + dy, 0.21);
      blk(body, 13.4, -2.6 + dy, 0.108, 16.6, 0.5, 0.01); blk(body, 13.4, -2.6 + dy, -0.108, 16.6, 0.5, 0.01);   // eisblaue LED
      blk(rubber, 13, 2.05 + dy, 0, 17, 0.4, 0.18);
      part(K2, [0, 0], [6.4, 0.8], 0, 0.045); part(K2, [wb, 0], [24.2, 1.6], 0, 0.045);
      for (const x of [[5.0, 1.6], [24.6, 2.4]]) { const rb = new T.Mesh(k.cyl, rubber); rb.scale.set(0.05, 0.16, 0.05); rb.rotation.x = PI / 2; rb.position.set(u(x[0]), u(x[1]), 0); f.add(rb); }
      fend(0, K, 34, 130, 0.12);
      blk(K, 23.0, 5.2, 0, 3.4, 8.6, 0.14, -0.28);
      fend(wb, K, 50, 125, 0.11);
      part(K, [23.6, 9.6], [21.2, 22.4], 0, 0.04);
      part(body, [24.4, 10.0], [22.0, 22.0], 0.04, 0.008);
      ball_(glowW, 25.8, 12.6, 0, 0.035);
    } else {
      // Dualtron X Limited: riesiger Akku-Kasten, eine dicke Lenksäule, fette 13-Zoll-Reifen, gelber Ring
      deck(K, 3.2, 23.9, -3.7, 2.4, 0.24);
      blk(K2, 13.4, -0.7, 0.121, 17.6, 3.6, 0.01); blk(K2, 13.4, -0.7, -0.121, 17.6, 3.6, 0.01);
      blk(body, 13.4, -3.25, 0.122, 16.4, 0.5, 0.01); blk(body, 13.4, -3.25, -0.122, 16.4, 0.5, 0.01);   // LED-Leiste
      blk(rubber, 13, 2.45, 0, 18, 0.5, 0.2);
      const ring = new T.Mesh(new T.TorusGeometry(0.045, 0.012, 8, 20), k.mat(0xffd23f, { metalness: 0.5, roughness: 0.3 })); ring.position.set(u(21.1), u(-0.7), 0.125); f.add(ring);
      part(K2, [0, 0], [6.6, 0.6], 0, 0.05); part(K2, [wb, 0], [23.8, 1.0], 0, 0.05);
      shock3([-0.5, 6.5], [4.0, 3.4], 0xc9ced6, 0.045); shock3([24.5, 7.3], [28.6, 2.6], 0xc9ced6, 0.045);
      fend(0, K, 32, 122, 0.12);
      fend(wb, K, 48, 128, 0.12);
      blk(K, 23.2, 6.2, 0, 4.2, 9, 0.16, -0.28);                        // Hals-Block
      blk(K2, 24.6, 11.0, 0, 4.2, 3.6, 0.17, -0.25);                    // Klapp-Block
      part(K, [24.5, 12.8], [21.5, 22.2], 0, 0.048);                    // dicke Lenksäule
      ball_(K2, 26.2, 13.7, 0, 0.045); ball_(glowW, 26.6, 13.7, 0, 0.032);   // runder Scheinwerfer
    }
    const bar = new T.Mesh(k.cyl, dark); bar.scale.set(0.016, 0.58, 0.016); bar.rotation.x = PI / 2; bar.position.set(u(20.3), u(22.8), 0); f.add(bar);
    for (const z of [-0.25, 0.25]) {                                   // Griffe
      const gr = new T.Mesh(k.cyl, id === 'ww' ? k.mat(0xd8262c) : id === 'v10' ? k.mat(0xff8a1f) : rubber); gr.scale.set(0.022, 0.1, 0.022); gr.rotation.x = PI / 2; gr.position.set(u(20.3), u(22.8), z); f.add(gr);
    }
    for (const z of [-0.17, 0.17]) part(steel, [20.9, 22.3], [23.3, 21.3], z, 0.005);   // Bremshebel
    const disp = new T.Mesh(k.box, dark); disp.scale.set(0.07, 0.02, 0.1); disp.position.set(u(21.2), u(23.9), 0); f.add(disp);
    const scr = new T.Mesh(k.box, screen); scr.scale.set(0.05, 0.004, 0.07); scr.position.set(u(21.2), u(23.9) + 0.011, 0); f.add(scr);
    if (id !== 'ww' && id !== 'dx' && id !== 'dt3') { const lamp = new T.Mesh(k.ball, glowW); lamp.position.set(u(mdl.lamp[0]) + 0.02, u(mdl.lamp[1]), 0); lamp.scale.set(0.022, 0.03, 0.035); f.add(lamp); }
    const tail = new T.Mesh(k.box, glowR); tail.position.set(u(mdl.tail[0]), u(mdl.tail[1]), 0); tail.scale.set(0.03, 0.035, 0.09); f.add(tail);
    const led = new T.Mesh(k.box, ledM); led.position.set(u(wb * 0.43), u(mdl.bot), 0); led.scale.set(u(wb * 0.6), 0.01, 0.13); f.add(led);
    k.shadowOn(f);
    fertig3d(k, { id: mdl.id, body, rim, cal, ledM, glowR, wheels, rgbM });
  }
  function wreck3d(k, B, w, o) {
    // Sturz in 3D: Körper und Scooter dorthin setzen, wo die Sturz-Physik sie hat
    const T = k.T, p = w.p, u = v => v / PX_PER_M, m4 = new T.Matrix4();
    k.rig.position.set(-w.c, 0, 0);
    const [sx, sy, sz] = scootAxes(p); k.frame.position.set(...p[AXR]); k.frame.quaternion.setFromRotationMatrix(m4.makeBasis(new T.Vector3(...sx), new T.Vector3(...sy), new T.Vector3(...sz)));
    const ax = torsoAxes(p), ha = basisUp(v3.sub(p[HEAD], p[CHEST]), ax[2]);
    const fuss = (kn, an) => { const f = basisUp(v3.sub(p[kn], p[an]), ax[2]); return { p: v3.at(p[an], f[0], u(0.4), f[1], -u(0.55)), ax: f }; };
    k.fig.pose({ hip: p[HIP], ax, neig: 0, sh: [p[SHR], p[SHL]], el: [p[ELR], p[ELL]], ha: [p[HAR], p[HAL]], hp: [p[HPR], p[HPL]], kn: [p[KNR], p[KNL]], an: [p[ANR], p[ANL]],
      fuss: [fuss(KNR, ANR), fuss(KNL, ANL)], head: p[HEAD], headAx: ha, bar: null, auf: [1, 1], blick: null, zu: true }, G.dt3, min(1, w.cv / 25) * 0.0016, G.t);
    k.blob.position.set(p[DECK][0] - w.c, 0.012, p[DECK][2]); k.blob.scale.set(0.9, 0.5, 1);
    B.ledGlow.material.opacity = 0;
    w.deb.forEach((d, i) => {
      let m = k.deb[i];
      if (!m) { m = k.deb[i] = new T.Mesh(k.box, k.mat(0x2b2d36, { roughness: 0.5, metalness: 0.2 })); m.castShadow = true; k.scene.add(m); }
      m.visible = true; col(m.material.color, [o.col, 0x2b2d36, 0xc9ced6, 0xff4a3a][d.c]);
      m.position.set(d.p[0] - w.c, d.p[1], d.p[2]); m.rotation.set(...d.r); m.scale.set(...d.s);
    });
  }
  function render3d(o, rx, ry, dt) {
    // ein Bild in 3D: Welt verschieben, Scooter kippen, Fahrer legen, Kamera nachführen
    const k = V3.k, T = k.T, mdl = o.model, u = v => v / PX_PER_M;
    const key = mdl.bike ? EB.schluessel(mdl.id, store.tune[SCOOTERS.indexOf(mdl)]) : mdl.id;       // getunte E-Bikes sehen anders aus
    if (!k.built || k.built.id !== key) { if (mdl.bike) bike3d(mdl, key); else build3d(mdl); }
    if (!k.probe && !k.W3.fertig) {              // die Materialien der E-Bikes beim Laden vorwärmen, sonst ruckelt es beim ersten Umschalten
      k.probe = new T.Group(); const M = EB.materialien(T, k); for (const n in M) { const x = new T.Mesh(k.box, M[n]); x.castShadow = x.receiveShadow = true; k.probe.add(x); }
      const s = new T.Mesh(k.box, k.mat(0xffffff, { transparent: true, map: k.texOf(SPR.warm), depthWrite: false })); s.receiveShadow = true; k.probe.add(s);
      k.probe.children.forEach(x => { x.scale.setScalar(0.004); x.position.set(0.5, 0.25, 0); x.frustumCulled = false; }); k.scene.add(k.probe);
    } else if (k.probe && k.W3.fertig && k.probe.parent) k.scene.remove(k.probe);
    const B = k.built, dm = G.dist / PX_PER_M + V3.start, menu = G.state === MENU;
    // Scooter: Position der Hinterachse, Kippen, Farben
    const roll = !o.rag ? G.L.z * 0.045 * (1 - 0.5 * clamp(o.th - 1, 0, 1)) : 0;      // im Wheelie wackelt es leicht zur Seite, der Fahrer hält dagegen (gekippt um den Reifen)
    k.rig.position.set(rx, ry * cos(roll), ry * sin(roll)); k.rig.rotation.x = roll; k.fig.group.rotation.x = roll;
    k.frame.position.set(0, 0, 0); k.frame.rotation.set(0, 0, o.th);
    for (const m of k.deb) m.visible = false;
    col(B.body.color, o.col);
    col(B.rim.color, RIM_C !== null ? RIM_C : B.rim0 !== undefined ? B.rim0 : 0xaeb4bd);
    col(B.cal.color, CAL_C || (B.cal0 !== undefined ? B.cal0 : '#d8262c'));
    if (B.kurbel) {                              // E-Bike: Kurbel, getunte Teile in der Farbe der Bremssättel, Schrift hell oder dunkel
      B.kurbel.rotation.z = -G.crank; B.led.visible = o.led !== null && o.led !== undefined; col(B.akzent.color, CAL_C || '#2f7de1');
      for (const m of B.auto) col(m.color, hellesLack(o.col) ? 0x15161a : 0xe9ebef);
    }
    col(B.ledM.color, o.led !== null && o.led !== undefined ? o.led : 0x111111); if (o.led !== null && o.led !== undefined) B.ledM.color.multiplyScalar(4);
    col(B.glowR.color, o.brake ? 0xff2a1a : 0x8a1410).multiplyScalar(o.brake ? 7 : 1.6);
    B.wheels[0].rotation.z = -o.rotR; B.wheels[1].rotation.z = -o.rotF;
    if (B.rgbM) col(B.rgbM.color, rainbow((G.t * 0.25) % 1)).multiplyScalar(3);   // Apollo: bunte LED-Leiste
    const ang = max(G.th, G.ps), wbm = u(mdl.wb);
    k.blob.position.set(rx + wbm * 0.5 * cos(ang), 0.012, 0); k.blob.scale.set(wbm * 1.5 * (1 - 0.5 * sin(ang)), 0.5, 1);
    B.ledGlow.material.opacity = o.led !== null && o.led !== undefined ? 0.75 * (1 - min(1, ang * 2)) : 0;
    if (o.led !== null && o.led !== undefined) col(B.ledGlow.material.color, o.led);
    B.ledGlow.position.set(rx + wbm * 0.45, 0.015, 0); B.ledGlow.scale.set(wbm * 1.4, 0.7, 1);
    // Fahrer: gleiche Gelenke wie in 2D, der Körper dazu kommt aus figur.js
    G.dt3 = dt;
    { const c = {}; for (const [n, v] of [['skin', SKIN], ['shirt', SHIRT], ['legs', LEG_F], ['shoe', SHOE], ['helm', HELMET_C], ['visor', VISOR], ['stripe', PATTERN === 3 ? HELMET_C : STRIPE]]) c[n] = col(k.lc[n] || (k.lc[n] = new T.Color()), v);
      c.pattern = PATTERN; c.helmet = HELMET_T; k.fig.look(c); }
    if (o.rag) wreck3d(k, B, o.rag, o); else {
      const g = body(o.th, o.pose, o.lean, mdl), S = g.S, hip = g.hip, P3 = (c, z) => [u(c[0]), -u(c[1]), z === undefined ? u(c[2]) : z], F_ = k.fig.v;
      const psi = psiOf(g, o), a = rad(psi), up = [-sin(a), cos(a), 0], fw = [cos(a), sin(a), 0], rt = [0, 0, 1];
      const Pt = (al, fr) => [hip[0] - sin(a) * al + cos(a) * (fr || 0), hip[1] - cos(a) * al - sin(a) * (fr || 0)];
      const atem = sin(G.t * 1.9) * 0.0022, sh = Pt(TORSO - 0.6), aR = armPose(o, sh, g, psi, 1, false), aL = armPose(o, sh, g, psi, -1, false);
      const bn = g.bike ? beine(g) : null, an = bn ? bn[1].ankle : S(5.5, 2.3 + mdl.dy), kn = bn ? bn[1].knee : joint(an, hip, LEG, LEG, g.cp, -g.sp), fl = bn ? bn[0] : frontLeg(g, o, mdl.dy), ZF = bn ? u(bn[1].z) - 0.004 : 0.066, ZR = bn ? u(bn[0].z) - 0.004 : 0.066, KZ = bn ? u(bn[1].kz) : 0;    // Füße stehen schmal auf dem Trittbrett
      const fuss = (h, t, z, dreh) => { const A = P3(h, z), B_ = P3(t, z), d = F_.norm(F_.sub(B_, A)), y = F_.norm(F_.cross(rt, d)), x = F_.spin(d, y, dreh); return { p: F_.mix3(A, B_, 0.5), ax: [x, y, F_.cross(x, y)] }; };
      const frei = o.swing === null ? 0 : 1 - soft(o.feet || 0), zf = ZR + frei * (0.03 + 0.05 * G.L.k - 0.03 * G.L.z), s1 = soft(o.clap || 0), e1 = soft(o.one || 0);
      const kw = 0.45 * a, headAx = [[cos(kw), sin(kw), 0], [-sin(kw), cos(kw), 0], rt], cam = k.cam.position, hd = P3(Pt(16.1, 0.5), 0);
      // Oberkörper seitlich neigen (b) und drehen (d), Hüfte zur Seite (hz), Kopf schaut am Lenker vorbei
      const L = G.L, sb = -L.z * 0.11, sd = -0.07 * L.gas * clamp(o.th * 3, 0, 1) + 0.07 * L.z, hz = -L.z * 0.022, H3 = P3(hip, 0), dreh = d => F_.spin(F_.spin(d, up, sd), fw, sb);
      const Q = (p, w) => { const d = F_.sub(p, H3), n = dreh(d); return [0, 1, 2].map(i => H3[i] + d[i] + (n[i] - d[i]) * w + (i === 2 ? hz : 0) * w); };
      // HAND SCRAPE: der ganze Oberkörper kippt nach links hinunter, die linke Hand geht auf die Straße
      const hs = bn ? soft(G.hs) : 0, kipp = d => hs ? F_.spin(d, [1, 0, 0], -0.62 * hs) : d, K3 = (p, w) => { if (!hs) return p; const d = F_.sub(p, H3), n = kipp(d); return [0, 1, 2].map(i => p[i] + (n[i] - d[i]) * w); };
      const shL = K3(Q(P3(aL.sh), 1), 1); let elL = K3(Q(P3(aL.el), 0.5), 1), haL = K3(Q(P3(aL.hand), max(s1, e1)), 1);
      if (hs) { const f = PX_PER_M, D3 = bodenHand([shL[0] * f, -shL[1] * f, shL[2] * f], mdl.r), z3 = q => [q[0] / f, -q[1] / f, q[2] / f]; elL = F_.mix3(elL, z3(D3.el), hs * e1); haL = F_.mix3(haL, z3(D3.ha), hs * e1); }
      { const ky = -0.34 * L.kopf, hu = headAx[1]; headAx[0] = F_.spin(headAx[0], hu, ky); headAx[2] = F_.spin(headAx[2], hu, ky); hd[2] += 0.022 * L.kopf; }
      k.fig.pose({ hip: Q(H3, 1), ax: [kipp(dreh(fw)), kipp(dreh(up)), kipp(dreh(rt))], dreh: [0.72 * L.gas - 0.14 * L.br, -0.26 * L.br], neig: sin(a) + atem * 6, sh: [K3(Q(P3(aR.sh), 1), 1), shL], el: [K3(Q(P3(aR.el), 0.5), 0.5), elL], ha: [Q(P3(aR.hand), s1), haL], hp: [Q(P3(hip, 0.1), 1), Q(P3(hip, -0.1), 1)],
        kn: [P3(fl.knee, bn ? u(bn[0].kz) : 0.098 + frei * (0.035 * L.k - 0.02 * L.z)), P3(kn, -KZ || -0.104 - 0.03 * L.k)], an: [P3(fl.ankle, zf), P3(an, -ZF)], fuss: [fuss(fl.heel, fl.toe, zf, -0.10), bn ? fuss(bn[1].heel, bn[1].toe, -ZF, 0.10) : fuss(S(3.9, 1.8 + mdl.dy), S(8.1, 1.8 + mdl.dy), -ZF, 0.22)],
        head: K3(Q(hd, 1), 1), headAx: headAx.map(d => hs ? F_.spin(d, [1, 0, 0], -0.4 * hs) : d), bar: rt, auf: [s1, max(s1, e1)], handY: s1 > e1 ? [[0, 0, 1], [0, 0, -1]] : [up, F_.mul(fw, -1)],
        blick: menu ? [cam.x - rx - hd[0], cam.y - ry - hd[1], cam.z] : null }, dt, clamp((G.v - 4) / 25, 0, 1) * (menu ? 0 : 0.0016), G.t);
    }
    // Rauch, Staub, Flammen, Funken (aus den gleichen Teilchen wie in 2D)
    let j = 0;
    for (const p of puffs) {
      if (j >= k.puffS.length) break;
      const sp = k.puffS[j++], f = p.age / p.life, kind = p.kind, m = sp.material;
      sp.visible = true;
      sp.position.set((p.x - RX) / PX_PER_M, max(0.03, (GY - p.y) / PX_PER_M), p.z + ((j * 37) % 7 - 3) * 0.04);
      let size, alpha, map, add = false;
      if (kind === 3) { size = (5.4 - 3.4 * f) * 1.3; alpha = 1 - f; map = SPR.fire; add = true; }
      else if (kind === 4) { size = p.heiss ? (1.15 - 0.6 * f) * p.heiss : 0.9; alpha = p.heiss ? 1 - f * f : 1 - f; map = SPR.warm; add = true; }
      else { size = (kind === 0 ? 3.4 + 8.5 * f : 2.2 + 5.5 * f) * p.s * 2.4; alpha = (kind === 0 ? 0.8 : 0.5) * (1 - f) * min(1, p.age * 12);
        map = kind === 1 ? SPR.dust : p.spr || (f > 0.5 || kind === 2 ? SPR.grey : SPR.smoke); }
      m.map = k.texOf(map); m.opacity = alpha;
      if (p.heiss) m.color.setRGB(16, 6.5 - 3 * f, 1.6 - 1.3 * f); else m.color.setScalar(1);      // glüht erst gelb, dann rot
      if (add) k.hell(m); else m.blending = T.NormalBlending;
      sp.scale.set(u(size), u(size), 1); if (!add) sp.position.y = max(sp.position.y, u(size) * 0.36);   // Rauch liegt auf dem Boden auf
    }
    for (; j < k.puffS.length; j++) k.puffS[j].visible = false;
    // Fahrtwind: helle Streifen fliegen vorbei, je schneller desto mehr
    const v = G.v, wa = clamp((v - 14) / 30, 0, 1) * (G.state === PLAY ? 1 : 0);
    k.windM.opacity = 0.35 * wa;
    k.winds.forEach(w => {
      w.x -= v * dt * 1.4;
      if (w.x < rx - 12) { w.x = rx + 18 + random() * 25; w.y = 0.3 + random() * 2.6; w.z = -2.5 + random() * 5.5; }
      w.w.visible = wa > 0.02; w.w.position.set(w.x, w.y, w.z); w.w.scale.x = 1.5 + v * 0.06;
    });
    // Kamera: schräg hinten, schaut die Straße entlang; bei Tempo weiter weg und mehr Weitwinkel
    const back = min(1.4, v * 0.016), tx = rx + 0.5;
    const want = new T.Vector3(tx - 2.75 - back, 1.3 + min(0.3, v * 0.004) + ang * 0.35, 2.3 + back * 0.12);
    const look = new T.Vector3(tx + 1.6, 1.02 + ang * 0.5, -0.3);
    if (mdl.bike && G.th > 0.5) {               // E-Bike weit hinten: weiter weg und tiefer, damit man das Schleifen sieht
      const q = soft(clamp((G.th - 0.5) / 0.8, 0, 1)); want.x -= 1.05 * q; want.y -= 0.62 * q; want.z += 0.75 * q; look.x -= 0.75 * q; look.y -= 0.40 * q;
    }
    if (G.ps > 0) { const h = 0.42 * sin(min(G.ps, 1.2)); want.y += h * 0.5; look.y += h; }     // Stoppie: höher schauen, sonst verdeckt der Balken den Kopf
    if (o.rag) {                                // Sturz: näher dran, schaut dem Fahrer nach
      const h = o.rag.p[HIP], hx = h[0] - o.rag.c, a = min(1, o.rag.t * 0.4);
      want.set(hx - 2.9 + a * 1.1, 1.15 + 0.25 * a + max(0, h[1] - 0.8) * 0.3, 2.45);
      look.set(hx + 0.35, max(0.35, h[1] * 0.75), h[2] * 0.6);
    }
    const kk = 1 - Math.pow(0.002, dt);
    if (menu) {                                 // Startbildschirm: die Kamera fliegt um den Scooter herum
      const a = G.t * 0.22 + 5.2, cx = rx + u(mdl.wb) / 2, R = (o.custom ? 3.2 : 4.0) + 0.35 * sin(G.t * 0.21);
      want.set(cx + sin(a) * R, 1.15 + 0.4 * sin(G.t * 0.17 + 1), cos(a) * R);
      look.set(cx, o.custom ? 0.9 : 1.12, 0);
      if (!k.orbit) { k.camPos.copy(want); k.camLook.copy(look); }
      k.orbit = true;
    } else if (k.orbit) k.orbit = false;          // beim Start fliegt sie weich hinter den Fahrer
    k.camPos.lerp(want, kk); k.camLook.lerp(look, kk);
    k.cam.position.copy(k.camPos);
    if (G.shakeT > 0) k.cam.position.add(new T.Vector3((random() - 0.5) * 0.12, (random() - 0.5) * 0.08, 0));
    if (v > 25 && G.state === PLAY) k.cam.position.y += (random() - 0.5) * 0.004 * min(1, (v - 25) / 30);   // leichtes Zittern bei Tempo
    k.cam.lookAt(k.camLook);
    k.cam.rotateZ(-k.W3.U.uBend.x * v * (menu ? 0 : 6));                                              // legt sich leicht in die Kurve
    k.cam.fov = 50 + min(20, v * 0.13) - 7 * Math.exp(-G.trickAge * 6) * (G.trickAge < 1 ? 1 : 0);
    if (o.custom) { const w = window.innerWidth, h = window.innerHeight; k.cam.setViewOffset(w, h, (0.5 - o.custom) * w, 0, w, h); } else k.cam.clearViewOffset();   // CUSTOM: Scooter rechts neben dem Fenster
    k.cam.updateProjectionMatrix(); k.cam.updateMatrixWorld();
    k.W3.update(dm, dt, rx, G.t, menu, k.cam, G.state === PLAY ? G.v : 0, G.state === PLAY && (G.inWheelie || G.inStoppie));
    k.W3.render(k.cam);
  }

  // ---------------- Hauptschleife ----------------
  function drawRotate() {
    // Handy steht hochkant: das Spiel geht nur quer
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#101018'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const k = min(canvas.width, canvas.height) / 120, cx = canvas.width / 2 / k, cy = canvas.height / 2 / k;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const a = sin(min(1, (G.t % 2.4) / 1.2) * PI / 2) * PI / 2;     // Handy dreht sich
    ctx.save(); ctx.translate(cx, cy - 12); ctx.rotate(-a);
    ctx.fillStyle = '#ffd23f'; rrect(-11, -19, 22, 38, 3.5); ctx.fill();
    ctx.fillStyle = '#18244a'; rrect(-9, -15, 18, 30, 1.5); ctx.fill();
    ctx.restore();
    text('BITTE HANDY DREHEN', cx, cy + 16, 7, '#ffffff', 1);
    text('DAS SPIEL GEHT NUR QUER', cx, cy + 26, 4.6, '#9fb4e8', 1, false);
  }

  function drawLaden(f) {
    // Lade-Bild: Sonnenuntergang mit Palmen, Balken läuft mit
    if (V3.cv) V3.cv.style.display = 'none';
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H); for (const [p, c] of [[0, '#1b1045'], [0.38, '#7a1f7d'], [0.62, '#f0487c'], [0.8, '#ff9a5a'], [0.801, '#2a1050'], [1, '#120830']]) g.addColorStop(p, c);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, hy = H * 0.8, R = H * 0.3; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, hy); ctx.clip();
    const s = ctx.createLinearGradient(0, hy - R * 1.6, 0, hy); s.addColorStop(0, '#fff0a0'); s.addColorStop(1, '#ff4f86'); ctx.fillStyle = s; ctx.beginPath(); ctx.arc(cx, hy - R * 0.55, R, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0587c'; for (let i = 0; i < 6; i++) ctx.fillRect(cx - R, hy - 2 - i * R * 0.17, 2 * R, R * (0.075 - i * 0.011)); ctx.restore();
    ctx.fillStyle = '#ff7a8a'; for (let i = 0; i < 5; i++) { const w = R * (1.5 - i * 0.24) * (0.9 + 0.1 * sin(G.t * 2 + i)); ctx.globalAlpha = 0.5 - i * 0.08; ctx.fillRect(cx - w / 2, hy + 1.5 + i * 2.6, w, 0.9); } ctx.globalAlpha = 1;
    ctx.fillStyle = ctx.strokeStyle = '#1a0b36'; ctx.lineCap = 'round';
    for (const [x, h, d] of [[W * 0.12, H * 0.62, 1], [W * 0.21, H * 0.45, -1], [W * 0.88, H * 0.58, -1], [W * 0.80, H * 0.4, 1]]) {
      const tx = x + d * h * 0.14, ty = hy + 6 - h, w = sin(G.t * 0.9 + x) * 0.05; ctx.lineWidth = h * 0.035; ctx.beginPath(); ctx.moveTo(x, hy + 8); ctx.quadraticCurveTo(x, ty + h * 0.45, tx, ty); ctx.stroke();
      for (let i = 0; i < 9; i++) { const a = PI + (i - 0.5) / 7.5 * PI + w, l = h * 0.34; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + cos(a) * l * 0.6, ty + sin(a) * l * 0.75 - l * 0.12, tx + cos(a) * l, ty + sin(a) * l * 0.5 + l * 0.34); ctx.quadraticCurveTo(tx + cos(a) * l * 0.5, ty + sin(a) * l * 0.35 + l * 0.02, tx, ty + h * 0.02); ctx.fill(); }
    }
    text('MIAMI WIRD GELADEN', cx, H * 0.2, 8, '#ffffff', 1);
    const bw = W * 0.4, by = H * 0.9; ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(cx - bw / 2 - 1, by - 1, bw + 2, 6, 3); ctx.fill(); ctx.fillStyle = '#38e0d0'; rrect(cx - bw / 2, by, max(4, bw * f), 4, 2); ctx.fill();
    text('3D-MODELLE (CC BY 4.0): COMRADE1280, EVOLVEDUK, BAPTISTEBERARD, AITORTILLA01, OLLITEI, UNITYFAN777   FOTOS (CC0): POLY HAVEN, AMBIENTCG', cx, H * 0.972, 2.5, '#b9a6dc', 1, false);
  }

  function step(dt) {
    if (canvas.height > canvas.width) {          // hochkant: warten, bis das Handy quer ist
      G.t += clamp(dt, 0, 0.1);
      keys = 0; taps = [];
      if (G.state === PLAY) setPause(true);
      drawRotate();
      return;
    }
    if (store.view3d && !G.photo && (V3.ok || (!V3.tried && init3d())) && !V3.k.W3.fertig) {       // 3D-Welt lädt noch
      if (V3.k.W3.fehler) { V3.ok = false; V3.err = V3.k.W3.fehler; } else {
        G.t += clamp(dt, 0, 0.1); keyPressed = 0; taps = [];
        if (V3.k.W3.probe) draw(0.001);                 // alles geladen: verdeckt vorzeichnen, damit es danach nicht ruckelt
        if (V3.ok) { drawLaden(V3.k.W3.anteil); return; }
      }
    }
    G.frames++;
    G.fpsT += dt;
    if (G.fpsT >= 1.0) { G.fps = Math.round(G.frames / G.fpsT); G.frames = 0; G.fpsT = 0; }
    dt = clamp(dt, 0.001, 0.1);
    G.t += dt;
    if (G.t > 600.0) G.t -= 600.0;
    layoutPads();
    const playing = G.state === PLAY || G.state === CRASH;
    const th = playing ? readPads() : 0;
    pressed = keyPressed | (th & ~touchHeld);
    touchHeld = th;
    held = keys | th;
    keyPressed = 0;
    G.dpx = 0;

    const st = G.state;
    if (st === PLAY) {
      if (pressed & BTN_START) setPause(true);
      else updatePlay(dt);
    } else if (st === MENU) {
      updateMenu(dt);
    } else if (st === CRASH) {
      updateCrash(dt);
    } else if (pressed & BTN_START) {
      setPause(false);
    }
    if (G.toastT > 0) { G.toastT -= dt; if (G.toastT <= 0) G.toast = ''; }
    const play_ = G.state === PLAY;
    engineSound(G.state !== PAUSE ? G.v : 0.0, play_ && (held & BTN_A) !== 0 && G.arms < 2,
      play_ ? (G.boost ? 2 : (G.burn ? 1 : 0)) : 0, play_ ? G.skid : 0,
      G.scrape && G.state !== PAUSE && G.state !== MENU, car.dual);
    draw(dt);
    taps = [];
  }

  let last = 0;
  function frame(now) {
    const dt = last ? (now - last) / 1000 : 0.016;
    last = now;
    step(dt);
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {                      // App im Hintergrund: Pause und Ruhe
      setPause(true);
      keys = 0; pointers.clear();
      saveStore();
      if (ac) { try { ac.suspend(); } catch (e) { /* egal */ } }
    } else {
      last = 0;
    }
  });

  applyTuning();
  gotoMenu();
  window.__shown = () => shownTop(store.scooter);
  window.__game = { G, store, car, step, updatePlay, updateCrash, V3, setHeld: h => { held = h; pressed = 0; }, drueck: (h, q) => { held = h; pressed = q; }, SCOOTERS, packInfo, motorInfo, wsFactors, physics, physicsStoppie, physicsReal, physicsStoppieReal, geom, applyTuning };     // für Tests
  requestAnimationFrame(frame);
})();
