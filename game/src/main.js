// Lanternfall entry point: owns the battle, turns intents from input.js
// into orders, runs enemy activations, and keeps canvas + panels in sync.

import { CLASSES, MISSIONS } from './config.js';
import { activeUnit, createBattle, logLine, startRound } from './state.js';
import { forecast, inRange, keyOf, manhattan, pathTo, reachableTiles, strikeTiles, tileAt, unitAt } from './rules.js';
import { settleTerrain, strike, useSkill, walkPath } from './actions.js';
import { planEnemyTurn } from './ai.js';
import { BOARD_PX_H, BOARD_PX_W, drawBoard } from './render.js';
import { renderHeader, renderInitiative, renderPanel } from './hud.js';
import { attachInput } from './input.js';
import { isMuted, playTone, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('board');
const headerEl = document.getElementById('header');
const stripEl = document.getElementById('initiative');
const panelEl = document.getElementById('panel');
const helpEl = document.getElementById('help');
canvas.width = BOARD_PX_W;
canvas.height = BOARD_PX_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
const shotMission = shot === 'skill' ? 1 : 0;

let battle = createBattle(shot ? shotMission : 0, seed);
let battleSeq = 0;
let pendingTargetId = null;
let busy = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function moveBudget(unit) {
  if (battle.dashBudget) return battle.dashBudget;
  return unit.pinned ? 0 : CLASSES[unit.kind].move;
}

function skillTilesFor(unit) {
  const skill = CLASSES[unit.kind].skill;
  if (!skill) return [];
  const tiles = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 11; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d < skill.range[0] || d > skill.range[1]) continue;
      const occupant = unitAt(battle, x, y);
      if (skill.kind === 'shield' && (!occupant || occupant.side !== 'keeper')) continue;
      if (skill.kind === 'pin' && (!occupant || occupant.side !== 'ash')) continue;
      if (skill.kind === 'blast' && tileAt(battle, x, y) === '#') continue;
      tiles.push({ x, y });
    }
  }
  return tiles;
}

// Everything render.js and hud.js need, derived fresh from the battle so
// the overlays can never disagree with the rules.
function computeView() {
  const active = activeUnit(battle);
  const mine = active && active.side === 'keeper' && battle.phase === 'player' && !busy;
  const view = { active, moveTiles: null, strike: null, skillTiles: null, path: null, forecast: null, targetId: null, inspect: null, inspectTile: null };
  if (mine && !battle.moved && !battle.skillArmed) {
    const reach = reachableTiles(battle, active, moveBudget(active));
    view.moveTiles = reach.tiles;
    view.reach = reach;
    const hover = battle.hover;
    if (hover && reach.tiles.has(keyOf(hover.x, hover.y)) && !unitAt(battle, hover.x, hover.y)) {
      view.path = pathTo(reach, active, hover.x, hover.y);
    }
  }
  if (mine && !battle.acted && !battle.skillArmed) {
    view.strike = strikeTiles(battle, active);
  }
  if (mine && battle.skillArmed) {
    view.skillTiles = skillTilesFor(active);
  }
  const hover = battle.hover;
  if (hover) {
    const occupant = unitAt(battle, hover.x, hover.y);
    if (occupant) view.inspect = occupant;
    else view.inspectTile = tileAt(battle, hover.x, hover.y);
    if (mine && occupant && occupant.side === 'ash' && !battle.acted && !battle.skillArmed
        && inRange(battle, active, occupant)) {
      view.forecast = { attacker: active, target: occupant, shot: forecast(battle, active, occupant) };
      view.targetId = occupant.id;
    }
    if (battle.skillArmed && CLASSES[active?.kind]?.skill?.kind === 'blast') {
      view.targetId = occupant ? occupant.id : null;
      view.blastPreview = [{ x: hover.x, y: hover.y },
        { x: hover.x + 1, y: hover.y }, { x: hover.x - 1, y: hover.y },
        { x: hover.x, y: hover.y + 1 }, { x: hover.x, y: hover.y - 1 }]
        .filter((t) => t.x >= 0 && t.y >= 0 && t.x < 11 && t.y < 8);
    }
  }
  return view;
}

function refresh() {
  const view = computeView();
  renderHeader(headerEl, battle, isMuted());
  renderInitiative(stripEl, battle);
  renderPanel(panelEl, battle, view);
  bindButtons();
}

function bindButtons() {
  document.querySelectorAll('[data-act]').forEach((btn) => {
    btn.onclick = () => handleAction(btn.dataset.act);
  });
  document.querySelectorAll('[data-mission]').forEach((btn) => {
    btn.onclick = () => startMission(Number(btn.dataset.mission));
  });
}

