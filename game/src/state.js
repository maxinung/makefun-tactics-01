// Battle state: who stands where, whose activation is next, what happened.
// The initiative queue is rebuilt each round from unit speed, fastest first,
// so the strip on screen always shows the true upcoming order.

import { CLASSES, MISSIONS } from './config.js';
import { living } from './rules.js';

let nextId = 1;

function makeUnit(spec) {
  const cls = CLASSES[spec.kind];
  return {
    id: nextId++, kind: spec.kind, name: spec.name, side: cls.side,
    x: spec.x, y: spec.y, hp: cls.hp, maxHp: cls.hp,
    shield: 0, cooldown: 0, pinned: false, facing: cls.side === 'keeper' ? 1 : -1,
    drawX: spec.x, drawY: spec.y, flash: 0, bobSeed: Math.random() * Math.PI * 2,
  };
}

export function createBattle(missionIndex, seed = 1) {
  const mission = MISSIONS[missionIndex];
  nextId = 1;
  const battle = {
    missionIndex,
    mission,
    rows: mission.rows,
    units: [...mission.keepers.map(makeUnit), ...mission.ash.map(makeUnit)],
    round: 1,
    queue: [],
    activeId: null,
    phase: 'player', // player | enemy | won | lost
    moved: false,
    acted: false,
    skillArmed: false,
    cursor: { x: 1, y: 3 },
    hover: null,
    log: [],
    floaters: [],
    shots: [],
    shake: 0,
    rngState: (seed * 2654435761) >>> 0 || 12345,
    kills: 0,
    turnsTaken: 0,
  };
  startRound(battle);
  logLine(battle, `${mission.title} — ${mission.objective}`, 'story');
  return battle;
}

// Small deterministic generator: a given seed always rolls the same battle,
// which keeps playtests and screenshots honest.
export function roll(battle) {
  battle.rngState = (battle.rngState * 1664525 + 1013904223) >>> 0;
  return battle.rngState / 4294967296;
}

export function logLine(battle, text, tone = 'plain') {
  battle.log.unshift({ text, tone, round: battle.round });
  if (battle.log.length > 40) battle.log.length = 40;
}

export function startRound(battle) {
  battle.queue = living(battle)
    .slice()
    .sort((a, b) => CLASSES[b.kind].speed - CLASSES[a.kind].speed || a.id - b.id)
    .map((u) => u.id);
}

export function activeUnit(battle) {
  return battle.units.find((u) => u.id === battle.activeId) || null;
}

// Upcoming activations, current one first, wrapping into a fresh round
// preview once the queue runs dry.
export function upcomingOrder(battle, count = 9) {
  const ids = battle.queue.filter((id) => {
    const u = battle.units.find((v) => v.id === id);
    return u && u.hp > 0;
  });
  const order = ids.map((id) => battle.units.find((u) => u.id === id));
  if (order.length < count) {
    const nextRound = living(battle)
      .slice()
      .sort((a, b) => CLASSES[b.kind].speed - CLASSES[a.kind].speed || a.id - b.id);
    for (const u of nextRound) {
      if (order.length >= count) break;
      order.push(u);
    }
  }
  return order.slice(0, count);
}

export function checkBattleEnd(battle) {
  if (!living(battle, 'ash').length) {
    battle.phase = 'won';
    logLine(battle, 'The last ash-kin scatters. The lanterns hold.', 'good');
    return true;
  }
  if (!living(battle, 'keeper').length) {
    battle.phase = 'lost';
    logLine(battle, 'Every lantern gutters out. The ash takes the road.', 'bad');
    return true;
  }
  return false;
}
