export const STAT_KEYS = ['STR', 'GES', 'KON', 'INT', 'WEI', 'CHA'];

export const STAT_NAMES = {
  STR: 'Stärke',
  GES: 'Geschicklichkeit',
  KON: 'Konstitution',
  INT: 'Intelligenz',
  WEI: 'Weisheit',
  CHA: 'Charisma'
};

export const SKILLS = {
  Athletik: 'STR',
  Akrobatik: 'GES',
  Fingerfertigkeit: 'GES',
  Heimlichkeit: 'GES',
  'Arkane Kunde': 'INT',
  Geschichte: 'INT',
  Nachforschung: 'INT',
  Naturkunde: 'INT',
  Heilkunde: 'WEI',
  'Motiv erkennen': 'WEI',
  Überlebenskunst: 'WEI',
  Wahrnehmung: 'WEI',
  Auftreten: 'CHA',
  Einschüchtern: 'CHA',
  Täuschen: 'CHA',
  Überzeugen: 'CHA'
};

export const DND_RACES = {
  mensch: {
    id: 'mensch',
    name: 'Mensch',
    icon: '👤',
    bonuses: { STR: 1, GES: 1, WEI: 1 },
    traitName: 'Vielseitigkeit',
    traitDesc: 'Je +1 auf Stärke, Geschicklichkeit und Weisheit.'
  },
  elf: {
    id: 'elf',
    name: 'Elf',
    icon: '🧝',
    bonuses: { GES: 2, INT: 1 },
    traitName: 'Dunkelsicht & Feenblut',
    traitDesc: 'Sieht im Dunkeln, Vorteil gegen Bezauberung und immun gegen magischen Schlaf.'
  },
  zwerg: {
    id: 'zwerg',
    name: 'Zwerg',
    icon: '⛏️',
    bonuses: { KON: 2, STR: 2 },
    traitName: 'Zwergische Zähigkeit',
    traitDesc: 'Resistenz gegen Gift und +1 maximale HP pro Stufe.'
  },
  halbling: {
    id: 'halbling',
    name: 'Halbling',
    icon: '🍀',
    bonuses: { GES: 2, CHA: 1 },
    traitName: 'Glückspilz',
    traitDesc: 'Unheimliches Glück im entscheidenden Moment – wendig und mutig gegen Furcht.'
  },
  tiefling: {
    id: 'tiefling',
    name: 'Tiefling',
    icon: '😈',
    bonuses: { CHA: 2, INT: 1 },
    traitName: 'Höllisches Erbe',
    traitDesc: 'Dunkelsicht, Feuerresistenz und angeborene teuflische Präsenz.'
  },
  halbork: {
    id: 'halbork',
    name: 'Halb-Ork',
    icon: '🐗',
    bonuses: { STR: 2, KON: 1 },
    traitName: 'Unerbittliche Ausdauer',
    traitDesc: 'Bleibt einmal pro langer Rast bei 1 HP statt bewusstlos zu werden; wuchtige Krits.'
  },
  drachenbluetiger: {
    id: 'drachenbluetiger',
    name: 'Drachenblütiger',
    icon: '🐉',
    bonuses: { STR: 2, CHA: 1 },
    traitName: 'Odemwaffe (2W6)',
    traitDesc: 'Entfesselt einmal pro kurzer Rast einen elementaren Odem (2W6 Schaden) und besitzt Elementarresistenz.'
  },
  gnom: {
    id: 'gnom',
    name: 'Gnom',
    icon: '⚙️',
    bonuses: { INT: 2, KON: 1 },
    traitName: 'Gnomische List',
    traitDesc: 'Dunkelsicht und Vorteil auf geistige Rettungswürfe (INT/WEI/CHA) gegen Magie.'
  }
};

export const RACE_LIST = Object.values(DND_RACES);

