// The screenshot scenes behind ?shot=select|start|race|finish. Each one plays
// the real race forward from a fresh grid for a fixed number of steps, steered
// by the same AI that drives the rivals, so the frame is what a real race
// looks like — and the same seed always gives the same frame.

import { STEP } from './config.js';
import { aiInput, stepCar, checkLap, raceProgress } from './car.js';
import { rivalInput, collideCars, standings } from './rivals.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_SELECT, SCREEN_TITLE } from './render.js';

/**
 * Drive the world forward `seconds` with every car on autopilot, at the fixed
 * step, exactly as the live loop would. Returns nothing; the world is mutated.
 */
export function autopilotRace(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.clockMs += STEP * 1000;
    stepWorldOnce(world, true);
  }
}

/**
 * One world step with every car on autopilot. Shared with the live loop's
 * autopilot path so a staged frame and a played frame obey the same rules.
 */
export function stepWorldOnce(world, autopilot) {
  const dt = STEP;
  const playerInput = autopilot
    ? aiInput(world.player, world.track, world.player.spec.topSpeed * 0.985, 0)
    : world.input;
  if (autopilot) {
    // The staged driver slides the car through the sharpest corners, the way
    // a player would: it leaves skid marks, which is the point of the shot.
    playerInput.drift = Math.abs(playerInput.steer) > 0.8 && Math.abs(world.player.speed) > 200;
  }
  world.player._steer = playerInput.steer;
  const playerEvents = stepCarIntoWorld(world, world.player, playerInput, dt);
  const playerTotal = raceProgress(world.player, world.track);
  for (const rival of world.rivals) {
    const input = rivalInput(rival, world.track, playerTotal);
    rival.car._steer = input.steer;
    stepCarIntoWorld(world, rival.car, input, dt);
  }
  resolveCollisions(world);
  updateLapEvents(world, playerEvents);
  world.particles.step(dt);
  return playerEvents;
}

function stepCarIntoWorld(world, car, input, dt) {
  const events = stepCar(car, input, world.track, dt);
  for (const event of events) {
    if (event === 'skid') world.particles.addSkid(car);
    if (event === 'dust') world.particles.addDust(car);
  }
  return events;
}

function resolveCollisions(world) {
  const cars = [world.player, ...world.rivals.map((r) => r.car)];
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      if (collideCars(cars[i], cars[j])) world.particles.addBump(cars[i], cars[j]);
    }
  }
}

function updateLapEvents(world, playerEvents) {
  const cars = [world.player, ...world.rivals.map((r) => r.car)];
  for (const car of cars) {
    const event = checkLap(car, world.track, world.laps, world.clockMs);
    if (event === 'finish' && car === world.player) world.playerFinished = true;
    if (event === 'finish') world.finishedCount += 1;
  }
  if (world.finishedCount >= cars.length) world.raceOver = true;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * - select: the car-select screen, no race started.
 * - start: the grid under the countdown lights, lights 2 of 3 lit.
 * - race: mid-race, lap 2, the field bunched through the S-bends.
 * - finish: the results table after a full race.
 * Any other name is the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'select') return { screen: SCREEN_SELECT };
  if (name === 'start') {
    world.screen = SCREEN_COUNTDOWN;
    world.countdownLights = 2;
    world.countdownGo = false;
    return { screen: SCREEN_COUNTDOWN };
  }
  if (name === 'race') {
    world.screen = SCREEN_RACE;
    world.raceStarted = true;
    // Race to the middle of lap 2, where the corners bunch the field.
    autopilotRace(world, 16);
    return { screen: SCREEN_RACE };
  }
  if (name === 'finish') {
    world.screen = SCREEN_RACE;
    world.raceStarted = true;
    // A whole race, then the results table.
    const maxSteps = Math.floor(180 / STEP);
    for (let i = 0; i < maxSteps && !world.raceOver; i += 1) {
      world.clockMs += STEP * 1000;
      stepWorldOnce(world, true);
    }
    world.screen = SCREEN_RESULTS;
    world.results = buildResults(world);
    world.bestLapMs = world.player.bestLapMs ?? world.bestLapMs;
    return { screen: SCREEN_RESULTS };
  }
  return { screen: SCREEN_TITLE };
}

/** The results rows: finishers by their finish time, then anyone still out by progress. */
export function buildResults(world) {
  const cars = [
    { name: 'YOU', color: world.player.spec.color, car: world.player, isPlayer: true },
    ...world.rivals.map((r) => ({ name: r.def.name, color: r.def.color, car: r.car, isPlayer: false })),
  ];
  const ordered = [...cars].sort((a, b) => {
    const aTime = a.car.finished ? a.car.finishMs : Infinity;
    const bTime = b.car.finished ? b.car.finishMs : Infinity;
    if (aTime !== bTime) return aTime - bTime;
    return raceProgress(b.car, world.track) - raceProgress(a.car, world.track);
  });
  return ordered.map((row) => ({
    name: row.name,
    color: row.color,
    isPlayer: row.isPlayer,
    time: formatTime(row.car.finishMs ?? world.clockMs),
  }));
}

/** mm:ss.mmm, the way race timing reads. */
export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
