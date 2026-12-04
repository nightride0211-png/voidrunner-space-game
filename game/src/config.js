// Voidrunner — Starlight Salvage: tuning constants. One place for every number the
// rules use, so balance changes do not touch the simulation or the renderer.
export const STEP = 1 / 60;
export const BEST_KEY = 'voidrunner.best.ore';

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 3000 };

export const SHIP = {
  radius: 14,
  accel: 260,          // thrust acceleration, world units / s^2
  maxSpeed: 430,
  damping: 0.35,       // velocity lost per second with no thrust
  turnRate: 5.2,       // radians / s when steering with A/D while thrusting
  fuelBurn: 6,         // fuel per second of manual thrust
  autoBurn: 3,         // fuel per second of autopilot thrust (efficient cruise)
  mineRange: 110,      // must be this close to a planet to mine it
  mineSpeed: 70,       // and this slow
  dockRange: 130,
  dockSpeed: 70,
};

export const GAME = {
  systems: 8,
  oreTarget: 150,      // ore to haul home to win
  fuelMax: 100,
  hullMax: 100,
  mineRate: 7,         // ore per second while mining
  richMineMult: 2,     // a rich vein mines this many times as fast
  richChance: 0.25,    // share of ore planets that hold a rich vein
  salvageRate: 14,     // ore per second while salvaging a derelict
  derelictOre: 25,     // ore aboard each derelict freighter
  derelicts: 2,        // derelict sites per sector
  refuelRate: 30,      // fuel per second while docked
  repairRate: 12,      // hull per second while docked
  repairOreCost: 1,    // ore per 6 hull repaired
  asteroidDamage: 9,
  adriftSeconds: 6,    // out of fuel and undocked this long: lost
  startFuel: 100,
  startOre: 0,
};

export const SYSTEM_NAMES = [
  'Halcyon', 'Vireo', 'Kestrel', 'Nadir', 'Sable', 'Iolanthe', 'Perrin', 'Ostara',
];

export const PLANET_NAMES = [
  'Aurel', 'Bruma', 'Caelum', 'Dross', 'Ember', 'Ferrum', 'Glimmer', 'Hollow',
  'Iris', 'Juno', 'Kobold', 'Lumen', 'Mire', 'Nix', 'Onyx', 'Pyre',
  'Quartz', 'Rime', 'Silt', 'Tarn', 'Umbra', 'Vesper', 'Wren', 'Xanthe',
];

export const PLANET_NOTES = [
  'Iron-rich crust, easy pickings.',
  'Veins of bright ore near the surface.',
  'Old impact craters expose the good stuff.',
  'Thin atmosphere, rich regolith.',
  'Crystalline outcrops glint in the starlight.',
  'Dense metallic core, shallow digs.',
];

// Dead freighters adrift between the stars: fly close, hold E, and strip them.
export const DERELICT_NAMES = [
  'SS Halcyon Drift',
  'The Long Silence',
  'Icarus Nine',
  'Vessel Anselm',
  'The Pale Cartographer',
  'SS Wrenfall',
];

// One star colour per system, so each system reads as a different place.
export const STAR_COLORS = [
  '#ffd9a0', '#9fc4ff', '#ffb08a', '#ff9a7a',
  '#fff3d6', '#c9b8ff', '#ffc46b', '#a8d8ff',
];

export const PLANET_COLORS = [
  '#c98a4b', '#7fa8c9', '#b5533c', '#8fae6b', '#d8c27a', '#9a7fc9', '#6bb3a4', '#c97b9a',
];
