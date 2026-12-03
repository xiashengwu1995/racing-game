// Everything the eye sees: the grass, the track ribbon with its kerbs, the
// cars, the skid marks they leave, the smoke, the speed lines, and the HUD.
// The interface stays off the road: lap and position top left, the minimap top
// right, the speed bottom right, nothing over the racing line.

import { PALETTE, FONT, WORLD, CARS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';

/** A speckled grass tile, painted once and tiled, so the grass never looks flat. */
let grassTile = null;
function getGrassTile() {
  if (grassTile) return grassTile;
  grassTile = document.createElement('canvas');
  grassTile.width = 128;
  grassTile.height = 128;
  const g = grassTile.getContext('2d');
  g.fillStyle = PALETTE.grass;
  g.fillRect(0, 0, 128, 128);
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 260; i += 1) {
    g.fillStyle = rnd() > 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
    g.globalAlpha = 0.25 + rnd() * 0.3;
    g.fillRect(rnd() * 128, rnd() * 128, 2 + rnd() * 3, 2 + rnd() * 3);
  }
  g.globalAlpha = 1;
  return grassTile;
}

/** The track ribbon: asphalt, kerbs on both edges, centre dashes, corner numbers. */
export function drawTrack(ctx, track) {
  const pts = track.points;
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  const tile = getGrassTile();
  const pattern = ctx.createPattern(tile, 'repeat');
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };
  // Kerbs: a wide red-white dashed edge under the asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([26, 26]);
  ctx.lineDashOffset = 0;
  ctx.strokeStyle = PALETTE.kerbRed;
  ctx.lineWidth = track.halfWidth * 2 + 10;
  path();
  ctx.stroke();
  ctx.lineDashOffset = 26;
  ctx.strokeStyle = PALETTE.kerbWhite;
  path();
  ctx.stroke();
  ctx.setLineDash([]);
  // Asphalt.
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = track.halfWidth * 2;
  path();
  ctx.stroke();
  // Centre dashes.
  ctx.setLineDash([18, 30]);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  path();
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
  drawCornerNumbers(ctx, track);
}

/** The checkered start/finish band across the road at sample 0. */
function drawStartLine(ctx, track) {
  const p = track.points[0];
  const q = track.points[1];
  const heading = Math.atan2(q.y - p.y, q.x - p.x);
  const nx = Math.cos(heading + Math.PI / 2);
  const ny = Math.sin(heading + Math.PI / 2);
  const half = track.halfWidth;
  const rows = 2;
  const cols = 8;
  const cellW = (half * 2) / cols;
  const cellH = 12 / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const dark = (r + c) % 2 === 0;
      ctx.fillStyle = dark ? '#16181d' : '#f5f5f5';
      const cx = p.x - nx * half + nx * c * cellW - Math.cos(heading) * 6 + Math.cos(heading) * r * cellH;
      const cy = p.y - ny * half + ny * c * cellW - Math.sin(heading) * 6 + Math.sin(heading) * r * cellH;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      ctx.fillRect(0, 0, cellH, cellW);
      ctx.restore();
    }
  }
}

/** Corner numbers on the grass beside the sharpest bends, so the track reads. */
function drawCornerNumbers(ctx, track) {
  const labels = [
    { at: 0.06, n: '1' },
    { at: 0.22, n: '2' },
    { at: 0.38, n: '3' },
    { at: 0.52, n: '4' },
    { at: 0.68, n: '5' },
    { at: 0.84, n: '6' },
  ];
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const label of labels) {
    const i = Math.floor(label.at * track.count) % track.count;
    const p = track.points[i];
    const q = track.points[(i + 1) % track.count];
    const heading = Math.atan2(q.y - p.y, q.x - p.x);
    const nx = Math.cos(heading + Math.PI / 2);
    const ny = Math.sin(heading + Math.PI / 2);
    const x = p.x + nx * (track.halfWidth + 26);
    const y = p.y + ny * (track.halfWidth + 26);
    ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label.n, x, y + 1);
  }
}

