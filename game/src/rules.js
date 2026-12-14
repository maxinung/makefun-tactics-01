// Pure board maths: distances, reachable tiles, shot forecasts.
// Nothing here touches the DOM, so the AI and the preview share one truth.

import { BOARD_H, BOARD_W, CLASSES, TERRAIN } from './config.js';

export const keyOf = (x, y) => `${x},${y}`;
export const inside = (x, y) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function tileAt(battle, x, y) {
  return battle.rows[y][x];
}

export function terrainAt(battle, x, y) {
  return TERRAIN[tileAt(battle, x, y)];
}

export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function living(battle, side) {
  return battle.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

// Dijkstra over terrain costs. Occupied tiles block passage entirely, which
// keeps body-blocking a real tactic for both sides.
export function reachableTiles(battle, unit, budget) {
  const best = new Map();
  const cameFrom = new Map();
  const start = keyOf(unit.x, unit.y);
  best.set(start, 0);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const here = frontier.shift();
    if (here.cost > (best.get(keyOf(here.x, here.y)) ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = here.x + dx;
      const ny = here.y + dy;
      if (!inside(nx, ny)) continue;
      const step = terrainAt(battle, nx, ny).move;
      if (step > 20) continue;
      const blocker = unitAt(battle, nx, ny);
      if (blocker && blocker.id !== unit.id) continue;
      const total = here.cost + step;
      if (total > budget) continue;
      const k = keyOf(nx, ny);
      if (total < (best.get(k) ?? Infinity)) {
        best.set(k, total);
        cameFrom.set(k, keyOf(here.x, here.y));
        frontier.push({ x: nx, y: ny, cost: total });
      }
    }
  }
  const tiles = new Map();
  for (const [k, cost] of best) {
    const [x, y] = k.split(',').map(Number);
    tiles.set(k, { x, y, cost });
  }
  return { tiles, cameFrom };
}

export function pathTo(reach, unit, x, y) {
  const path = [];
  let cursor = keyOf(x, y);
  const origin = keyOf(unit.x, unit.y);
  while (cursor && cursor !== origin) {
    const [px, py] = cursor.split(',').map(Number);
    path.unshift({ x: px, y: py });
    cursor = reach.cameFrom.get(cursor);
  }
  return path;
}

// A shooter standing on a hill reaches one tile farther; melee never does.
export function effectiveRange(battle, unit) {
  const [near, far] = CLASSES[unit.kind].range;
  const onHill = tileAt(battle, unit.x, unit.y) === 'h';
  return [near, far + (onHill && far > 1 ? 1 : 0)];
}

export function inRange(battle, attacker, target) {
  const [near, far] = effectiveRange(battle, attacker);
  const d = manhattan(attacker, target);
  return d >= near && d <= far;
}

// One forecast object drives the preview card, the AI scorer and the log,
// so what the player is promised is exactly what gets rolled.
export function forecast(battle, attacker, target) {
  const atk = CLASSES[attacker.kind];
  const def = CLASSES[target.kind];
  const cover = terrainAt(battle, target.x, target.y).cover;
  const hillBonus = tileAt(battle, attacker.x, attacker.y) === 'h' && atk.range[1] > 1 ? 2 : 0;
  const flanked = living(battle, attacker.side).some(
    (ally) => ally.id !== attacker.id && manhattan(ally, target) === 1,
  );
  const flankBonus = flanked && atk.range[1] === 1 ? 3 : 0;
  // A keeper standing beside the Warden fights inside his lantern light.
  const inLanternLight = target.side === 'keeper' && living(battle, 'keeper').some(
    (ally) => ally.kind === 'warden' && ally.id !== target.id && manhattan(ally, target) === 1,
  );
  const hit = Math.max(35, Math.min(98, atk.accuracy - cover + (flanked ? 8 : 0)));
  const damage = Math.max(1, atk.damage + hillBonus + flankBonus - def.armour - (inLanternLight ? 2 : 0));
  const reasons = [];
  if (cover) reasons.push(`${terrainAt(battle, target.x, target.y).name} cover −${cover}% to hit`);
  if (hillBonus) reasons.push('High ground +2 damage');
  if (flankBonus) reasons.push('Flanked by an ally +3 damage, +8% to hit');
  if (def.armour) reasons.push(`${def.title} armour absorbs ${def.armour}`);
  if (inLanternLight) reasons.push("Warden's lantern light −2 damage");
  if (!reasons.length) reasons.push('Clear shot, nothing in the way');
  let counter = null;
  if (target.hp > damage && inRange(battle, target, attacker)) {
    const back = forecastShallow(battle, target, attacker);
    counter = { hit: back.hit, damage: Math.ceil(back.damage / 2) };
  }
  return { hit, damage, cover, flanked, reasons, counter, lethal: damage >= target.hp + (target.shield || 0) };
}

function forecastShallow(battle, attacker, target) {
  const atk = CLASSES[attacker.kind];
  const cover = terrainAt(battle, target.x, target.y).cover;
  return {
    hit: Math.max(35, Math.min(98, atk.accuracy - cover)),
    damage: Math.max(1, atk.damage - CLASSES[target.kind].armour),
  };
}

// Tiles a unit could strike from where it stands (for the red overlay).
export function strikeTiles(battle, unit) {
  const [near, far] = effectiveRange(battle, unit);
  const out = [];
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= near && d <= far) out.push({ x, y });
    }
  }
  return out;
}