export const DND_CLASSES = {
  barbar: {
    id: 'barbar',
    name: 'Barbar',
    icon: '🪓',
    tagline: 'Ungezähmte Wut & rohe Kraft',
    hitDie: 12,
    baseAc: 13,
    armorType: 'medium',
    baseStats: { STR: 15, GES: 12, KON: 14, INT: 8, WEI: 10, CHA: 10 },
    proficientSkills: ['Athletik', 'Einschüchtern', 'Überlebenskunst'],
    weapons: [
      { name: 'Zweihandaxt', dice: '1d12', stat: 'STR', type: 'Hieb' },
      { name: 'Wurfbeil', dice: '1d6', stat: 'STR', type: 'Wurf' }
    ],
    spellcasting: null,
    ability: {
      name: 'Kampfrausch',
      description: 'Halbiert erlittenen physischen Schaden und gibt +2 Schaden sowie Vorteil auf STR-Proben.'
    },
    startingInventory: ['Zweihandaxt', 'Wurfbeil (2x)', 'Fackel', 'Heiltrank'],
    startingGold: 15
  },
  barde: {
    id: 'barde',
    name: 'Barde',
    icon: '🎵',
    tagline: 'Magische Musik & scharfe Zunge',
    hitDie: 8,
    baseAc: 12,
    armorType: 'light',
    baseStats: { STR: 8, GES: 13, KON: 12, INT: 12, WEI: 10, CHA: 15 },
    proficientSkills: ['Auftreten', 'Überzeugen', 'Täuschen'],
    weapons: [
      { name: 'Rapier', dice: '1d8', stat: 'GES', type: 'Stich' },
      { name: 'Dolch', dice: '1d4', stat: 'GES', type: 'Stich' }
    ],
    spellcasting: {
      ability: 'CHA',
      slotsMax: 2,
      cantrips: ['Gehässiger Spott (1W4)', 'Kleine Illusion'],
      spells: ['Heilendes Wort (1W4+CHA)', 'Person bezaubern', 'Donnerwoge (2W8)']
    },
    ability: {
      name: 'Bardische Inspiration',
      description: 'Ermutigt einen Verbündeten – dessen nächster Wurf erhält +1W6 oder Vorteil.'
    },
    startingInventory: ['Laute', 'Rapier', 'Dietrich', 'Heiltrank'],
    startingGold: 25
  },
  kleriker: {
    id: 'kleriker',
    name: 'Kleriker',
    icon: '✨',
    tagline: 'Göttliche Heilung & Schutz',
    hitDie: 8,
    baseAc: 15,
    armorType: 'medium',
    baseStats: { STR: 13, GES: 10, KON: 14, INT: 10, WEI: 15, CHA: 11 },
    proficientSkills: ['Heilkunde', 'Motiv erkennen', 'Geschichte'],
    weapons: [
      { name: 'Streitkolben', dice: '1d6', stat: 'STR', type: 'Wucht' }
    ],
    spellcasting: {
      ability: 'WEI',
      slotsMax: 2,
      cantrips: ['Heilige Flamme (1W8)', 'Führung (+1W4)'],
      spells: ['Wunden heilen (1W8+WEI)', 'Segnen', 'Lenkendes Geschoss (4W6)']
    },
    ability: {
      name: 'Göttliche Macht fokussieren',
      description: 'Vertreibt Untote oder kanalisiert sofortige göttliche Heilung in der Not.'
    },
    startingInventory: ['Streitkolben', 'Heiliges Symbol', 'Schild', 'Heiltrank'],
    startingGold: 20
  },
  druide: {
    id: 'druide',
    name: 'Druide',
    icon: '🌿',
    tagline: 'Naturmagie & Tiergestalt',
    hitDie: 8,
    baseAc: 13,
    armorType: 'light',
    baseStats: { STR: 10, GES: 12, KON: 13, INT: 12, WEI: 15, CHA: 9 },
    proficientSkills: ['Naturkunde', 'Überlebenskunst', 'Wahrnehmung'],
    weapons: [
      { name: 'Eichenstab', dice: '1d6', stat: 'STR', type: 'Wucht' },
      { name: 'Sichel', dice: '1d4', stat: 'STR', type: 'Hieb' }
    ],
    spellcasting: {
      ability: 'WEI',
      slotsMax: 2,
      cantrips: ['Dornenpeitsche (1W6)', 'Druidenkunst'],
      spells: ['Verstricken', 'Wunden heilen (1W8+WEI)', 'Feenfeuer']
    },
    ability: {
      name: 'Tiergestalt',
      description: 'Verwandelt sich in ein Wildtier (Wolf, Rabe, Katze oder Bär) mit dessen Sinnen und Kraft.'
    },
    startingInventory: ['Eichenstab', 'Kräuterbeutel', 'Sichel', 'Heiltrank'],
    startingGold: 15
  },
  kaempfer: {
    id: 'kaempfer',
    name: 'Kämpfer',
    icon: '⚔️',
    tagline: 'Meister der Waffen & Taktik',
    hitDie: 10,
    baseAc: 16,
    armorType: 'heavy',
    baseStats: { STR: 15, GES: 13, KON: 14, INT: 10, WEI: 11, CHA: 9 },
    proficientSkills: ['Athletik', 'Wahrnehmung', 'Einschüchtern'],
    weapons: [
      { name: 'Langschwert', dice: '1d8', stat: 'STR', type: 'Hieb' },
      { name: 'Handarmbrust', dice: '1d6', stat: 'GES', type: 'Stich' }
    ],
    spellcasting: null,
    ability: {
      name: 'Tatendrang & Durchatmen',
      description: 'Führt eine zusätzliche Aktion in derselben Runde aus oder heilt sich kurz um 1W10 + Stufe.'
    },
    startingInventory: ['Langschwert', 'Schild', 'Seil (15m)', 'Heiltrank'],
    startingGold: 20
  },
  moench: {
    id: 'moench',
    name: 'Mönch',
    icon: '🥋',
    tagline: 'Innere Ruhe & blitzschnelle Schläge',
    hitDie: 8,
    baseAc: 13,
    armorType: 'light',
    baseStats: { STR: 10, GES: 15, KON: 13, INT: 10, WEI: 14, CHA: 8 },
    proficientSkills: ['Akrobatik', 'Heimlichkeit', 'Motiv erkennen'],
    weapons: [
      { name: 'Kampfstab', dice: '1d6', stat: 'GES', type: 'Wucht' },
      { name: 'Waffenloser Schlag', dice: '1d4', stat: 'GES', type: 'Wucht' }
    ],
    spellcasting: null,
    ability: {
      name: 'Schlaghagel (Ki)',
      description: 'Entfesselt zwei blitzschnelle Zusatzschläge, weicht Angriffen aus oder fängt Geschosse.'
    },
    startingInventory: ['Kampfstab', 'Wurfpfeile (5x)', 'Meditationstalisman', 'Heiltrank'],
    startingGold: 15
  },
  paladin: {
    id: 'paladin',
    name: 'Paladin',
    icon: '🛡️',
    tagline: 'Heiliger Eid & strahlende Klinge',
    hitDie: 10,
    baseAc: 16,
    armorType: 'heavy',
    baseStats: { STR: 15, GES: 10, KON: 13, INT: 8, WEI: 11, CHA: 14 },
    proficientSkills: ['Athletik', 'Überzeugen', 'Motiv erkennen'],
    weapons: [
      { name: 'Kriegshammer', dice: '1d8', stat: 'STR', type: 'Wucht' },
      { name: 'Wurfspeer', dice: '1d6', stat: 'STR', type: 'Stich' }
    ],
    spellcasting: {
      ability: 'CHA',
      slotsMax: 2,
      cantrips: [],
      spells: ['Göttliches Niederstrecken (+2W8)', 'Schild des Glaubens', 'Wunden heilen (1W8+CHA)']
    },
    ability: {
      name: 'Handauflegen',
      description: 'Heilt durch Berührung (5 × Stufe HP Pool) oder läutert Gift und Krankheit.'
    },
    startingInventory: ['Kriegshammer', 'Wappenschild', 'Fackel', 'Heiltrank'],
    startingGold: 20
  },
  waldlaeufer: {
    id: 'waldlaeufer',
    name: 'Waldläufer',
    icon: '🏹',
    tagline: 'Spurenleser & tödlicher Schütze',
    hitDie: 10,
    baseAc: 13,
    armorType: 'medium',
    baseStats: { STR: 11, GES: 15, KON: 13, INT: 10, WEI: 14, CHA: 9 },
    proficientSkills: ['Wahrnehmung', 'Überlebenskunst', 'Heimlichkeit'],
    weapons: [
      { name: 'Langbogen', dice: '1d8', stat: 'GES', type: 'Stich' },
      { name: 'Kurzschwert', dice: '1d6', stat: 'GES', type: 'Stich' }
    ],
    spellcasting: {
      ability: 'WEI',
      slotsMax: 2,
      cantrips: [],
      spells: ['Zeichen des Jägers (+1W6)', 'Gute Beere', 'Mit Tieren sprechen']
    },
    ability: {
      name: 'Zeichen des Jägers',
      description: 'Markiert eine Beute: +1W6 Extraschaden bei Treffern und Vorteil beim Spurenlesen.'
    },
    startingInventory: ['Langbogen', 'Jagdmesser', 'Fackel', 'Heiltrank'],
    startingGold: 20
  },
  schurke: {
    id: 'schurke',
    name: 'Schurke',
    icon: '🗡️',
    tagline: 'Heimlichkeit, Fallen & List',
    hitDie: 8,
    baseAc: 12,
    armorType: 'light',
    baseStats: { STR: 9, GES: 15, KON: 12, INT: 13, WEI: 10, CHA: 13 },
    proficientSkills: ['Heimlichkeit', 'Fingerfertigkeit', 'Täuschen'],
    weapons: [
      { name: 'Kurzschwert', dice: '1d6', stat: 'GES', type: 'Stich' },
      { name: 'Dolch', dice: '1d4', stat: 'GES', type: 'Stich' }
    ],
    spellcasting: null,
    ability: {
      name: 'Hinterhältiger Angriff',
      description: 'Verursacht +1W6 (steigt mit Stufe) Extraschaden bei Vorteil oder abgelenktem Ziel.'
    },
    startingInventory: ['Zwei Dolche', 'Diebeswerkzeug', 'Rauchbombe', 'Heiltrank'],
    startingGold: 30
  },
  zauberer: {
    id: 'zauberer',
    name: 'Zauberer',
    icon: '🔥',
    tagline: 'Angeborene rohe Magie',
    hitDie: 6,
    baseAc: 11,
    armorType: 'light',
    baseStats: { STR: 8, GES: 13, KON: 14, INT: 10, WEI: 11, CHA: 15 },
    proficientSkills: ['Arkane Kunde', 'Überzeugen'],
    weapons: [
      { name: 'Dolch', dice: '1d4', stat: 'GES', type: 'Stich' }
    ],
    spellcasting: {
      ability: 'CHA',
      slotsMax: 2,
      cantrips: ['Feuerpfeil (1W10)', 'Froststrahl (1W8)'],
      spells: ['Magisches Geschoss (3W4+3)', 'Brennende Hände (3W6)', 'Schild (+5 RK)']
    },
    ability: {
      name: 'Metamagie',
      description: 'Verstärkt einen Zauber (trifft zwei Ziele, doppelte Reichweite oder völlig lautlos).'
    },
    startingInventory: ['Arkaner Kristall', 'Dolch', 'Leuchtstein', 'Heiltrank'],
    startingGold: 20
  },
  hexenmeister: {
    id: 'hexenmeister',
    name: 'Hexenmeister',
    icon: '👁️',
    tagline: 'Verbotener Pakt & dunkle Macht',
    hitDie: 8,
    baseAc: 12,
    armorType: 'light',
    baseStats: { STR: 9, GES: 13, KON: 13, INT: 12, WEI: 10, CHA: 15 },
    proficientSkills: ['Arkane Kunde', 'Täuschen', 'Einschüchtern'],
    weapons: [
      { name: 'Ritualdolch', dice: '1d4', stat: 'GES', type: 'Stich' }
    ],
    spellcasting: {
      ability: 'CHA',
      slotsMax: 2,
      cantrips: ['Schauriger Strahl (1W10)', 'Kleine Illusion'],
      spells: ['Verhexen (+1W6)', 'Höllischer Tadel (2W10)', 'Rüstung von Agathys']
    },
    ability: {
      name: 'Paktmagie',
      description: 'Entfesselt dunkle Patron-Macht und gewinnt Pakt-Zauberplätze bereits nach kurzer Rast zurück.'
    },
    startingInventory: ['Pakt-Grimoire', 'Ritualdolch', 'Schwarze Kerze', 'Heiltrank'],
    startingGold: 20
  },
  magier: {
    id: 'magier',
    name: 'Magier',
    icon: '📖',
    tagline: 'Studierte Arkankunst & Wissen',
    hitDie: 6,
    baseAc: 11,
    armorType: 'light',
    baseStats: { STR: 8, GES: 13, KON: 12, INT: 15, WEI: 13, CHA: 10 },
    proficientSkills: ['Arkane Kunde', 'Nachforschung', 'Geschichte'],
    weapons: [
      { name: 'Zauberstab', dice: '1d6', stat: 'STR', type: 'Wucht' }
    ],
    spellcasting: {
      ability: 'INT',
      slotsMax: 2,
      cantrips: ['Feuerpfeil (1W10)', 'Magierhand'],
      spells: ['Magisches Geschoss (3W4+3)', 'Magierüstung', 'Schlaf', 'Magie entdecken']
    },
    ability: {
      name: 'Arkane Erholung',
      description: 'Durchschaut magische Rätsel und gewinnt einmal pro kurzer Rast einen Zauberplatz zurück.'
    },
    startingInventory: ['Zauberbuch', 'Zauberstab', 'Kreide & Pergament', 'Heiltrank'],
    startingGold: 25
  }
};

