// Ash-kin decision making. Each enemy scores every tile it can reach by the
// best shot available from there, then weighs cover, vents and distance.

import { CLASSES } from './config.js';
import { forecast, living, manhattan, reachableTiles, terrainAt, tileAt, unitAt } from './rules.js';

function scoreTile(battle, unit, tile, foes) {
  let score = -tile.cost * 0.4;
  const ground = terrainAt(battle, tile.x, tile.y);
  score += ground.cover * 0.22;
  if (tileAt(battle, tile.x, tile.y) === '*') score -= 26;
  if (tileAt(battle, tile.x, tile.y) === 'h' && CLASSES[unit.kind].range[1] > 1) score += 7;
  const nearest = Math.min(...foes.map((f) => manhattan(tile, f)));
  score -= nearest * 2.2;
  // Standing shoulder to shoulder with a brute invites a flank; spread out.
  for (const ally of living(battle, unit.side)) {
    if (ally.id !== unit.id && manhattan(tile, ally) === 1) score -= 2;
  }
  return score;
}

export function planEnemyTurn(battle, unit) {
  const foes = living(battle, 'keeper');
  if (!foes.length) return { path: [], target: null };
  const budget = unit.pinned ? 0 : CLASSES[unit.kind].move;
  const reach = reachableTiles(battle, unit, budget);
  let best = null;

  for (const tile of reach.tiles.values()) {
    const ghost = { ...unit, x: tile.x, y: tile.y };
    let tileScore = scoreTile(battle, unit, tile, foes);
    let bestTarget = null;
    let bestShotScore = -Infinity;
    for (const foe of foes) {
      const [near, far] = CLASSES[unit.kind].range;
      const d = manhattan(ghost, foe);
      const hillReach = tileAt(battle, tile.x, tile.y) === 'h' && far > 1 ? 1 : 0;
      if (d < near || d > far + hillReach) continue;
      const shot = forecast(battle, ghost, foe);
      // Expected damage, a fat bonus for a kill, a tax for eating a counter.
      let value = (shot.hit / 100) * shot.damage * 4;
      if (shot.lethal) value += 55;
      if (foe.hp <= 8) value += 10;
      if (shot.counter) value -= (shot.counter.hit / 100) * shot.counter.damage * 2.4;
      if (value > bestShotScore) {
        bestShotScore = value;
        bestTarget = foe;
      }
    }
    if (bestTarget) tileScore += bestShotScore;
    // A wounded archer prefers to keep its distance.
    if (unit.hp <= unit.maxHp * 0.35 && CLASSES[unit.kind].range[1] > 1) {
      tileScore += Math.min(...foes.map((f) => manhattan(tile, f))) * 1.6;
    }
    if (!best || tileScore > best.score) {
      best = { score: tileScore, tile, target: bestTarget, reach };
    }
  }

  const path = [];
  if (best && (best.tile.x !== unit.x || best.tile.y !== unit.y)) {
    let cursor = `${best.tile.x},${best.tile.y}`;
    const origin = `${unit.x},${unit.y}`;
    while (cursor && cursor !== origin) {
      const [px, py] = cursor.split(',').map(Number);
      if (!unitAt(battle, px, py) || (px === unit.x && py === unit.y)) path.unshift({ x: px, y: py });
      cursor = best.reach.cameFrom.get(cursor);
    }
  }
  return { path, target: best ? best.target : null };
}
