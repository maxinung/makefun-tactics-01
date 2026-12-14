// Resolving orders: movement, strikes, skills, and the end of an activation.
// Every outcome writes a log line that says why it happened.

import { CLASSES } from './config.js';
import { forecast, manhattan, terrainAt, tileAt } from './rules.js';
import { checkBattleEnd, logLine, roll } from './state.js';
import { playTone } from './audio.js';

export function addFloater(battle, x, y, text, colour) {
  battle.floaters.push({ x, y, text, colour, born: performance.now() });
}

function hurt(battle, target, amount, sourceLabel) {
  let left = amount;
  if (target.shield > 0) {
    const soaked = Math.min(target.shield, left);
    target.shield -= soaked;
    left -= soaked;
    if (soaked) addFloater(battle, target.x, target.y, `shield −${soaked}`, '#9fd8ff');
  }
  target.hp = Math.max(0, target.hp - left);
  target.flash = 1;
  if (left) addFloater(battle, target.x, target.y, `−${left}`, '#ffd166');
  if (target.hp === 0) {
    addFloater(battle, target.x, target.y, 'FALLEN', '#ff6b6b');
    logLine(battle, `${target.name} the ${CLASSES[target.kind].title} falls${sourceLabel ? ` to ${sourceLabel}` : ''}.`,
      target.side === 'ash' ? 'good' : 'bad');
    if (target.side === 'ash') battle.kills++;
    battle.queue = battle.queue.filter((id) => id !== target.id);
  }
  return left;
}

export function walkPath(battle, unit, path) {
  // The logical position jumps at once; render.js glides drawX/drawY after it.
  const last = path[path.length - 1];
  if (!last) return;
  unit.facing = last.x >= unit.x ? 1 : -1;
  unit.x = last.x;
  unit.y = last.y;
  playTone('step');
}

export function strike(battle, attacker, target, { counter = false } = {}) {
  const shot = forecast(battle, attacker, target);
  const damage = counter ? Math.ceil(shot.damage / 2) : shot.damage;
  attacker.facing = target.x >= attacker.x ? 1 : -1;
  battle.shots.push({
    fromX: attacker.x, fromY: attacker.y, toX: target.x, toY: target.y,
    colour: CLASSES[attacker.kind].colour, born: performance.now(),
    ranged: CLASSES[attacker.kind].range[1] > 1,
  });
  const rollPct = Math.floor(roll(battle) * 100) + 1;
  if (rollPct <= shot.hit) {
    playTone(CLASSES[attacker.kind].range[1] > 1 ? 'shoot' : 'hit');
    const dealt = hurt(battle, target, damage, attacker.name);
    logLine(battle,
      `${attacker.name} ${counter ? 'answers' : 'strikes'} ${target.name} for ${dealt} ` +
      `(rolled ${rollPct} vs ${shot.hit}%${shot.cover ? `, cover counted` : ''}).`,
      attacker.side === 'keeper' ? 'good' : 'bad');
    battle.shake = Math.max(battle.shake, 3);
  } else {
    playTone('miss');
    addFloater(battle, target.x, target.y, 'MISS', '#cfd8dc');
    const why = shot.cover
      ? `${terrainAt(battle, target.x, target.y).name} cover turned it aside`
      : 'the blow whistled wide';
    logLine(battle, `${attacker.name} misses ${target.name} — ${why} (rolled ${rollPct} vs ${shot.hit}%).`, 'plain');
  }
  checkBattleEnd(battle);
  // A surviving defender in reach answers at half strength, once.
  if (!counter && target.hp > 0 && battle.phase !== 'won' && battle.phase !== 'lost') {
    const back = forecast(battle, target, attacker);
    const d = manhattan(target, attacker);
    const [near, far] = CLASSES[target.kind].range;
    if (d >= near && d <= far && back) strike(battle, target, attacker, { counter: true });
  }
}

export function useSkill(battle, unit, targetTile, targetUnit) {
  const skill = CLASSES[unit.kind].skill;
  if (!skill || unit.cooldown > 0) return false;
  unit.cooldown = skill.cooldown;
  playTone('skill');
  if (skill.kind === 'shield' && targetUnit) {
    targetUnit.shield += 10;
    addFloater(battle, targetUnit.x, targetUnit.y, 'SHIELD +10', '#9fd8ff');
    logLine(battle, `${unit.name} rings the Aegis Bell over ${targetUnit.name}: shield +10.`, 'good');
  } else if (skill.kind === 'pin' && targetUnit) {
    targetUnit.pinned = true;
    addFloater(battle, targetUnit.x, targetUnit.y, 'PINNED', '#6fd3c9');
    hurt(battle, targetUnit, 5, unit.name);
    logLine(battle, `${unit.name}'s pinning shot roots ${targetUnit.name} in place.`, 'good');
  } else if (skill.kind === 'blast' && targetTile) {
    battle.shots.push({
      fromX: unit.x, fromY: unit.y, toX: targetTile.x, toY: targetTile.y,
      colour: '#c99bf2', born: performance.now(), ranged: true, blast: true,
    });
    battle.shake = Math.max(battle.shake, 5);
    const caught = battle.units.filter((u) => u.hp > 0 && manhattan(u, targetTile) <= 1);
    for (const victim of caught) hurt(battle, victim, 6, 'the Ashbloom');
    logLine(battle, `${unit.name} blooms ash over the tile — ${caught.length} caught in it.`, 'good');
    checkBattleEnd(battle);
  } else if (skill.kind === 'dash') {
    battle.dashBudget = 3;
    battle.moved = false;
    addFloater(battle, unit.x, unit.y, 'MOTHSTEP', '#a8e063');
    logLine(battle, `${unit.name} flutters on moth wings: 3 extra tiles.`, 'good');
    return 'dash';
  }
  return true;
}

// Vent burns and shrine mending land when an activation ends on them.
export function settleTerrain(battle, unit) {
  if (unit.hp <= 0) return;
  const tile = tileAt(battle, unit.x, unit.y);
  if (tile === '*') {
    hurt(battle, unit, 3, 'the ember vent');
    logLine(battle, `${unit.name} ends on an ember vent and burns for 3.`, 'bad');
    checkBattleEnd(battle);
  } else if (tile === '+' && unit.hp < unit.maxHp) {
    const healed = Math.min(4, unit.maxHp - unit.hp);
    unit.hp += healed;
    addFloater(battle, unit.x, unit.y, `+${healed}`, '#8be28b');
    logLine(battle, `The shrine mends ${unit.name} for ${healed}.`, 'good');
  }
}