export const CLASS_LIST = Object.values(DND_CLASSES);

export function getModifier(score) {
  return Math.floor(((Number(score) || 10) - 10) / 2);
}

export function getProficiencyBonus(level = 1) {
  return 2 + Math.floor((Math.max(1, Number(level) || 1) - 1) / 4);
}

export function getXpThreshold(level = 1) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const table = {
    1: 100,
    2: 250,
    3: 450,
    4: 700,
    5: 1000
  };
  if (table[lv]) return table[lv];
  return 1000 + (lv - 5) * 400;
}

export const BACKSTORY_PROMPTS = [
  'Ich trage eine versiegelte Botschaft bei mir, deren Empfänger spurlos verschwunden ist.',
  'Mein Heimatdorf wurde vor Jahren von einem seltsamen Nebel verschluckt – ich suche nach Antworten.',
  'Ich schulde einer mächtigen Diebesgilde einen Gefallen und halte mich lieber in Bewegung.',
  'Ein uraltes Artefakt, das ich einst fand, flüstert mir manchmal im Traum kryptische Warnungen zu.',
  'Ich bin aus einer angesehenen Familie geflohen, um mir meinen eigenen Namen als Abenteurer zu machen.',
  'Ein geheimnisvoller Fremder rettete mir einst das Leben und hinterließ nur ein zerbrochenes Medaillon.',
  'Ich sammle vergessene Legenden und Lieder – und will endlich selbst Teil einer großen Geschichte werden.',
  'Nach einer verlorenen Schlacht schwor ich, nie wieder zuzulassen, dass Unschuldige schutzlos bleiben.',
  'Ich habe einen Pakt oder Schwur abgelegt, dessen Preis ich noch nicht vollständig verstehe.',
  'Auf der Suche nach meiner verschollenen Schwester führt jede Spur in die dunkelsten Tavernen des Reiches.'
];

