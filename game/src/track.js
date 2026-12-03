// Ember Circuit — the track itself: one closed loop with a shape you remember.
// A hairpin on the left, an S through the top, a long sweeper on the right and a
// flat-out straight home. The centreline is a Catmull-Rom spline through the
// control points, sampled densely so progress, curvature and drawing all agree.

import { WORLD } from './config.js';

/** The circuit's control points, clockwise, in world coordinates. */
export const CONTROL_POINTS = [
  { x: 250, y: 565 },
  { x: 185, y: 430 },
  { x: 215, y: 265 },
  { x: 355, y: 165 },
  { x: 555, y: 145 },
  { x: 705, y: 195 },
  { x: 765, y: 305 },
  { x: 885, y: 335 },
  { x: 1065, y: 300 },
  { x: 1135, y: 425 },
  { x: 1085, y: 560 },
  { x: 905, y: 605 },
  { x: 765, y: 555 },
  { x: 640, y: 600 },
  { x: 460, y: 610 },
];

/** Half the track's width, in world units. */
export const HALF_WIDTH = 44;

/** How many samples the spline is cut into: one every few world units. */
const SAMPLES_PER_SEGMENT = 42;

/** Catmull-Rom interpolation between p1 and p2, with p0 and p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/**
 * Build the track: sampled centreline points with cumulative distance, total
 * length, and a curvature value at every sample (how sharply the road bends
 * there, so drivers know when to brake). Sample 0 is the start/finish line.
 */
export function buildTrack() {
  const n = CONTROL_POINTS.length;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = points.length;
  const dist = new Array(count).fill(0);
  let length = 0;
  for (let i = 1; i <= count; i += 1) {
    const a = points[i - 1];
    const b = points[i % count];
    length += Math.hypot(b.x - a.x, b.y - a.y);
    dist[i % count] = length;
  }
  // Curvature from the turn between the segments either side of each sample.
  const curve = new Array(count).fill(0);
  for (let i = 0; i < count; i += 1) {
    const a = points[(i - 6 + count) % count];
    const b = points[i];
    const c = points[(i + 6) % count];
    const headingIn = Math.atan2(b.y - a.y, b.x - a.x);
    const headingOut = Math.atan2(c.y - b.y, c.x - b.x);
    let turn = headingOut - headingIn;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    curve[i] = Math.abs(turn);
  }
  return { points, dist, curve, length, count, halfWidth: HALF_WIDTH };
}

/**
 * The nearest centreline sample to (x, y), searching only a window around
 * `hint` so a car can never teleport its progress to the far side of the lap.
 * Returns { index, distance, along } where `along` is the distance along the
 * lap in world units.
 */
export function nearestSample(track, x, y, hint, window) {
  let best = hint;
  let bestD2 = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = (((hint + k) % track.count) + track.count) % track.count;
    const p = track.points[i];
    const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestD2), along: track.dist[best] };
}

/** The point `ahead` world units along the track from sample `index`. */
export function pointAhead(track, index, ahead) {
  const step = track.length / track.count;
  const jump = Math.round(ahead / step);
  return track.points[(((index + jump) % track.count) + track.count) % track.count];
}

/** The sharpest bend in the next `ahead` world units from sample `index`. */
export function maxCurveAhead(track, index, ahead) {
  const step = track.length / track.count;
  const jump = Math.max(1, Math.round(ahead / step));
  let worst = 0;
  for (let k = 0; k <= jump; k += 1) {
    worst = Math.max(worst, track.curve[(index + k) % track.count]);
  }
  return worst;
}

/** Where the grid slots sit: two rows just behind the start/finish line. */
export function gridSlots(track) {
  const slots = [];
  const step = track.length / track.count;
  for (let row = 0; row < 2; row += 1) {
    for (let side = 0; side < 2; side += 1) {
      const back = 34 + row * 46;
      const jump = Math.round(back / step);
      const i = (((0 - jump) % track.count) + track.count) % track.count;
      const p = track.points[i];
      const q = track.points[(i + 1) % track.count];
      const heading = Math.atan2(q.y - p.y, q.x - p.x);
      const nx = Math.cos(heading + Math.PI / 2);
      const ny = Math.sin(heading + Math.PI / 2);
      const lateral = (side === 0 ? -1 : 1) * 20;
      slots.push({ x: p.x + nx * lateral, y: p.y + ny * lateral, angle: heading });
    }
  }
  return slots;
}

/** The world bounds the camera shows; the track stays inside them. */
export function worldBounds() {
  return { x: 0, y: 0, width: WORLD.width, height: WORLD.height };
}
