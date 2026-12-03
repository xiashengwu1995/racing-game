// Ember Circuit — every tuning number and colour in one place.
// The world is a fixed 1280x720 logical area and the camera shows all of it,
// so the whole track is readable in a single screenshot at any window size.

export const WORLD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A race is this many laps; the finish line means something because the race ends there. */
export const RACE_LAPS = 5;

/** How far ahead, in centreline samples, the progress search looks from the last known sample. */
export const PROGRESS_WINDOW = 24;

/** The three cars you can pick. They really do play differently. */
export const CARS = [
  {
    id: 'comet',
    name: 'COMET',
    tag: 'Balanced all-rounder',
    color: '#e5484d',
    dark: '#8f1d22',
    topSpeed: 335,
    accel: 235,
    brake: 420,
    grip: 2.9,
    drift: 1.0,
  },
  {
    id: 'dart',
    name: 'DART',
    tag: 'Nimble, loves corners',
    color: '#2dd4bf',
    dark: '#0f766e',
    topSpeed: 305,
    accel: 265,
    brake: 470,
    grip: 3.6,
    drift: 0.7,
  },
  {
    id: 'brute',
    name: 'BRUTE',
    tag: 'Fast, but it slides',
    color: '#f5a524',
    dark: '#92400e',
    topSpeed: 365,
    accel: 205,
    brake: 380,
    grip: 2.4,
    drift: 1.5,
  },
];

/** The rivals: the two cars you did not pick, plus a fourth driver. */
export const RIVALS = [
  { name: 'VEX', color: '#8b5cf6', dark: '#4c1d95', skill: 0.97 },
  { name: 'NOVA', color: '#38bdf8', dark: '#0c4a6e', skill: 1.0 },
  { name: 'ORIN', color: '#a3e635', dark: '#3f6212', skill: 0.94 },
];

/** Seconds each countdown light stays on before GO. */
export const COUNTDOWN_LIGHT_SECONDS = 0.8;

/** Rubber-banding: how much a rival's target speed moves to keep the field close. */
export const RUBBER_BAND = {
  behindBoost: 0.07,
  aheadCap: 0.05,
  gap: 260,
};

/** Off-track (grass) driving: grip and top speed are cut, and dust flies. */
export const GRASS = { grip: 0.45, speed: 0.55 };

export const PALETTE = {
  grass: '#2e7d32',
  grassDark: '#27692b',
  grassLight: '#35853a',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2f0e6',
  startLine: '#f5f5f5',
  line: '#ffd23e',
  panel: 'rgba(12, 16, 24, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f4f6f8',
  muted: '#aab4c0',
  accent: '#ff8c1a',
  smoke: 'rgba(220, 220, 215, 0.55)',
  skid: 'rgba(20, 20, 24, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