export const SHOP_CATALOG = [
  {
    id: 'heiltrank',
    name: 'Heiltrank',
    icon: '🧪',
    category: 'trank',
    slot: null,
    rarity: 'common',
    price: 25,
    sellPrice: 12,
    healDice: '2d4+2',
    consumable: true,
    description: 'Stellt sofort 2W4+2 HP wieder her (direkt im Held-Tab trinkbar).'
  },
  {
    id: 'starker_heiltrank',
    name: 'Starker Heiltrank',
    icon: '⚗️',
    category: 'trank',
    slot: null,
    rarity: 'rare',
    price: 60,
    sellPrice: 30,
    healDice: '4d4+4',
    consumable: true,
    description: 'Stellt sofort 4W4+4 HP wieder her (direkt im Held-Tab trinkbar).'
  },
  {
    id: 'gegengift',
    name: 'Gegengift',
    icon: '💚',
    category: 'trank',
    slot: null,
    rarity: 'uncommon',
    price: 20,
    sellPrice: 10,
    consumable: true,
    description: 'Neutralisiert sofort Gift und entfernt den Zustand „Vergiftet“.'
  },
  {
    id: 'fackeln',
    name: 'Fackel-Bündel (3x)',
    icon: '🔥',
    category: 'ausruestung',
    slot: null,
    rarity: 'common',
    price: 5,
    sellPrice: 2,
    description: 'Drei robuste Pechfackeln für dunkle Gewölbe und Höhlen.'
  },
  {
    id: 'seil_haken',
    name: 'Seil & Kletterhaken',
    icon: '🪢',
    category: 'ausruestung',
    slot: null,
    rarity: 'common',
    price: 15,
    sellPrice: 7,
    description: '15 Meter Hanfseil mit eisernem Enterhaken für steile Mauern und Abgründe.'
  },
  {
    id: 'rauchbombe',
    name: 'Rauchbombe',
    icon: '💨',
    category: 'ausruestung',
    slot: null,
    rarity: 'uncommon',
    price: 20,
    sellPrice: 10,
    consumable: true,
    description: 'Hüllt einen Bereich sofort in dichten Rauch – ideal für Flucht oder Hinterhalt.'
  },
  {
    id: 'langschwert_plus1',
    name: 'Meisterwerk-Langschwert +1',
    icon: '⚔️',
    category: 'waffe',
    slot: 'weapon',
    rarity: 'rare',
    price: 75,
    sellPrice: 37,
    damageDice: '1d8+1',
    damageStat: 'STR',
    damageType: 'Hieb',
    attackBonus: 1,
    description: 'Perfekt geschmiedete Klinge (1W8+1 Hieb, +1 Treffer, STR).',
    weapon: { name: 'Meisterwerk-Langschwert +1', dice: '1d8+1', stat: 'STR', type: 'Hieb' }
  },
  {
    id: 'zweihandaxt_plus1',
    name: 'Meisterwerk-Zweihandaxt +1',
    icon: '🪓',
    category: 'waffe',
    slot: 'weapon',
    rarity: 'rare',
    price: 85,
    sellPrice: 42,
    damageDice: '1d12+1',
    damageStat: 'STR',
    damageType: 'Hieb',
    attackBonus: 1,
    description: 'Wuchtige Kampfaxt mit messerscharfer Schneide (1W12+1 Hieb, +1 Treffer, STR).',
    weapon: { name: 'Meisterwerk-Zweihandaxt +1', dice: '1d12+1', stat: 'STR', type: 'Hieb' }
  },
  {
    id: 'elbenbogen_plus1',
    name: 'Elben-Langbogen +1',
    icon: '🏹',
    category: 'waffe',
    slot: 'weapon',
    rarity: 'rare',
    price: 80,
    sellPrice: 40,
    damageDice: '1d8+1',
    damageStat: 'GES',
    damageType: 'Stich',
    attackBonus: 1,
    description: 'Leichter Eschenbogen aus Elbenhand (1W8+1 Stich, +1 Treffer, GES).',
    weapon: { name: 'Elben-Langbogen +1', dice: '1d8+1', stat: 'GES', type: 'Stich' }
  },
  {
    id: 'silberdolch_plus1',
    name: 'Silberdolch +1',
    icon: '🗡️',
    category: 'waffe',
    slot: 'weapon',
    rarity: 'uncommon',
    price: 55,
    sellPrice: 27,
    damageDice: '1d4+1',
    damageStat: 'GES',
    damageType: 'Stich',
    attackBonus: 1,
    description: 'Versilberte Klinge, tödlich für Untote & Werwesen (1W4+1 Stich, +1 Treffer, GES).',
    weapon: { name: 'Silberdolch +1', dice: '1d4+1', stat: 'GES', type: 'Stich' }
  },
  {
    id: 'lederrue_plus1',
    name: 'Beschlagene Lederrüstung +1 RK',
    icon: '🦺',
    category: 'ruestung',
    slot: 'armor',
    rarity: 'rare',
    price: 50,
    sellPrice: 25,
    acBonus: 1,
    description: 'Gehärtetes Leder mit Nieten – erhöht deine RK beim Ausrüsten um +1.'
  },
  {
    id: 'runenschild_plus1',
    name: 'Runenschild +1 RK',
    icon: '🛡️',
    category: 'ruestung',
    slot: 'armor',
    rarity: 'rare',
    price: 65,
    sellPrice: 32,
    acBonus: 1,
    description: 'Eichenschild mit Schutzrunen – erhöht deine RK beim Ausrüsten um +1.'
  },
  {
    id: 'amulett_wachsam',
    name: 'Amulett der Wachsamkeit',
    icon: '🧿',
    category: 'magie',
    slot: 'trinket',
    rarity: 'epic',
    price: 70,
    sellPrice: 35,
    description: 'Pulsiert warm auf der Brust, sobald Hinterhalte oder Fallen in der Nähe lauern.'
  },
  {
    id: 'rolle_feuerball',
    name: 'Schriftrolle: Feuerball',
    icon: '📜',
    category: 'magie',
    slot: null,
    rarity: 'epic',
    price: 45,
    sellPrice: 22,
    damageDice: '6d6',
    damageType: 'Feuer',
    consumable: true,
    description: 'Einmalige Schriftrolle – entfesselt einen mächtigen Feuerball (6W6 Feuerschaden).'
  }
];

