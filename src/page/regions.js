/**
 * The regions of the valley, in the order they are travelled: what the page
 * knows of each. `art/regions.py` has the other half, soils and lamps.
 *   sun     where it stands, in shares of the screen; its colour; how far its glow reaches
 *   mists   the colour each far layer ends in, below its picture
 *   plants  the head that a stem carries, its height in metres, its colour; `hangs` if the head hangs
 *   grass   colours of the blades, dark and light
 */
export const REGIONS = {
  meadow: {
    name: 'Dew Meadows',
    sun: { x: 0.2, y: 0.16, color: '255, 246, 216', reach: 0.5 },
    mists: { far: '#bdd6cd', near: '#8fb6ab' },
    plants: [
      { head: 'moonpenny', height: [0.4, 0.78], stem: '#6c8c4c' },
      { head: 'dewbell', height: [0.5, 0.85], stem: '#6c8c4c', hangs: true },
      { head: 'seedclock', height: [0.35, 0.65], stem: '#839a62' },
    ],
    grass: ['#5f8248', '#8fae55'],
    creatures: ['snib', 'peerpod', 'plod'],
  },
  banks: {
    name: 'Windbanks',
    sun: { x: 0.72, y: 0.1, color: '255, 255, 240', reach: 0.6 },
    mists: { far: '#dfe0c8', near: '#c0c29b' },
    plants: [
      { head: 'reedmace', height: [0.8, 1.25], stem: '#9aa062' },
      { head: 'thrift', height: [0.26, 0.48], stem: '#94a06a' },
      { head: 'foamcup', height: [0.4, 0.72], stem: '#8ba06c' },
    ],
    grass: ['#a3a552', '#d6cf86'],
    creatures: ['flit', 'peerpod', 'stilter'],
  },
  heath: {
    name: 'Dusk Heath',
    sun: { x: 0.12, y: 0.42, color: '255, 214, 204', reach: 0.62 },
    mists: { far: '#c3bfd6', near: '#9793b4' },
    plants: [
      { head: 'cottontuft', height: [0.45, 0.85], stem: '#6c8a80' },
      { head: 'duskspike', height: [0.24, 0.42], stem: '#6b8478' },
      { head: 'shyhood', height: [0.45, 0.78], stem: '#6c8a80', hangs: true },
    ],
    grass: ['#5f8a78', '#94bd9d'],
    creatures: ['flit', 'dawdle', 'plod'],
  },
  ridge: {
    name: 'Ember Ridge',
    sun: { x: 0.5, y: 0.5, color: '255, 236, 176', reach: 0.66 },
    mists: { far: '#e8c8b8', near: '#c09a8c' },
    plants: [
      { head: 'plume', height: [0.6, 1.05], stem: '#b79a5a' },
      { head: 'paperlamp', height: [0.6, 0.95], stem: '#a08a54', hangs: true },
      { head: 'saucer', height: [0.34, 0.66], stem: '#a39458' },
    ],
    grass: ['#a8803c', '#e2ba60'],
    creatures: ['snib', 'dawdle', 'stilter'],
  },
};
