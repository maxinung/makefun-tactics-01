// Side panel and turn-order strip. Rebuilt whenever the battle state
// changes, never per frame, so buttons stay clickable and text selectable.

import { CLASSES, MISSIONS, TERRAIN } from './config.js';
import { living, terrainAt } from './rules.js';
import { upcomingOrder } from './state.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
));

export function renderInitiative(el, battle) {
  const ended = battle.phase === 'won' || battle.phase === 'lost';
  const order = ended ? living(battle, 'keeper') : upcomingOrder(battle, 10);
  const chips = order.map((unit, i) => {
    const cls = CLASSES[unit.kind];
    const current = i === 0 && battle.phase !== 'won' && battle.phase !== 'lost';
    return `<div class="chip ${unit.side} ${current ? 'current' : ''}" title="${esc(unit.name)}, ${esc(cls.title)}">
      <span class="chip-glyph" style="background:${cls.colour}">${cls.glyph}</span>
      <span class="chip-name">${esc(unit.name)}</span>
      <span class="chip-hp">${unit.hp}♥</span>
    </div>${i < order.length - 1 ? '<span class="chip-arrow">›</span>' : ''}`;
  }).join('');
  el.innerHTML = `<span class="strip-label">${ended ? 'BATTLE<br>OVER' : 'TURN<br>ORDER'}</span>${chips}`;
}

function unitCard(unit, battle) {
  const cls = CLASSES[unit.kind];
  const ground = terrainAt(battle, unit.x, unit.y);
  const range = cls.range[0] === cls.range[1] ? `${cls.range[0]}` : `${cls.range[0]}–${cls.range[1]}`;
  return `<div class="card unit-card ${unit.side}">
    <div class="card-head">
      <span class="big-glyph" style="background:${cls.colour}">${cls.glyph}</span>
      <div>
        <div class="unit-name">${esc(unit.name)} <span class="unit-class">${esc(cls.title)}</span></div>
        <div class="unit-sub">${esc(cls.weapon)} · standing on ${esc(ground.name)}</div>
      </div>
      <div class="unit-hp">${unit.hp}<small>/${unit.maxHp} HP</small>${unit.shield ? `<div class="shield">⛨ ${unit.shield}</div>` : ''}</div>
    </div>
    <div class="stat-row">
      <span>Move <b>${unit.pinned ? 0 : cls.move}</b>${unit.pinned ? ' (pinned)' : ''}</span>
      <span>Range <b>${range}</b></span>
      <span>Damage <b>${cls.damage}</b></span>
      <span>Hit <b>${cls.accuracy}%</b></span>
      <span>Armour <b>${cls.armour}</b></span>
      <span>Speed <b>${cls.speed}</b></span>
    </div>
  </div>`;
}

function forecastCard(battle, view) {
  const f = view.forecast;
  if (!f) return '';
  const { attacker, target, shot } = f;
  const counter = shot.counter
    ? `<div class="forecast-line counter">Counter: <b>${shot.counter.hit}%</b> for <b>${shot.counter.damage}</b></div>`
    : '<div class="forecast-line counter safe">No counter-attack</div>';
  return `<div class="card forecast">
    <div class="forecast-title">⚔ ${esc(attacker.name)} → ${esc(target.name)}${shot.lethal ? ' <span class="lethal">LETHAL</span>' : ''}</div>
    <div class="forecast-big"><span>${shot.hit}%<small> to hit</small></span><span>${shot.damage}<small> damage</small></span></div>
    ${counter}
    <ul class="reasons">${shot.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    <div class="forecast-hint">Click the target to strike · Esc to cancel</div>
  </div>`;
}

