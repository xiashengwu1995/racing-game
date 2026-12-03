// One car, player or rival: the same arcade physics for both, so the field is
// honest. A car has a forward speed, a sideways slip that bleeds away, and a
// nose it points with. Braking early into a corner pays: the car keeps its grip
// and carries speed out. Sliding on the handbrake looks fast and is not.

import { GRASS, STEP } from './config.js';
import { nearestSample, maxCurveAhead } from './track.js';

/** Create a car from a tuning spec, sitting at (x, y) and facing `angle`. */
export function createCar(spec, x, y, angle) {
  return {
    spec,
    x,
    y,
    angle,
    speed: 0,
    slipX: 0,
    slipY: 0,
    drifting: false,
    offTrack: false,
    sample: 0,
    lap: 1,
    lapStart: 0,
    total: 0,
    lastLapMs: null,
    bestLapMs: null,
    finished: false,
    finishMs: null,
    scrape: 0,
  };
}

/**
 * One physics step. `input` is { throttle, brake, steer, drift } with steer in
 * -1..1. `track` is the built track. Returns the events this step raised:
 * 'skid' when the tyres slide, 'dust' when the car is off the road, so the
 * caller can draw marks and smoke and play the sound.
 */
export function stepCar(car, input, track, dt) {
  const events = [];
  const spec = car.spec;

  // Where the car is on the road, and whether it has left it.
  const near = nearestSample(track, car.x, car.y, car.sample, 24);
  car.sample = near.index;
  car.offTrack = near.distance > track.halfWidth - 4;

  const grip = car.offTrack ? spec.grip * GRASS.grip : spec.grip;
  const topSpeed = car.offTrack ? spec.topSpeed * GRASS.speed : spec.topSpeed;

  // Straight-line speed: throttle pulls forward, brake pulls back, drag always pulls.
  if (input.throttle > 0) car.speed += spec.accel * input.throttle * dt;
  if (input.brake > 0) {
    car.speed -= (car.speed > 12 ? spec.brake : spec.accel * 0.55) * input.brake * dt;
  }
  car.speed -= car.speed * 0.22 * dt;
  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - 320 * dt);
  if (car.speed < -70) car.speed = -70;

  // Steering bites harder as speed builds, then fades a little at the very top,
  // so a car is twitchy in the hairpin and steady on the straight.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 130);
  const highSpeedCalm = 1 - 0.28 * Math.min(1, Math.abs(car.speed) / topSpeed);
  let turnRate = input.steer * grip * speedFactor * highSpeedCalm;
  car.drifting = false;
  if (input.drift && Math.abs(car.speed) > 150) {
    car.drifting = true;
    turnRate *= 1.55;
    // The slide: sideways speed that the tyres have to scrub off.
    const sideX = Math.cos(car.angle + Math.PI / 2);
    const sideY = Math.sin(car.angle + Math.PI / 2);
    const slide = input.steer * 150 * dt;
    car.slipX += sideX * slide;
    car.slipY += sideY * slide;
    if (Math.abs(input.steer) > 0.2) events.push('skid');
  }
  car.angle += turnRate * dt * (car.speed >= 0 ? 1 : -1);

  // The slip decays as the tyres find grip again; on grass it hangs around longer.
  const slipDecay = car.offTrack ? 1.1 : 3.2;
  car.slipX -= car.slipX * slipDecay * dt;
  car.slipY -= car.slipY * slipDecay * dt;

  car.x += Math.cos(car.angle) * car.speed * dt + car.slipX * dt;
  car.y += Math.sin(car.angle) * car.speed * dt + car.slipY * dt;

  if (car.offTrack && Math.abs(car.speed) > 60) events.push('dust');
  return events;
}

/**
 * Lap bookkeeping: call after stepCar. `nowMs` is the race clock. Returns
 * 'lap' when the car crosses the line to start a new lap, 'finish' when it
 * completes the final lap, or null.
 */
export function checkLap(car, track, laps, nowMs) {
  if (car.finished) return null;
  // Crossing the line means the sample wrapped from the end of the lap to the start.
  // But the grid sits just behind the line, so the first crossing is the race
  // start, not a lap: a wrap only counts once the car has driven more than half
  // a lap forward since the last crossing.
  const prev = car._prevSample ?? car.sample;
  let delta = car.sample - prev;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  if (delta > 0) car._forward = (car._forward || 0) + (delta * track.length) / track.count;
  if ((car._forward || 0) > track.length * 0.5) car._armed = true;
  const wrapped = prev > track.count * 0.75 && car.sample < track.count * 0.25;
  car._prevSample = car.sample;
  if (!wrapped || !car._armed) return null;
  car._armed = false;
  car._forward = 0;
  const lapMs = nowMs - car.lapStart;
  car.lastLapMs = lapMs;
  if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
  car.lap += 1;
  car.lapStart = nowMs;
  if (car.lap > laps) {
    car.finished = true;
    car.finishMs = nowMs;
    return 'finish';
  }
  return 'lap';
}

/** Total race progress, for the standings: laps done plus distance along this lap. */
export function raceProgress(car, track) {
  return (car.lap - 1) * track.length + track.dist[car.sample];
}

/** How fast the car is going, in the km/h the speed readout shows. */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.9);
}

/**
 * The steering an AI driver wants: aim at a point ahead on the centreline and
 * slow for the bends coming up, so it brakes early instead of sailing off.
 * Returns { throttle, brake, steer, drift }.
 */
export function aiInput(car, track, targetSpeed, laneOffset = 0) {
  const look = 90 + Math.abs(car.speed) * 0.55;
  const ahead = nearestSample(track, car.x, car.y, car.sample, 24);
  const step = track.length / track.count;
  const jump = Math.round(look / step);
  const target = track.points[(ahead.index + jump) % track.count];
  const next = track.points[(ahead.index + jump + 1) % track.count];
  const heading = Math.atan2(next.y - target.y, next.x - target.x);
  const tx = target.x + Math.cos(heading + Math.PI / 2) * laneOffset;
  const ty = target.y + Math.sin(heading + Math.PI / 2) * laneOffset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // Brake for the worst bend in the next stretch, before reaching it.
  const bend = maxCurveAhead(track, ahead.index, look + 120);
  const cornerSpeed = 340 - bend * 620;
  const wantSpeed = Math.min(targetSpeed, Math.max(150, cornerSpeed));
  const throttle = car.speed < wantSpeed ? 1 : 0;
  const brake = car.speed > wantSpeed + 25 ? 1 : 0;
  return { throttle, brake, steer, drift: false };
}

export { STEP };