function handleAction(action) {
  if (action === 'wait') waitTurn();
  else if (action === 'skill') toggleSkill();
  else if (action === 'restart') startMission(battle.missionIndex);
  else if (action === 'next') startMission(Math.min(MISSIONS.length - 1, battle.missionIndex + 1));
  else if (action === 'mute') { setMuted(!isMuted()); refresh(); }
  else if (action === 'help') helpEl.classList.toggle('open');
}

function startMission(index) {
  battleSeq++;
  busy = false;
  pendingTargetId = null;
  battle = createBattle(index, seed + index * 101 + battleSeq);
  beginActivation();
  refresh();
}

function beginActivation() {
  if (battle.phase === 'won' || battle.phase === 'lost') return;
  battle.queue = battle.queue.filter((id) => {
    const u = battle.units.find((v) => v.id === id);
    return u && u.hp > 0;
  });
  if (!battle.queue.length) {
    battle.round++;
    startRound(battle);
    logLine(battle, `Round ${battle.round} — the lanterns sway, the ash presses in.`, 'story');
  }
  battle.activeId = battle.queue[0];
  battle.moved = false;
  battle.acted = false;
  battle.skillArmed = false;
  battle.dashBudget = 0;
  pendingTargetId = null;
  const active = activeUnit(battle);
  if (active.cooldown > 0) active.cooldown--;
  battle.cursor = { x: active.x, y: active.y };
  battle.phase = active.side === 'keeper' ? 'player' : 'enemy';
  if (active.side === 'ash') {
    const seq = battleSeq;
    setTimeout(() => { if (seq === battleSeq) runEnemy(active); }, 430);
  } else {
    playTone('turn');
  }
}

function announceEndIfNeeded() {
  if (battle.phase === 'won') playTone('win');
  if (battle.phase === 'lost') playTone('lose');
}

async function endActivation() {
  const active = activeUnit(battle);
  if (active && battle.phase !== 'won' && battle.phase !== 'lost') {
    settleTerrain(battle, active);
    active.pinned = false;
  }
  battle.queue = battle.queue.filter((id) => id !== battle.activeId);
  battle.turnsTaken++;
  announceEndIfNeeded();
  refresh();
  if (battle.phase === 'won' || battle.phase === 'lost') return;
  await sleep(260);
  beginActivation();
  refresh();
}

// After a strike or skill: if the unit has also moved, its turn is spent.
async function maybeAutoEnd() {
  refresh();
  if (battle.phase === 'won' || battle.phase === 'lost') {
    announceEndIfNeeded();
    return;
  }
  if (battle.moved && battle.acted) {
    busy = true;
    await sleep(520);
    busy = false;
    endActivation();
  }
}

function pick(tile) {
  if (battle.phase !== 'player' || busy) return;
  const active = activeUnit(battle);
  if (!active || active.side !== 'keeper') return;
  battle.cursor = { ...tile };
  const occupant = unitAt(battle, tile.x, tile.y);

  if (battle.skillArmed) {
    const skill = CLASSES[active.kind].skill;
    const d = manhattan(active, tile);
    const inSkillRange = d >= skill.range[0] && d <= skill.range[1];
    let valid = false;
    if (skill.kind === 'shield') valid = inSkillRange && occupant && occupant.side === 'keeper';
    if (skill.kind === 'pin') valid = inSkillRange && occupant && occupant.side === 'ash';
    if (skill.kind === 'blast') valid = inSkillRange && tileAt(battle, tile.x, tile.y) !== '#';
    if (!valid) { refresh(); return; }
    battle.skillArmed = false;
    battle.acted = true;
    useSkill(battle, active, tile, occupant);
    maybeAutoEnd();
    return;
  }

  if (occupant && occupant.side === 'ash' && !battle.acted && inRange(battle, active, occupant)) {
    if (pendingTargetId !== occupant.id) {
      // First click locks the forecast in; the second commits the strike.
      pendingTargetId = occupant.id;
      battle.hover = { x: occupant.x, y: occupant.y };
      playTone('select');
      refresh();
      return;
    }
    pendingTargetId = null;
    battle.acted = true;
    strike(battle, active, occupant);
    maybeAutoEnd();
    return;
  }

  if (!battle.moved && !occupant) {
    const reach = reachableTiles(battle, active, moveBudget(active));
    if (reach.tiles.has(keyOf(tile.x, tile.y)) && (tile.x !== active.x || tile.y !== active.y)) {
      walkPath(battle, active, pathTo(reach, active, tile.x, tile.y));
      battle.moved = true;
      battle.dashBudget = 0;
      pendingTargetId = null;
      maybeAutoEnd();
      return;
    }
  }
  if (occupant && occupant.id === active.id) playTone('select');
  refresh();
}