/** One car, top down: shadow, body with its own silhouette, cockpit, stripe, wheels. */
export function drawCar(ctx, car, color, dark, label, isPlayer) {
  const spec = car.spec;
  const long = spec.id === 'brute' ? 40 : spec.id === 'dart' ? 32 : 36;
  const wide = spec.id === 'dart' ? 22 : 19;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  roundRect(ctx, -long / 2 + 2, -wide / 2 + 3, long, wide, 6);
  ctx.fill();
  // Wheels: the front pair turns with the steering.
  ctx.fillStyle = '#14161a';
  const wheelW = 9;
  const wheelH = 5;
  const steerAngle = Math.max(-0.4, Math.min(0.4, (car._steer || 0) * 0.4));
  drawWheel(ctx, long * 0.28, -wide / 2 - 2, wheelW, wheelH, steerAngle);
  drawWheel(ctx, long * 0.28, wide / 2 - 3, wheelW, wheelH, steerAngle);
  drawWheel(ctx, -long * 0.3, -wide / 2 - 2, wheelW, wheelH, 0);
  drawWheel(ctx, -long * 0.3, wide / 2 - 3, wheelW, wheelH, 0);
  // Body.
  ctx.fillStyle = color;
  roundRect(ctx, -long / 2, -wide / 2, long, wide, 6);
  ctx.fill();
  // Nose taper.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(long / 2 - 4, -wide / 2 + 3);
  ctx.lineTo(long / 2 + 5, -wide / 2 + 7);
  ctx.lineTo(long / 2 + 5, wide / 2 - 7);
  ctx.lineTo(long / 2 - 4, wide / 2 - 3);
  ctx.closePath();
  ctx.fill();
  // Rear wing for the long car, spoiler lip for the nimble one.
  if (spec.id === 'brute') {
    ctx.fillStyle = dark;
    ctx.fillRect(-long / 2 - 2, -wide / 2 - 2, 5, wide + 4);
  } else if (spec.id === 'dart') {
    ctx.fillStyle = dark;
    ctx.fillRect(-long / 2 - 1, -wide / 2 + 2, 4, wide - 4);
  }
  // Cockpit and stripe.
  ctx.fillStyle = '#10151d';
  roundRect(ctx, -4, -wide / 2 + 4, 12, wide - 8, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-long / 2 + 6, -1.5, long - 16, 3);
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, -long / 2 + 11, 0.5);
  // Player marker: a small chevron above the player's car.
  if (isPlayer) {
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.moveTo(0, -wide / 2 - 12);
    ctx.lineTo(6, -wide / 2 - 20);
    ctx.lineTo(-6, -wide / 2 - 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawWheel(ctx, x, y, w, h, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Skid marks the tyres left, and the smoke puffs still hanging in the air. */
export function drawParticles(ctx, skids, smoke) {
  ctx.strokeStyle = PALETTE.skid;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = s.alpha;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of smoke) {
    ctx.fillStyle = PALETTE.smoke;
    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Speed lines at the frame's edges when the player is flat out. */
export function drawSpeedLines(ctx, speedKmh, random) {
  if (speedKmh < 170) return;
  const strength = Math.min(1, (speedKmh - 170) / 130);
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const edge = i % 4;
    const t = random();
    const len = 30 + random() * 60;
    ctx.beginPath();
    if (edge === 0) {
      ctx.moveTo(t * WORLD.width, 0);
      ctx.lineTo(t * WORLD.width, len);
    } else if (edge === 1) {
      ctx.moveTo(t * WORLD.width, WORLD.height);
      ctx.lineTo(t * WORLD.width, WORLD.height - len);
    } else if (edge === 2) {
      ctx.moveTo(0, t * WORLD.height);
      ctx.lineTo(len, t * WORLD.height);
    } else {
      ctx.moveTo(WORLD.width, t * WORLD.height);
      ctx.lineTo(WORLD.width - len, t * WORLD.height);
    }
    ctx.stroke();
  }
}

/** A dark rounded panel for HUD text, so it reads over grass and asphalt alike. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

/** The race HUD: lap, position, time, speed, minimap and lap times. */
export function drawHud(ctx, hud, track) {
  ctx.textBaseline = 'alphabetic';
  // Top left: lap and position.
  panel(ctx, 16, 14, 208, 78);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`LAP ${Math.min(hud.lap, hud.laps)}/${hud.laps}`, 30, 48);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = hud.position === 1 ? PALETTE.line : PALETTE.text;
  ctx.fillText(`${hud.positionText}  ·  ${hud.time}`, 30, 76);
  // Top right: minimap.
  const mapW = 190;
  const mapH = 108;
  const mapX = WORLD.width - mapW - 16;
  const mapY = 14;
  panel(ctx, mapX, mapY, mapW, mapH);
  const sx = (mapW - 24) / WORLD.width;
  const sy = (mapH - 24) / WORLD.height;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const x = mapX + 12 + p.x * sx;
    const y = mapY + 12 + p.y * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const dot of hud.dots) {
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(mapX + 12 + dot.x * sx, mapY + 12 + dot.y * sy, dot.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bottom right: speed.
  panel(ctx, WORLD.width - 216, WORLD.height - 92, 200, 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(`${hud.speedKmh}`, WORLD.width - 76, WORLD.height - 40);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('km/h', WORLD.width - 28, WORLD.height - 40);
  // Speed bar under the number.
  const barW = 168;
  const barX = WORLD.width - 200;
  const barY = WORLD.height - 30;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, barX, barY, barW, 8, 4);
  ctx.fill();
  ctx.fillStyle = hud.speedKmh > 240 ? PALETTE.accent : '#4ade80';
  const fillW = Math.max(4, (hud.speedKmh / 330) * barW);
  roundRect(ctx, barX, barY, fillW, 8, 4);
  ctx.fill();
  // Bottom left: lap times.
  if (hud.lastLap || hud.bestLap) {
    panel(ctx, 16, WORLD.height - 92, 208, 78);
    ctx.textAlign = 'left';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('LAST LAP', 30, WORLD.height - 62);
    ctx.fillText('BEST LAP', 30, WORLD.height - 34);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(hud.lastLap || '--:--.---', 130, WORLD.height - 62);
    ctx.fillText(hud.bestLap || '--:--.---', 130, WORLD.height - 34);
  }
}

/** The three countdown lights over the track, then GO. */
export function drawCountdown(ctx, lights, go) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  const cx = WORLD.width / 2;
  const cy = 220;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, cx - 190, cy - 70, 380, 140, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  for (let i = 0; i < 3; i += 1) {
    const x = cx - 110 + i * 110;
    const lit = lights > i;
    ctx.fillStyle = lit ? '#ff3b30' : '#3a2024';
    ctx.beginPath();
    ctx.arc(x, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255, 80, 60, 0.35)';
      ctx.beginPath();
      ctx.arc(x, cy, 44, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = go ? '#4ade80' : PALETTE.text;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(go ? 'GO!' : 'GET READY', cx, cy + 130);
}

/** The title screen: the game's name, the promise, and how to play. */
export function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.55)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 92px ${FONT}`;
  ctx.fillText('EMBER CIRCUIT', WORLD.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText('Three laps. Four cars. One sunset straight.', WORLD.width / 2, 300);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 19px ${FONT}`;
  ctx.fillText('↑ accelerate   ↓ brake   ← → steer   SPACE drift   M mute', WORLD.width / 2, 350);
  drawButton(ctx, WORLD.width / 2 - 130, 400, 260, 62, 'START RACE', true);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText('Brake early, carry speed out — the corners decide this race.', WORLD.width / 2, 500);
}

/** The car-select screen: three cards, one per car, with what each one does. */
export function drawSelect(ctx, selected) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.6)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 48px ${FONT}`;
  ctx.fillText('PICK YOUR CAR', WORLD.width / 2, 130);
  const cardW = 300;
  const cardH = 350;
  const gap = 36;
  const total = cardW * 3 + gap * 2;
  const x0 = (WORLD.width - total) / 2;
  CARS.forEach((car, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 180;
    const active = i === selected;
    ctx.fillStyle = active ? 'rgba(255, 140, 26, 0.16)' : PALETTE.panel;
    ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = active ? 3 : 1;
    roundRect(ctx, x, y, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();
    // A top-down car, drawn big so the silhouette tells them apart.
    ctx.save();
    ctx.translate(x + cardW / 2, y + 120);
    ctx.rotate(Math.PI / 2);
    const fake = { spec: car, x: 0, y: 0, angle: 0, _steer: 0 };
    ctx.scale(2.4, 2.4);
    drawCar(ctx, fake, car.color, car.dark, `${i + 1}`, false);
    ctx.restore();
    ctx.fillStyle = car.color;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(car.name, x + cardW / 2, y + 220);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 17px ${FONT}`;
    ctx.fillText(car.tag, x + cardW / 2, y + 252);
    // Stat bars: top speed, acceleration, grip.
    drawStat(ctx, x + 40, y + 278, 'SPEED', car.topSpeed / 365);
    drawStat(ctx, x + 40, y + 300, 'ACCEL', car.accel / 265);
    drawStat(ctx, x + 40, y + 322, 'GRIP', car.grip / 3.6);
    if (active) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText('◀  SELECTED  ▶', x + cardW / 2, y + cardH - 14);
    }
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 18px ${FONT}`;
  ctx.fillText('← → to choose, ENTER to race — or click a card', WORLD.width / 2, 560);
}

function drawStat(ctx, x, y, label, value) {
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 62, y - 10, 160, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  roundRect(ctx, x + 62, y - 10, Math.max(6, 160 * value), 8, 4);
  ctx.fill();
}

/** The results screen: the standings, the times, and the way back in. */
export function drawResults(ctx, rows, playerWon, bestLap) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.62)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = playerWon ? PALETTE.line : PALETTE.text;
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(playerWon ? 'YOU WIN!' : 'RACE OVER', WORLD.width / 2, 130);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 20px ${FONT}`;
  ctx.fillText(`Best lap ${bestLap || '--:--.---'}`, WORLD.width / 2, 168);
  const rowH = 56;
  const tableW = 560;
  const x0 = (WORLD.width - tableW) / 2;
  const y0 = 210;
  rows.forEach((row, i) => {
    const y = y0 + i * rowH;
    ctx.fillStyle = row.isPlayer ? 'rgba(255, 140, 26, 0.16)' : PALETTE.panel;
    ctx.strokeStyle = row.isPlayer ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = row.isPlayer ? 2 : 1;
    roundRect(ctx, x0, y, tableW, rowH - 10, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(`${i + 1}`, x0 + 22, y + 30);
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x0 + 78, y + 23, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(row.name, x0 + 102, y + 30);
    ctx.textAlign = 'right';
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(row.time, x0 + tableW - 22, y + 30);
  });
  drawButton(ctx, WORLD.width / 2 - 130, y0 + rows.length * rowH + 24, 260, 62, 'RACE AGAIN', true);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 17px ${FONT}`;
  ctx.fillText('Press R or click the button to race again', WORLD.width / 2, y0 + rows.length * rowH + 118);
}

/** A button the mouse can click; returns nothing, main.js owns the hit boxes. */
export function drawButton(ctx, x, y, w, h, label, primary) {
  ctx.fillStyle = primary ? PALETTE.accent : PALETTE.panel;
  ctx.strokeStyle = primary ? '#ffb066' : PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = primary ? '#1a1206' : PALETTE.text;
  ctx.font = `800 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}