const BASE_ITEM_ENTRIES = [
  { name: 'Zweihandaxt', icon: '🪓', category: 'waffe', slot: 'weapon', rarity: 'common', price: 30, sellPrice: 15, damageDice: '1d12', damageStat: 'STR', damageType: 'Hieb', description: 'Schwere zweihändige Streitaxt für verheerende Hiebe.' },
  { name: 'Langschwert', icon: '⚔️', category: 'waffe', slot: 'weapon', rarity: 'common', price: 15, sellPrice: 7, damageDice: '1d8', damageStat: 'STR', damageType: 'Hieb', description: 'Vielseitige, gut ausbalancierte Ritterklinge.' },
  { name: 'Langbogen', icon: '🏹', category: 'waffe', slot: 'weapon', rarity: 'common', price: 50, sellPrice: 25, damageDice: '1d8', damageStat: 'GES', damageType: 'Stich', description: 'Präziser Jagd- und Kriegsbogen mit hoher Reichweite.' },
  { name: 'Rapier', icon: '🤺', category: 'waffe', slot: 'weapon', rarity: 'common', price: 25, sellPrice: 12, damageDice: '1d8', damageStat: 'GES', damageType: 'Stich', description: 'Elegante Stichwaffe für flinke Duellanten.' },
  { name: 'Streitkolben', icon: '🔨', category: 'waffe', slot: 'weapon', rarity: 'common', price: 10, sellPrice: 5, damageDice: '1d6', damageStat: 'STR', damageType: 'Wucht', description: 'Massiver eiserner Kolben, gefürchtet von Untoten.' },
  { name: 'Eichenstab', icon: '🌿', category: 'waffe', slot: 'weapon', rarity: 'common', price: 8, sellPrice: 4, damageDice: '1d6', damageStat: 'STR', damageType: 'Wucht', description: 'Knorriger Druidenstab aus uraltem Eichenholz.' },
  { name: 'Kampfstab', icon: '🥋', category: 'waffe', slot: 'weapon', rarity: 'common', price: 8, sellPrice: 4, damageDice: '1d6', damageStat: 'GES', damageType: 'Wucht', description: 'Leichter, federnder Mönchsstab für wirbelnde Schlagserien.' },
  { name: 'Kriegshammer', icon: '⚒️', category: 'waffe', slot: 'weapon', rarity: 'common', price: 15, sellPrice: 7, damageDice: '1d8', damageStat: 'STR', damageType: 'Wucht', description: 'Wuchtiger Hammer, der selbst Plattenrüstungen erschüttert.' },
  { name: 'Zwei Dolche', icon: '🗡️', category: 'waffe', slot: 'weapon', rarity: 'common', price: 10, sellPrice: 5, damageDice: '1d6', damageStat: 'GES', damageType: 'Stich', description: 'Ein Paar blitzschneller, lautloser Klingen für den Nahkampf.' },
  { name: 'Dolch', icon: '🗡️', category: 'waffe', slot: 'weapon', rarity: 'common', price: 4, sellPrice: 2, damageDice: '1d4', damageStat: 'GES', damageType: 'Stich', description: 'Handlicher Dolch – leicht zu verbergen oder zu werfen.' },
  { name: 'Jagdmesser', icon: '🔪', category: 'waffe', slot: 'weapon', rarity: 'common', price: 6, sellPrice: 3, damageDice: '1d6', damageStat: 'GES', damageType: 'Stich', description: 'Scharfes Waldläufermesser für Kampf und Wildnis.' },
  { name: 'Sichel', icon: '🌙', category: 'waffe', slot: 'weapon', rarity: 'common', price: 5, sellPrice: 2, damageDice: '1d4', damageStat: 'STR', damageType: 'Hieb', description: 'Gebogene Klinge zum Ernten seltener Kräuter und zur Verteidigung.' },
  { name: 'Wurfbeil (2x)', icon: '🪓', category: 'waffe', slot: 'weapon', rarity: 'common', price: 10, sellPrice: 5, damageDice: '1d6', damageStat: 'STR', damageType: 'Wurf', description: 'Zwei leichte Beile, perfekt für den Nah- und Fernwurf.' },
  { name: 'Wurfpfeile (5x)', icon: '🎯', category: 'waffe', slot: 'weapon', rarity: 'common', price: 5, sellPrice: 2, damageDice: '1d4', damageStat: 'GES', damageType: 'Stich', description: 'Fünf fein gewichtete Wurfpfeile für präzise Fernangriffe.' },
  { name: 'Zauberstab', icon: '🪄', category: 'waffe', slot: 'weapon', rarity: 'uncommon', price: 20, sellPrice: 10, damageDice: '1d6', damageStat: 'INT', damageType: 'Arkan', description: 'Arkaner Fokusstab zum Kanalisieren mächtiger Zauber.' },
  { name: 'Ritualdolch', icon: '🩸', category: 'waffe', slot: 'weapon', rarity: 'uncommon', price: 18, sellPrice: 9, damageDice: '1d4', damageStat: 'GES', damageType: 'Stich', description: 'Mit Runen gravierte Klinge für finstere Pakt-Rituale.' },
  { name: 'Zauberbuch', icon: '📖', category: 'magie', slot: 'trinket', rarity: 'uncommon', price: 50, sellPrice: 25, description: 'Ledergebundenes Grimoire voller arkaner Formeln und Notizen.' },
  { name: 'Arkaner Kristall', icon: '💎', category: 'magie', slot: 'trinket', rarity: 'uncommon', price: 30, sellPrice: 15, description: 'Schimmernder Fokus-Kristall, der rohe Zaubermacht bündelt.' },
  { name: 'Pakt-Grimoire', icon: '👁️', category: 'magie', slot: 'trinket', rarity: 'uncommon', price: 35, sellPrice: 17, description: 'Unheimliches Buch voller Flüster-Runen deines Patrons.' },
  { name: 'Heiliges Symbol', icon: '✨', category: 'magie', slot: 'trinket', rarity: 'common', price: 15, sellPrice: 7, description: 'Geweihtes Amulett zur Kanalisierung göttlicher Wunder.' },
  { name: 'Meditationstalisman', icon: '☯️', category: 'magie', slot: 'trinket', rarity: 'common', price: 15, sellPrice: 7, description: 'Geschnitzter Holz-Talisman, der Geist und Ki zentriert.' },
  { name: 'Leuchtstein', icon: '🔮', category: 'magie', slot: 'trinket', rarity: 'uncommon', price: 20, sellPrice: 10, description: 'Glüht auf Befehl wie eine sanfte Laterne ohne Feuer.' },
  { name: 'Schild', icon: '🛡️', category: 'ruestung', slot: 'armor', rarity: 'common', price: 10, sellPrice: 5, acBonus: 0, description: 'Robuster Holzschild mit Eisenbeschlag (bereits in deiner Start-RK enthalten).' },
  { name: 'Wappenschild', icon: '🛡️', category: 'ruestung', slot: 'armor', rarity: 'uncommon', price: 20, sellPrice: 10, acBonus: 0, description: 'Polierter Stahl-Wappenschild deines Ordens (bereits in deiner Start-RK enthalten).' },
  { name: 'Laute', icon: '🎵', category: 'ausruestung', slot: 'trinket', rarity: 'common', price: 35, sellPrice: 17, description: 'Fein gestimmte Bardenlaute für magische Melodien und Tavernenlieder.' },
  { name: 'Diebeswerkzeug', icon: '🗝️', category: 'ausruestung', slot: null, rarity: 'common', price: 25, sellPrice: 12, description: 'Feine Dietriche, Spanner und Zangen zum Knacken von Schlössern und Fallen.' },
  { name: 'Dietrich', icon: '🔓', category: 'ausruestung', slot: null, rarity: 'common', price: 10, sellPrice: 5, description: 'Schlanker Metalldietrich für verschlossene Truhen und Türen.' },
  { name: 'Kräuterbeutel', icon: '🌿', category: 'ausruestung', slot: null, rarity: 'common', price: 12, sellPrice: 6, description: 'Duftender Beutel voller Heilkräuter, Moose und Wurzeln.' },
  { name: 'Fackel', icon: '🔥', category: 'ausruestung', slot: null, rarity: 'common', price: 2, sellPrice: 1, description: 'Spendet warmes Licht in dunklen Verliesen und vertreibt Schatten.' },
  { name: 'Seil (15m)', icon: '🪢', category: 'ausruestung', slot: null, rarity: 'common', price: 8, sellPrice: 4, description: 'Reißfestes Hanfseil zum Klettern, Sichern und Fesseln.' },
  { name: 'Schwarze Kerze', icon: '🕯️', category: 'ausruestung', slot: null, rarity: 'common', price: 6, sellPrice: 3, description: 'Brennt mit kühler, violetter Flamme bei okkulten Ritualen.' },
  { name: 'Kreide & Pergament', icon: '📝', category: 'ausruestung', slot: null, rarity: 'common', price: 4, sellPrice: 2, description: 'Zum Markieren von Labyrinth-Wegen und Zeichnen von Bannkreisen.' },
  { name: 'Segen des Mondkelchs', icon: '🌙', category: 'magie', slot: 'trinket', rarity: 'legendary', price: 150, sellPrice: 75, acBonus: 1, description: 'Legendärer Mondlicht-Segen: gewährt +1 RK und schützt seinen Träger in dunkelster Stunde.' }
];

