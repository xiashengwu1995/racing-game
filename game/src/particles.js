// Skid marks, dust and bump sparks: the marks a race leaves behind. Skid
// marks stay on the track and fade slowly, so a corner shows where cars have
// been sliding; smoke puffs rise and die in a second.

import { makeRandom } from './random.js';

/**
 * Create the particle store: capped lists, so a long race cannot grow it,
 * with methods the world calls as cars slide, stray and touch.
 */
export function createParticles() {
  const particles = {
    skids: [],
    smoke: [],
    random: makeRandom(20261202),

    /** A skid mark behind each rear wheel while the car slides. */
    addSkid(car) {
      const back = 12;
      const bx = car.x - Math.cos(car.angle) * back;
      const by = car.y - Math.sin(car.angle) * back;
      const sideX = Math.cos(car.angle + Math.PI / 2);
      const sideY = Math.sin(car.angle + Math.PI / 2);
      for (const side of [-8, 8]) {
        const x = bx + sideX * side;
        const y = by + sideY * side;
        const last = particles.skids[particles.skids.length - 1];
        const continues = last && last.side === side;
        particles.skids.push({
          x1: continues ? last.x2 : x,
          y1: continues ? last.y2 : y,
          x2: x,
          y2: y,
          alpha: 0.55,
          side,
        });
      }
      if (particles.skids.length > 500) particles.skids.splice(0, particles.skids.length - 500);
    },

    /** Dust kicked up off the road. */
    addDust(car) {
      const rnd = particles.random;
      particles.smoke.push({
        x: car.x - Math.cos(car.angle) * 10 + (rnd() - 0.5) * 14,
        y: car.y - Math.sin(car.angle) * 10 + (rnd() - 0.5) * 14,
        r: 5 + rnd() * 6,
        alpha: 0.5,
        life: 0.9,
      });
      if (particles.smoke.length > 120) particles.smoke.splice(0, particles.smoke.length - 120);
    },

    /** A puff where two cars touched. */
    addBump(a, b) {
      const rnd = particles.random;
      particles.smoke.push({
        x: (a.x + b.x) / 2 + (rnd() - 0.5) * 10,
        y: (a.y + b.y) / 2 + (rnd() - 0.5) * 10,
        r: 4 + rnd() * 4,
        alpha: 0.7,
        life: 0.5,
      });
    },

    /** Age the smoke and fade the oldest skid marks. */
    step(dt) {
      for (let i = particles.smoke.length - 1; i >= 0; i -= 1) {
        const p = particles.smoke[i];
        p.life -= dt;
        p.r += 14 * dt;
        p.alpha = Math.max(0, p.life * 0.55);
        if (p.life <= 0) particles.smoke.splice(i, 1);
      }
      for (const s of particles.skids) s.alpha = Math.max(0.12, s.alpha - dt * 0.02);
    },
  };
  return particles;
}
