// Canvas painting for the battlefield: terrain, overlays, unit silhouettes,
// projectiles and floating combat text. The side panels are DOM (hud.js).

import { BOARD_H, BOARD_W, CLASSES } from './config.js';
import { keyOf, tileAt } from './rules.js';

export const TILE = 76;
export const BOARD_PX_W = BOARD_W * TILE;
export const BOARD_PX_H = BOARD_H * TILE;

const GROUND = {
  '.': ['#7fae56', '#74a24e'],
  f: ['#4e7d46', '#456f3e'],
  h: ['#b59a5e', '#a98d54'],
  '~': ['#3d7ea6', '#356f92'],
  '*': ['#6b4a3a', '#5f4033'],
  '+': ['#8fae6b', '#83a261'],
  '#': ['#8d8578', '#7d7668'],
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrainMark(ctx, tile, cx, cy, now) {
  ctx.save();
  ctx.translate(cx, cy);
  if (tile === 'f') {
    for (const [ox, oy, s] of [[-16, 8, 1], [14, 12, 0.8], [0, -4, 1.15]]) {
      ctx.fillStyle = '#2e5630';
      ctx.beginPath();
      ctx.moveTo(ox, oy - 26 * s);
      ctx.lineTo(ox - 13 * s, oy + 8 * s);
      ctx.lineTo(ox + 13 * s, oy + 8 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a3d24';
      ctx.fillRect(ox - 2.5 * s, oy + 8 * s, 5 * s, 8 * s);
    }
  } else if (tile === '~') {
    ctx.strokeStyle = 'rgba(220,245,255,0.75)';
    ctx.lineWidth = 2.4;
    for (const oy of [-14, 2, 18]) {
      ctx.beginPath();
      for (let i = -24; i <= 24; i += 6) {
        const yy = oy + Math.sin((i + now / 240) / 7) * 2.4;
        if (i === -24) ctx.moveTo(i, yy); else ctx.lineTo(i, yy);
      }
      ctx.stroke();
    }
  } else if (tile === 'h') {
    ctx.fillStyle = 'rgba(90,64,28,0.55)';
    ctx.beginPath();
    ctx.moveTo(-28, 20); ctx.lineTo(0, -20); ctx.lineTo(28, 20); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(0, -24, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,168,0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-6, -32, 12, 14);
  } else if (tile === '*') {
    const flicker = 0.75 + Math.sin(now / 130 + cx) * 0.25;
    ctx.fillStyle = `rgba(255,${Math.floor(120 * flicker)},40,0.9)`;
    ctx.beginPath();
    ctx.moveTo(0, -26 * flicker);
    ctx.quadraticCurveTo(15, -2, 9, 16);
    ctx.quadraticCurveTo(0, 24, -9, 16);
    ctx.quadraticCurveTo(-15, -2, 0, -26 * flicker);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, 8, 6, 0, Math.PI * 2); ctx.fill();
  } else if (tile === '+') {
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(-14, -2, 28, 20);
    ctx.fillStyle = '#b0492f';
    ctx.beginPath();
    ctx.moveTo(-18, -2); ctx.lineTo(0, -20); ctx.lineTo(18, -2); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(-4, 2, 8, 12);
    ctx.strokeStyle = 'rgba(255,240,180,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -24, 6, 0, Math.PI * 2); ctx.stroke();
  } else if (tile === '#') {
    ctx.fillStyle = '#6f675a';
    ctx.fillRect(-30, -14, 26, 34);
    ctx.fillRect(2, -24, 26, 44);
    ctx.fillStyle = '#9a927f';
    ctx.fillRect(-30, -14, 26, 7);
    ctx.fillRect(2, -24, 26, 7);
    ctx.strokeStyle = 'rgba(40,36,30,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-30, -14, 26, 34);
    ctx.strokeRect(2, -24, 26, 44);
  } else {
    ctx.strokeStyle = 'rgba(255,255,230,0.28)';
    ctx.lineWidth = 2;
    for (const ox of [-18, 4, 20]) {
      ctx.beginPath();
      ctx.moveTo(ox, 16);
      ctx.quadraticCurveTo(ox + 3, 4, ox + 7, -2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Each class gets its own silhouette: helm and shield, bow, pointed hat,
// moth wings, horns, hood, slab shoulders, antennae.
function drawFigure(ctx, unit, cx, cy, now) {
  const cls = CLASSES[unit.kind];
  const bob = Math.sin(now / 420 + unit.bobSeed) * 2;
  const y = cy + bob;
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(unit.facing, 1);
  // Ground shadow and team ring.
  ctx.fillStyle = 'rgba(20,30,16,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 27, 21, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'keeper' ? '#ffd166' : '#ff5d47';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 27, 23, 7.5, 0, 0, Math.PI * 2); ctx.stroke();

  const body = unit.flash > 0.4 ? '#ffffff' : cls.colour;
  const dark = cls.dark;
  ctx.lineJoin = 'round';

  if (unit.kind === 'mothrunner' || unit.kind === 'hexmoth') {
    ctx.fillStyle = unit.kind === 'mothrunner' ? 'rgba(220,255,190,0.85)' : 'rgba(200,170,255,0.8)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 17, -8 + Math.sin(now / 160) * 3, 16, 8, s * -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(s * 14, 6, 12, 6, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (unit.kind === 'cinderbrute') {
    ctx.fillStyle = dark;
    roundRect(ctx, -24, -16, 48, 40, 10); ctx.fill();
    ctx.fillStyle = body;
    roundRect(ctx, -19, -12, 38, 34, 8); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(0, 2, 7 + Math.sin(now / 200) * 1.2, 0, Math.PI * 2); ctx.fill();
  } else {
    // Cloak behind, narrower torso in front, belt and boots to break the robe.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-14, 27); ctx.lineTo(-10, -9); ctx.lineTo(6, -9); ctx.lineTo(11, 27);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = body;
    roundRect(ctx, -8.5, -8, 17, 27, 6); ctx.fill();
    ctx.fillStyle = 'rgba(30,20,14,0.85)';
    ctx.fillRect(-8.5, 7, 17, 4.5);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-2.5, 7.5, 5, 3.5);
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(-8, 19, 6.5, 8);
    ctx.fillRect(2, 19, 6.5, 8);
    ctx.strokeStyle = body;
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-14, 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(14, 7); ctx.stroke();
  }
  // Head, big enough to read at screenshot size.
  ctx.fillStyle = unit.side === 'keeper' ? '#f4c99b' : '#6e4a3a';
  ctx.beginPath(); ctx.arc(0, -17, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.arc(3.5, -17, 1.7, 0, Math.PI * 2); ctx.fill();

  if (unit.kind === 'warden') {
    ctx.fillStyle = '#d9dee6';
    ctx.beginPath(); ctx.arc(0, -19, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10.5, -20, 21, 4);
    ctx.fillStyle = '#f2b04e';
    ctx.fillRect(-2, -33, 4, 9);
    ctx.fillStyle = '#8a5a1d';
    roundRect(ctx, 10, -8, 15, 27, 5); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(17.5, 5, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-19, -14); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(-20, -17, 6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'sparkbow' || unit.kind === 'sootarcher') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(0, -18, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(16, 0, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
    const topX = 16 + Math.cos(-1.25) * 19;
    const topY = Math.sin(-1.25) * 19;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(topX, -topY); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(24, 0); ctx.stroke();
  } else if (unit.kind === 'cinderwitch') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-13, -20); ctx.lineTo(3, -42); ctx.lineTo(12, -20);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-15, -22, 29, 4);
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath();
    ctx.moveTo(10, 8); ctx.lineTo(27, -8); ctx.lineTo(29, 10);
    ctx.closePath(); ctx.fill();
  } else if (unit.kind === 'mothrunner') {
    ctx.strokeStyle = dark; ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 3, -24);
      ctx.quadraticCurveTo(s * 10, -34, s * 14, -30); ctx.stroke();
      ctx.fillStyle = '#eaffd0';
      ctx.beginPath(); ctx.arc(s * 14, -30, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#e8f2e4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(16, 8, 9, -0.4, 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(-16, 8, 9, Math.PI - 2.2, Math.PI + 0.4); ctx.stroke();
  } else if (unit.kind === 'ashimp') {
    ctx.fillStyle = '#ffd166';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 6, -23); ctx.lineTo(s * 14, -34); ctx.lineTo(s * 12, -20);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = dark; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-10, 14); ctx.quadraticCurveTo(-24, 18, -20, 2); ctx.stroke();
  } else if (unit.kind === 'hexmoth') {
    ctx.strokeStyle = '#d9c2ff'; ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 3, -24);
      ctx.quadraticCurveTo(s * 12, -36, s * 17, -28); ctx.stroke();
    }
    ctx.fillStyle = '#e6d5ff';
    ctx.beginPath(); ctx.arc(17, 4, 6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'cinderbrute') {
    ctx.fillStyle = '#2e1a12';
    ctx.fillRect(-11, -28, 22, 7);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(-4, -17, 2, 0, Math.PI * 2); ctx.arc(4, -17, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnitBadge(ctx, unit, cx, topY) {
  const cls = CLASSES[unit.kind];
  const w = unit.shield > 0 || unit.pinned ? 66 : 52;
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(16,20,28,0.82)';
  roundRect(ctx, x, topY, w, 15, 5); ctx.fill();
  ctx.fillStyle = cls.colour;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(cls.glyph, x + 5, topY + 12.5);
  ctx.fillStyle = '#f5f1e6';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, x + 17, topY + 12.5);
  // Health bar under the badge.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x + 2, topY + 18, w - 4, 5);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffb347' : '#ff5d47';
  ctx.fillRect(x + 2, topY + 18, (w - 4) * frac, 5);
  if (unit.shield > 0) {
    ctx.fillStyle = '#9fd8ff';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText(`⛨${unit.shield}`, x + w - 24, topY + 12.5);
  }
  if (unit.pinned) {
    ctx.fillStyle = '#6fd3c9';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText('PIN', x + w - 26, topY + 12.5);
  }
}

export function drawBoard(ctx, battle, view, now) {
  ctx.save();
  if (battle.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * battle.shake, (Math.random() - 0.5) * battle.shake);
  }
  // Tiles.
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const tile = tileAt(battle, x, y);
      const [a, b] = GROUND[tile];
      ctx.fillStyle = (x + y) % 2 ? a : b;
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      drawTerrainMark(ctx, tile, x * TILE + TILE / 2, y * TILE + TILE / 2, now);
      ctx.strokeStyle = 'rgba(24,34,20,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
    }
  }
  // Strike reach first (under move tiles), as a red frame so the board
  // stays readable through the overlay.
  if (view.strike) {
    for (const t of view.strike) {
      ctx.fillStyle = 'rgba(255,70,50,0.16)';
      ctx.fillRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(255,90,70,0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.skillTiles) {
    for (const t of view.skillTiles) {
      ctx.fillStyle = 'rgba(201,155,242,0.30)';
      ctx.fillRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = '#c99bf2';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.blastPreview) {
    for (const t of view.blastPreview) {
      ctx.fillStyle = 'rgba(255,209,102,0.42)';
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.strokeRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (view.moveTiles) {
    for (const t of view.moveTiles.values()) {
      if (view.active && t.x === view.active.x && t.y === view.active.y) continue;
      ctx.fillStyle = 'rgba(80,170,255,0.34)';
      ctx.fillRect(t.x * TILE + 4, t.y * TILE + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = 'rgba(210,238,255,0.95)';
      ctx.beginPath();
      ctx.arc(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (view.path && view.path.length) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    const a = view.active;
    ctx.moveTo(a.x * TILE + TILE / 2, a.y * TILE + TILE / 2);
    for (const step of view.path) ctx.lineTo(step.x * TILE + TILE / 2, step.y * TILE + TILE / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Hover / keyboard cursor.
  const cursor = battle.hover || battle.cursor;
  if (cursor) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(cursor.x * TILE + 2, cursor.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(20,26,36,0.8)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cursor.x * TILE + 5, cursor.y * TILE + 5, TILE - 10, TILE - 10);
  }
  // Units, back row first.
  const sorted = battle.units.filter((u) => u.hp > 0).slice().sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    const cx = unit.drawX * TILE + TILE / 2;
    const cy = unit.drawY * TILE + TILE / 2 + 11;
    if (view.active && unit.id === view.active.id) {
      const pulse = 30 + Math.sin(now / 220) * 3;
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(cx, cy - 4, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 52); ctx.lineTo(cx + 8, cy - 52); ctx.lineTo(cx, cy - 40);
      ctx.closePath(); ctx.fill();
    }
    if (view.targetId === unit.id) {
      ctx.strokeStyle = '#ff5d47';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(cx, cy - 4, 32, 0, Math.PI * 2); ctx.stroke();
    }
    drawFigure(ctx, unit, cx, cy, now);
    drawUnitBadge(ctx, unit, cx, unit.drawY * TILE + 1);
    ctx.font = '700 11px system-ui, sans-serif';
    const nameW = ctx.measureText(unit.name).width + 12;
    ctx.fillStyle = 'rgba(16,20,28,0.78)';
    roundRect(ctx, cx - nameW / 2, unit.drawY * TILE + TILE - 16, nameW, 14.5, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,250,235,0.98)';
    ctx.textAlign = 'center';
    ctx.fillText(unit.name, cx, unit.drawY * TILE + TILE - 5);
  }
  // Projectiles and blast rings.
  battle.shots = battle.shots.filter((s) => now - s.born < 460);
  for (const shot of battle.shots) {
    const t = Math.min(1, (now - shot.born) / 380);
    const x0 = shot.fromX * TILE + TILE / 2;
    const y0 = shot.fromY * TILE + TILE / 2 - 10;
    const x1 = shot.toX * TILE + TILE / 2;
    const y1 = shot.toY * TILE + TILE / 2 - 10;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * (shot.ranged ? 34 : 8);
    ctx.strokeStyle = shot.colour;
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    if (shot.blast && t > 0.75) {
      ctx.strokeStyle = 'rgba(201,155,242,0.9)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x1, y1 + 10, (t - 0.75) * 260, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Floating combat text.
  battle.floaters = battle.floaters.filter((f) => now - f.born < 1400);
  for (const f of battle.floaters) {
    const age = (now - f.born) / 1400;
    ctx.globalAlpha = 1 - age * age;
    ctx.fillStyle = f.colour;
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 4;
    ctx.fillText(f.text, f.x * TILE + TILE / 2, f.y * TILE + 6 - age * 34);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (battle.shake > 0) battle.shake *= 0.82;
  for (const u of battle.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - 0.06);
}

export { keyOf };