function waitTurn() {
  if (battle.phase !== 'player' || busy) return;
  const active = activeUnit(battle);
  if (active) logLine(battle, `${active.name} holds position and watches the ash.`, 'plain');
  endActivation();
}

function toggleSkill() {
  if (battle.phase !== 'player' || busy) return;
  const active = activeUnit(battle);
  const skill = active && CLASSES[active.kind].skill;
  if (!skill || active.cooldown > 0 || battle.acted) return;
  if (skill.kind === 'dash') {
    useSkill(battle, active, null, null);
    refresh();
    return;
  }
  battle.skillArmed = !battle.skillArmed;
  pendingTargetId = null;
  playTone('select');
  refresh();
}

async function runEnemy(unit) {
  if (battle.phase !== 'enemy' || unit.hp <= 0) return;
  busy = true;
  refresh();
  const plan = planEnemyTurn(battle, unit);
  if (plan.path.length) {
    walkPath(battle, unit, plan.path);
    battle.moved = true;
    refresh();
    await sleep(430);
  }
  if (plan.target && plan.target.hp > 0 && inRange(battle, unit, plan.target)
      && battle.phase === 'enemy') {
    battle.acted = true;
    strike(battle, unit, plan.target);
    refresh();
    await sleep(500);
  } else if (battle.phase === 'enemy') {
    logLine(battle, `${unit.name} finds no clean shot and creeps closer.`, 'plain');
    refresh();
    await sleep(360);
  }
  busy = false;
  endActivation();
}

function cycleTarget() {
  if (battle.phase !== 'player') return;
  const active = activeUnit(battle);
  const targets = battle.units.filter(
    (u) => u.hp > 0 && u.side === 'ash' && inRange(battle, active, u),
  );
  if (!targets.length) return;
  const idx = targets.findIndex((u) => u.id === pendingTargetId);
  const next = targets[(idx + 1) % targets.length];
  pendingTargetId = next.id;
  battle.hover = { x: next.x, y: next.y };
  battle.cursor = { x: next.x, y: next.y };
  refresh();
}

attachInput(canvas, {
  hover(tile) {
    const before = battle.hover;
    const changed = (before?.x ?? -1) !== (tile?.x ?? -1) || (before?.y ?? -1) !== (tile?.y ?? -1);
    battle.hover = tile;
    if (tile) battle.cursor = { ...tile };
    if (changed) refresh();
  },
  pick,
  cancel() {
    battle.skillArmed = false;
    pendingTargetId = null;
    helpEl.classList.remove('open');
    refresh();
  },
  cursor(dx, dy) {
    battle.cursor = {
      x: Math.max(0, Math.min(10, battle.cursor.x + dx)),
      y: Math.max(0, Math.min(7, battle.cursor.y + dy)),
    };
    battle.hover = { ...battle.cursor };
    refresh();
  },
  confirmCursor() { pick({ ...battle.cursor }); },
  wait: waitTurn,
  skill: toggleSkill,
  cycleTarget,
  restart() { startMission(battle.missionIndex); },
  mute() { setMuted(!isMuted()); refresh(); },
});

helpEl.addEventListener('click', (event) => {
  if (event.target === helpEl || event.target.dataset.act === 'close-help') {
    helpEl.classList.remove('open');
  }
});

function frame(now) {
  for (const unit of battle.units) {
    unit.drawX += (unit.x - unit.drawX) * 0.16;
    unit.drawY += (unit.y - unit.drawY) * 0.16;
    if (Math.abs(unit.x - unit.drawX) < 0.01) unit.drawX = unit.x;
    if (Math.abs(unit.y - unit.drawY) < 0.01) unit.drawY = unit.y;
  }
  drawBoard(ctx, battle, computeView(), now);
  requestAnimationFrame(frame);
}

if (shot) {
  stageShot(battle, shot);
  battle.phase = shot === 'victory' ? 'won' : 'player';
} else {
  beginActivation();
}
refresh();
requestAnimationFrame(frame);

// A small handle for automated playtests; the game itself never reads it.
window.__lanternfall = {
  get battle() { return battle; },
  pick, waitTurn, toggleSkill, startMission,
  active: () => activeUnit(battle),
};
