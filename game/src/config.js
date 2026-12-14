// Lanternfall roster, terrain table and the three hand-built battlefields.
// Everything the rules need to know about a class lives in one place here.

export const BOARD_W = 11;
export const BOARD_H = 8;

export const TERRAIN = {
  '.': { name: 'Meadow', move: 1, cover: 0, blurb: 'Open grass. No cover.' },
  f: { name: 'Pinewood', move: 2, cover: 25, blurb: 'Trees: 25% harder to hit, slow to cross.' },
  h: { name: 'Lantern Hill', move: 2, cover: 10, blurb: 'High ground: +1 range and +2 damage for shooters.' },
  '~': { name: 'Moonwater', move: 99, cover: 0, blurb: 'Too deep to wade. Blocks movement.' },
  '*': { name: 'Ember Vent', move: 1, cover: 0, blurb: 'Ending a turn here burns for 3.' },
  '+': { name: 'Wayside Shrine', move: 1, cover: 10, blurb: 'Ending a turn here restores 4 HP.' },
  '#': { name: 'Old Wall', move: 99, cover: 0, blurb: 'Broken stone. Nobody crosses.' },
};

// side: 'keeper' is the player squad, 'ash' is the opposing force.
// range is [nearest, farthest] in Manhattan tiles; move is tiles per turn.
export const CLASSES = {
  warden: {
    title: 'Warden', glyph: 'W', side: 'keeper', hp: 34, move: 4, range: [1, 1],
    damage: 10, accuracy: 92, speed: 5, armour: 3, colour: '#f2b04e', dark: '#8a5a1d',
    weapon: 'Bell Mace',
    skill: { name: 'Aegis Bell', key: 'Q', cooldown: 3, kind: 'shield', range: [0, 2],
      blurb: 'Ring the bell: an ally within 2 gains a 10-point shield.' },
  },
  sparkbow: {
    title: 'Sparkbow', glyph: 'S', side: 'keeper', hp: 22, move: 4, range: [2, 4],
    damage: 9, accuracy: 90, speed: 8, armour: 0, colour: '#6fd3c9', dark: '#2c7a72',
    weapon: 'Ember Longbow',
    skill: { name: 'Pinning Shot', key: 'Q', cooldown: 3, kind: 'pin', range: [2, 4],
      blurb: 'A barbed arrow: 5 damage and the target loses its next move.' },
  },
  cinderwitch: {
    title: 'Cinderwitch', glyph: 'C', side: 'keeper', hp: 20, move: 3, range: [1, 3],
    damage: 8, accuracy: 92, speed: 6, armour: 0, colour: '#c99bf2', dark: '#6d4396',
    weapon: 'Cinder Fan',
    skill: { name: 'Ashbloom', key: 'Q', cooldown: 4, kind: 'blast', range: [1, 3],
      blurb: 'Bloom of ash: 6 damage to a tile and everything beside it.' },
  },
  mothrunner: {
    title: 'Mothrunner', glyph: 'M', side: 'keeper', hp: 24, move: 6, range: [1, 1],
    damage: 8, accuracy: 95, speed: 10, armour: 1, colour: '#a8e063', dark: '#4d7c2a',
    weapon: 'Twin Sickles',
    skill: { name: 'Mothstep', key: 'Q', cooldown: 2, kind: 'dash', range: [0, 0],
      blurb: 'Flutter up to 3 extra tiles, then still act.' },
  },
  ashimp: {
    title: 'Ash Imp', glyph: 'i', side: 'ash', hp: 12, move: 5, range: [1, 1],
    damage: 4, accuracy: 80, speed: 9, armour: 0, colour: '#e4572e', dark: '#7c2d12',
    weapon: 'Soot Claws', skill: null,
  },
  sootarcher: {
    title: 'Soot Archer', glyph: 'a', side: 'ash', hp: 14, move: 4, range: [2, 4],
    damage: 5, accuracy: 78, speed: 7, armour: 0, colour: '#d64560', dark: '#6e1f30',
    weapon: 'Charred Bow', skill: null,
  },
  cinderbrute: {
    title: 'Cinder Brute', glyph: 'B', side: 'ash', hp: 28, move: 3, range: [1, 1],
    damage: 8, accuracy: 76, speed: 3, armour: 2, colour: '#93392b', dark: '#4a1a12',
    weapon: 'Slag Fist', skill: null,
  },
  hexmoth: {
    title: 'Hexmoth', glyph: 'x', side: 'ash', hp: 16, move: 4, range: [1, 3],
    damage: 4, accuracy: 82, speed: 6, armour: 0, colour: '#7a4fd0', dark: '#3c2470',
    weapon: 'Hex Dust', skill: null,
  },
};