export const ITEM_CATALOG = {};
for (const entry of BASE_ITEM_ENTRIES) {
  ITEM_CATALOG[entry.name.toLowerCase()] = { ...entry };
}
for (const shopItem of SHOP_CATALOG) {
  ITEM_CATALOG[shopItem.name.toLowerCase()] = {
    name: shopItem.name,
    icon: shopItem.icon || '🎒',
    category: shopItem.category || 'ausruestung',
    slot: shopItem.slot ?? null,
    rarity: shopItem.rarity || 'common',
    price: shopItem.price,
    sellPrice: shopItem.sellPrice ?? Math.max(1, Math.floor(shopItem.price * 0.5)),
    description: shopItem.description,
    ...(shopItem.damageDice ? { damageDice: shopItem.damageDice } : {}),
    ...(shopItem.damageStat ? { damageStat: shopItem.damageStat } : {}),
    ...(shopItem.damageType ? { damageType: shopItem.damageType } : {}),
    ...(typeof shopItem.attackBonus === 'number' ? { attackBonus: shopItem.attackBonus } : {}),
    ...(typeof shopItem.acBonus === 'number' ? { acBonus: shopItem.acBonus } : {}),
    ...(shopItem.healDice ? { healDice: shopItem.healDice } : {}),
    ...(shopItem.consumable ? { consumable: true } : {})
  };
}

