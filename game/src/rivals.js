// The rival field: three AI drivers who follow the racing line, brake early
// for corners, and stay close for a whole race. Rubber-banding keeps the field
// bunched — a rival behind the player finds a little extra pace, one ahead
// gives a little back — so the race is decided on the last lap, not the first
// corner. Collisions are soft bumps, not crashes: cars push apart and carry on.

import { RUBBER_BAND } from './config.js';
import { aiInput, raceProgress } from './car.js';

/** One rival: its car, its name and colours, its skill, and its racing line offset. */
export function createRival(def, spec, x, y, angle, laneOffset) {
  return {
    def,
    car: null, // filled in by the caller with createCar
    laneOffset,
    x0: x,
    y0: y,
    angle0: angle,
  };
}

/**
 * The input a rival wants this step. `playerTotal` is the player's race
 * progress; the rival's target speed moves a little toward the player so the
 * field never strings out.
 */
export function rivalInput(rival, track, playerTotal) {
  const car = rival.car;
  const myTotal = raceProgress(car, track);
  const gap = playerTotal - myTotal;
  let target = car.spec.topSpeed * rival.def.skill;
  if (gap > RUBBER_BAND.gap) target *= 1 + RUBBER_BAND.behindBoost;
  else if (gap < -RUBBER_BAND.gap) target *= 1 - RUBBER_BAND.aheadCap;
  const input = aiInput(car, track, target, rival.laneOffset);
  return input;
}

/** Push two overlapping cars apart and trade a little of their speed. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const min = 34;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const aAlong = a.speed * 0.5 + b.speed * 0.5;
  a.speed = a.speed * 0.85 + b.speed * 0.15;
  b.speed = b.speed * 0.85 + a.speed * 0.15;
  a.speed = Math.min(a.speed, aAlong + 40);
  return true;
}

/** Rank the cars by race progress: first in the returned list leads the race. */
export function standings(cars, track) {
  return [...cars].sort((a, b) => raceProgress(b, track) - raceProgress(a, track));
}