const spawn = (kind, name, x, y) => ({ kind, name, x, y });

export const MISSIONS = [
  {
    id: 'ford',
    title: 'Mission 1 · The Moonwater Ford',
    objective: 'Drive every ash-kin from the ford.',
    rows: [
      '....f..f...',
      '..f....h.f.',
      '.....~~....',
      '.f...~~..f.',
      '....*~~....',
      '..h....f...',
      '.f...~~..+.',
      '....f......',
    ],
    keepers: [
      spawn('warden', 'Bram', 1, 3), spawn('sparkbow', 'Tila', 0, 5),
      spawn('cinderwitch', 'Noor', 1, 6), spawn('mothrunner', 'Pip', 2, 4),
    ],
    ash: [
      spawn('ashimp', 'Skit', 8, 2), spawn('ashimp', 'Rook', 9, 4),
      spawn('sootarcher', 'Vex', 10, 1), spawn('sootarcher', 'Mire', 9, 6),
      spawn('cinderbrute', 'Ghor', 8, 5), spawn('hexmoth', 'Lace', 10, 3),
    ],
  },
  {
    id: 'shrine',
    title: 'Mission 2 · Shrine of the Ninth Bell',
    objective: 'Hold the shrine road. Fell the whole ash host.',
    rows: [
      '..f..#...f.',
      '.....#..h..',
      '.h...#.....',
      '....f..f.*.',
      '..*....f...',
      '.....#..f..',
      '.f...+#....',
      '....f..~~..',
    ],
    keepers: [
      spawn('warden', 'Bram', 1, 4), spawn('sparkbow', 'Tila', 0, 2),
      spawn('cinderwitch', 'Noor', 1, 6), spawn('mothrunner', 'Pip', 2, 3),
    ],
    ash: [
      spawn('ashimp', 'Skit', 7, 1), spawn('ashimp', 'Rook', 8, 4),
      spawn('ashimp', 'Nib', 9, 6), spawn('sootarcher', 'Vex', 10, 2),
      spawn('sootarcher', 'Mire', 10, 5), spawn('cinderbrute', 'Ghor', 8, 3),
      spawn('hexmoth', 'Lace', 9, 0),
    ],
  },
  {
    id: 'vent',
    title: 'Mission 3 · The Ventfield',
    objective: 'Cross the vents and break the ash host for good.',
    rows: [
      '.f..*...h..',
      '....f..*...',
      '..h....f.f.',
      '.*...~~....',
      '.....~~..*.',
      '.f...~~....',
      '....*...+f.',
      '..f....f...',
    ],
    keepers: [
      spawn('warden', 'Bram', 1, 3), spawn('sparkbow', 'Tila', 0, 5),
      spawn('cinderwitch', 'Noor', 1, 1), spawn('mothrunner', 'Pip', 2, 6),
    ],
    ash: [
      spawn('ashimp', 'Skit', 8, 1), spawn('ashimp', 'Rook', 9, 5),
      spawn('ashimp', 'Nib', 7, 6), spawn('sootarcher', 'Vex', 10, 0),
      spawn('sootarcher', 'Mire', 10, 4), spawn('cinderbrute', 'Ghor', 8, 3),
      spawn('cinderbrute', 'Ulm', 9, 7), spawn('hexmoth', 'Lace', 10, 2),
    ],
  },
];