export function getItemDetails(itemName) {
  const raw = String(itemName || '').trim();
  const lower = raw.toLowerCase();
  if (ITEM_CATALOG[lower]) {
    return { ...ITEM_CATALOG[lower] };
  }

  // Partial keyword fallback for custom GM loot
  if (/(schwert|axt|bogen|dolch|messer|hammer|kolben|speer|klinge|stab|armbrust)/i.test(lower)) {
    const plusMatch = lower.match(/\+(\d+)/);
    const bonus = plusMatch ? parseInt(plusMatch[1], 10) : 0;
    return {
      name: raw,
      icon: '⚔️',
      category: 'waffe',
      slot: 'weapon',
      rarity: bonus >= 2 ? 'epic' : bonus === 1 ? 'rare' : 'uncommon',
      price: 25 + bonus * 45,
      sellPrice: 12 + bonus * 22,
      damageDice: bonus ? `1d8+${bonus}` : '1d8',
      damageStat: /(bogen|dolch|armbrust|rapier)/i.test(lower) ? 'GES' : 'STR',
      damageType: 'Hieb',
      ...(bonus ? { attackBonus: bonus } : {}),
      description: 'Besondere Abenteurer-Waffe aus deiner Reise.'
    };
  }
  if (/(rüstung|schild|helm|panzer|kettenhemd)/i.test(lower)) {
    const plusMatch = lower.match(/\+(\d+)/);
    const bonus = plusMatch ? parseInt(plusMatch[1], 10) : 1;
    return {
      name: raw,
      icon: '🛡️',
      category: 'ruestung',
      slot: 'armor',
      rarity: bonus >= 2 ? 'epic' : 'rare',
      price: 40 + bonus * 30,
      sellPrice: 20 + bonus * 15,
      acBonus: bonus,
      description: `Schützendes Rüstungsstück (+${bonus} RK beim Ausrüsten).`
    };
  }
  if (/(trank|elixier|phiol|gegengift)/i.test(lower)) {
    return {
      name: raw,
      icon: '🧪',
      category: 'trank',
      slot: null,
      rarity: 'uncommon',
      price: 25,
      sellPrice: 12,
      consumable: true,
      description: 'Alchemistisches Gebräu für brenzlige Momente.'
    };
  }
  if (/(amulett|ring|talisman|medaillon|segen|kelch|anhänger|krone)/i.test(lower)) {
    return {
      name: raw,
      icon: '🧿',
      category: 'magie',
      slot: 'trinket',
      rarity: 'rare',
      price: 45,
      sellPrice: 22,
      description: 'Geheimnisvolles Schmuckstück mit spürbarer Aura.'
    };
  }
  if (/(schriftrolle|buch|grimoire|kristall|rune)/i.test(lower)) {
    return {
      name: raw,
      icon: '📜',
      category: 'magie',
      slot: null,
      rarity: 'uncommon',
      price: 30,
      sellPrice: 15,
      description: 'Arkanes Fundstück mit geheimnisvollen Inschriften.'
    };
  }

  return {
    name: raw || 'Gegenstand',
    icon: '🎒',
    category: 'ausruestung',
    slot: null,
    rarity: 'uncommon',
    price: 15,
    sellPrice: 7,
    description: 'Nützlicher Gegenstand aus deinem Abenteuer.'
  };
}

export const AVATAR_ICONS = [
  '🪓',
  '🎵',
  '✨',
  '🌿',
  '⚔️',
  '🥋',
  '🛡️',
  '🏹',
  '🗡️',
  '🔥',
  '👁️',
  '📖',
  '🧙',
  '🧝',
  '🐉',
  '🐺'
];
