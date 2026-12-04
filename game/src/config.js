// Every tuning number, colour and place in one place. The star map is a fixed
// 768x480 logical area (the judge's cover size); the renderer scales it to the
// window, so no rule below depends on the screen size. The top 64 px are the HUD.

export const FIELD = { width: 768, height: 480, hudHeight: 64 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The mission window, in seconds: the expedition ends when the clock runs out. */
export const MISSION_SECONDS = 300;

/** The ship. Thrust is an acceleration; drift is the point, so drag is gentle. */
export const SHIP = {
  radius: 9,
  turnSpeed: 3.6,
  thrustAccel: 175,
  retroDecel: 210,
  maxSpeed: 240,
  drag: 0.12,
  hull: 100,
  collisionDamage: 8,
  asteroidDamage: 6,
  invulnerable: 1.0,
};

/** Fuel: thrust burns per second at full throttle; a scan costs a flat amount. */
export const FUEL = {
  max: 100,
  thrustBurn: 2.0,
  retroBurn: 1.2,
  scanCost: 2,
  rescueCost: 25,
  rescueFuel: 50,
  rescueTime: 20,
  lowWarning: 20,
};

/** Cargo: units a landing loads, and the hold's size. */
export const CARGO = { capacity: 12, sellHalfOnTimeout: true };

/** The scanner: pulse reach in px, cooldown in seconds, discovery radius. */
export const SCAN = { range: 260, cooldown: 6, discoverRadius: 150, pulseSeconds: 1.2 };

/** Docking: close and slow enough to land; mining takes this long. The pad is
 * wider than the collision shell so a ship can stop inside it without a scrape. */
export const DOCK = { radiusPad: 40, maxSpeed: 70, mineSeconds: 2.2 };

/** Upgrades sold at Harbor Light, each once. */
export const UPGRADES = [
  { id: 'tank', key: '1', name: 'BIG TANK', desc: '+40 max fuel', cost: 60 },
  { id: 'scanner', key: '2', name: 'LONG SCAN', desc: '+120 scan range', cost: 50 },
  { id: 'cargo', key: '3', name: 'BIG HOLD', desc: '+6 cargo', cost: 40 },
  { id: 'engine', key: '4', name: 'HOT ENGINE', desc: '+25% thrust', cost: 70 },
];

/** The three ores: colour, credits per unit, and the icon letter drawn in the HUD. */
export const ORES = {
  HELIUM: { name: 'HELIUM-3', short: 'He3', colour: '#6ee7ff', credits: 6 },
  TITANIUM: { name: 'TITANIUM', short: 'Ti', colour: '#ffb454', credits: 8 },
  XENO: { name: 'XENOCRYSTAL', short: 'Xe', colour: '#c77dff', credits: 14 },
};

/**
 * The twelve places of the map. `yield` is the ore and units a landing loads.
 * `finds` are the two discoveries each place holds: the first is logged on landing,
 * the second when a scan answers beside it. `hidden` places do not draw until a
 * scan reveals them. `bonus` is a one-off effect a discovery grants.
 */
export const SITES = [
  {
    id: 'harbor', name: 'HARBOR LIGHT', kind: 'station', x: 96, y: 290, radius: 24,
    colour: '#ffd166', yield: null,
    finds: [
      { name: 'Home berth', text: 'Harbor Light — fuel, sales, upgrades' },
      { name: 'Old manifest', text: 'A freighter log names Gleam as the rich one' },
    ],
  },
  {
    id: 'rust', name: 'RUST FIELD', kind: 'derelict', x: 150, y: 175, radius: 16,
    colour: '#b08968', yield: { ore: 'TITANIUM', units: 2 },
    finds: [
      { name: 'Derelict freighter', text: 'Salvaged hull plates (+2 TITANIUM)' },
      { name: 'Ancient relay', text: 'A dead relay hums back to life', bonus: 'scanner' },
    ],
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'lava', x: 215, y: 125, radius: 20,
    colour: '#ff6b35', yield: { ore: 'TITANIUM', units: 3 },
    finds: [
      { name: 'Basalt flows', text: 'Fresh lava tubes, still warm' },
      { name: 'Magma vent', text: 'A vent cracks open and seals itself' },
    ],
  },
  {
    id: 'verdant', name: 'VERDANT', kind: 'ocean', x: 375, y: 100, radius: 23,
    colour: '#3ec98f', yield: { ore: 'XENO', units: 3 },
    finds: [
      { name: 'Spore reefs', text: 'Glowing reefs pulse under the sea' },
      { name: 'Tide pools', text: 'Pools full of crystal spores' },
    ],
  },
  {
    id: 'dune', name: 'DUNE', kind: 'desert', x: 520, y: 125, radius: 19,
    colour: '#e0a458', yield: { ore: 'TITANIUM', units: 2 },
    finds: [
      { name: 'Dune sea', text: 'A sea of sand, marching east' },
      { name: 'Buried rover', text: 'An old rover, half sunk, still beeping' },
    ],
  },
  {
    id: 'frost', name: 'FROST', kind: 'ice', x: 665, y: 125, radius: 21,
    colour: '#a8d8ea', yield: { ore: 'HELIUM', units: 3 },
    finds: [
      { name: 'Ice caves', text: 'Helium frost on every wall' },
      { name: 'Fuel seep', text: 'Gas seeps from a crack — free fuel', bonus: 'fuel' },
    ],
  },
  {
    id: 'tempest', name: 'TEMPEST', kind: 'giant', x: 655, y: 300, radius: 33,
    colour: '#e07a9a', yield: { ore: 'HELIUM', units: 4 },
    finds: [
      { name: 'Storm eye', text: 'A storm wider than a moon' },
      { name: 'Ring shepherds', text: 'Moonlets herd the rings' },
    ],
  },
  {
    id: 'gleam', name: 'GLEAM', kind: 'crystal', x: 705, y: 425, radius: 20,
    colour: '#c77dff', yield: { ore: 'XENO', units: 4 },
    finds: [
      { name: 'Crystal forest', text: 'Spires that sing in the wind' },
      { name: 'Heart geode', text: 'A geode the size of a house' },
    ],
  },
  {
    id: 'ember', name: 'EMBER', kind: 'volcanic', x: 520, y: 425, radius: 21,
    colour: '#ff8c42', yield: { ore: 'XENO', units: 3 },
    finds: [
      { name: 'Ash plains', text: 'Ash falls like grey snow' },
      { name: 'Fire fountains', text: 'Lava fountains on a timer' },
    ],
  },
  {
    id: 'hollow', name: 'HOLLOW', kind: 'belt', x: 390, y: 395, radius: 17,
    colour: '#9c6644', yield: { ore: 'TITANIUM', units: 3 },
    finds: [
      { name: 'Tumbled rocks', text: 'Rocks that never became a world' },
      { name: 'Nickel heart', text: 'A metal core, cold and rich' },
    ],
  },
  {
    id: 'tide', name: 'TIDE', kind: 'water', x: 215, y: 330, radius: 23,
    colour: '#4cc9f0', yield: { ore: 'HELIUM', units: 2 },
    finds: [
      { name: 'Shallow seas', text: 'Seas you could wade in' },
      { name: 'Whale song', text: 'Something huge sings below' },
    ],
  },
  {
    id: 'veil', name: 'THE VEIL', kind: 'nebula', x: 430, y: 240, radius: 18,
    colour: '#b5179e', yield: { ore: 'XENO', units: 3 }, hidden: true,
    finds: [
      { name: 'Veil anomaly', text: 'A nebula that hides a whole world' },
      { name: 'Survey beacon', text: 'A beacon that maps the whole system', bonus: 'reveal' },
    ],
  },
];

/** Drifting rocks in the Hollow belt: count, speed range, sizes. */
export const ASTEROIDS = { count: 10, minSpeed: 6, maxSpeed: 18, minRadius: 4, maxRadius: 9 };

/** Credits per discovery, and the debrief rank bands (credits). */
export const DISCOVERY_CREDITS = 10;
export const RANKS = [
  { min: 450, title: 'LEGEND OF THE BELT' },
  { min: 300, title: 'STAR CHART MASTER' },
  { min: 150, title: 'SEASONED PROSPECTOR' },
  { min: 0, title: 'ROOKIE SURVEYOR' },
];

export const PALETTE = {
  space: '#05070f',
  nebulaA: '#2d1b4e',
  nebulaB: '#0f3a4a',
  hud: '#0e1626',
  hudEdge: '#22304a',
  text: '#eef1f5',
  muted: '#8b93a3',
  gold: '#ffd166',
  ship: '#f4f1de',
  shipTrim: '#ff6b35',
  trail: '#ffb454',
  danger: '#e5534b',
  ok: '#3ec98f',
  panel: 'rgba(10, 16, 30, 0.82)',
  logLine: '#c9d4e3',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best haul is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-prospector.best';