export function renderPanel(el, battle, view) {
  const active = view.active;
  const keepersLeft = living(battle, 'keeper').length;
  const ashLeft = living(battle, 'ash').length;
  let html = '';

  if (battle.phase === 'won' || battle.phase === 'lost') {
    const won = battle.phase === 'won';
    html += `<div class="card end-card ${won ? 'won' : 'lost'}">
      <div class="end-title">${won ? '🏮 VICTORY' : '🌑 DEFEAT'}</div>
      <p>${won ? 'The road is lit again. Every ash-kin has scattered.'
        : 'The lanterns gutter out, one by one.'}</p>
      <div class="stat-row"><span>Rounds <b>${battle.round}</b></span>
      <span>Felled <b>${battle.kills}</b></span>
      <span>Keepers standing <b>${keepersLeft}/4</b></span></div>
      ${won && battle.missionIndex < MISSIONS.length - 1
        ? '<button class="btn primary" data-act="next">Next mission →</button>' : ''}
      <button class="btn" data-act="restart">Play this mission again</button>
    </div>`;
  } else if (active) {
    const cls = CLASSES[active.kind];
    const mine = active.side === 'keeper';
    html += unitCard(active, battle);
    if (mine) {
      const skill = cls.skill;
      const skillBtn = skill
        ? `<button class="btn skill ${battle.skillArmed ? 'armed' : ''}" data-act="skill"
             ${active.cooldown > 0 || battle.acted ? 'disabled' : ''}>
             ${battle.skillArmed ? '✦ Pick a target…' : `✦ ${esc(skill.name)} [Q]`}
             ${active.cooldown > 0 ? `<small>ready in ${active.cooldown}</small>` : ''}</button>
           <div class="skill-blurb">${esc(skill.blurb)}</div>`
        : '';
      html += `<div class="card actions">
        <div class="actions-title">${esc(active.name)} to act
          <span class="pips">${battle.moved ? '●' : '○'} move&nbsp;&nbsp;${battle.acted ? '●' : '○'} strike</span></div>
        <p class="hint">${battle.skillArmed
          ? 'Choose a highlighted tile or unit for the skill.'
          : battle.moved
            ? 'Click a red-ringed enemy to strike, or wait.'
            : 'Blue tiles: move. Red frames: strike reach. Click an enemy for a forecast, click again to strike.'}</p>
        ${skillBtn}
        <button class="btn primary" data-act="wait">Wait / end turn [Space]</button>
      </div>`;
    } else {
      html += `<div class="card actions enemy-turn">
        <div class="actions-title">Ash-kin turn</div>
        <p class="hint">${esc(active.name)} the ${esc(cls.title)} is moving…</p>
      </div>`;
    }
  }

  html += forecastCard(battle, view);

  if (view.inspect && !view.forecast && (!active || view.inspect.id !== active.id)) {
    html += unitCard(view.inspect, battle);
  } else if (view.inspectTile) {
    const t = TERRAIN[view.inspectTile];
    html += `<div class="card terrain-card"><b>${esc(t.name)}</b><span>${esc(t.blurb)}</span></div>`;
  }

  html += `<div class="card score">
    <span>🏮 Keepers <b>${keepersLeft}/4</b></span>
    <span>Round <b>${battle.round}</b></span>
    <span>🔥 Ash-kin <b>${ashLeft}</b></span>
  </div>`;

  html += `<div class="card log-card"><div class="log-title">Battle log</div>
    <ul class="log">${battle.log.slice(0, 6).map((entry) =>
      `<li class="tone-${entry.tone}">${esc(entry.text)}</li>`).join('')}</ul></div>`;

  el.innerHTML = html;
}

export function renderHeader(el, battle, muted) {
  const missionButtons = MISSIONS.map((m, i) =>
    `<button class="btn small ${i === battle.missionIndex ? 'primary' : ''}" data-mission="${i}">${i + 1}</button>`,
  ).join('');
  el.innerHTML = `
    <div class="brand">
      <div class="title">🏮 LANTERNFALL</div>
      <div class="subtitle">ember-squad tactics</div>
    </div>
    <div class="mission-info">
      <div class="mission-title">${esc(battle.mission.title)}</div>
      <div class="objective">Objective: ${esc(battle.mission.objective)}</div>
    </div>
    <div class="header-tools">
      <span class="tools-label">Mission</span>${missionButtons}
      <button class="btn small" data-act="restart" title="Restart mission">↻</button>
      <button class="btn small" data-act="mute" title="Toggle sound">${muted ? '🔇' : '🔊'}</button>
      <button class="btn small" data-act="help" title="How to play">?</button>
    </div>`;
}
