const point = (x, y, z) => Object.freeze({ x, y, z });
const path = (...points) => Object.freeze(points.map(([x, z]) => point(x, 0, z)));
const interactionPoint = (id, x, y, z, yaw) => Object.freeze({ id, x, y, z, yaw });
const cottage = (id, x, z, width, height, depth, yaw, doorSide, doorU, windows, role = 'cottage') => Object.freeze({
  id,
  role,
  position: point(x, 0, z),
  size: Object.freeze({ width, height, depth }),
  yaw,
  door: Object.freeze({ side: doorSide, u: doorU }),
  windows: Object.freeze(windows.map(({ side, u, y = 2.05 }) => Object.freeze({ side, u, y }))),
});

// World coordinates use the village square as their origin: +X east, +Z south, +Y up.
export const VILLAGE_LAYOUT = Object.freeze({
  coordinateSystem: Object.freeze({
    origin: 'central village square',
    positiveX: 'east',
    positiveY: 'up',
    positiveZ: 'south',
  }),
  terrain: Object.freeze({
    coreSize: 80,
    worldSize: 112,
    segments: 112,
  }),
  spawn: point(0, 0, 18),
  roads: Object.freeze({
    main: path([0, 43], [2, 32], [-1, 22], [-4, 12], [0, 2], [-3, -8], [1, -19], [12, -33]),
    eastBranch: path([0, 2], [10, 4], [22, 1], [36, -5]),
    cottageLane: path([-3, 12], [-13, 14], [-25, 9], [-34, 15]),
    stoneSection: path([2, 12], [-1, 2], [-3, -8]),
  }),
  buildings: Object.freeze({
    southCottage: point(-12, 0, 4),
    northCottage: point(-14, 0, -13),
    eastCottage: point(14, 0, 8),
    westCottage: point(-26, 0, 14),
    hillCottage: point(13, 0, -21),
    stable: point(-19, 0, 8),
    windmill: point(29, 0, -31),
  }),
  cottages: Object.freeze([
    cottage('south-cottage', -12, 4, 9, 4.4, 6.5, 0.16, 'front', 0, [
      { side: 'back', u: 0 }, { side: 'left', u: -0.6 }, { side: 'right', u: 0.8 },
    ]),
    cottage('north-cottage', -14, -13, 7.5, 4.1, 5.8, Math.PI * 0.5, 'left', 0, [
      { side: 'front', u: -1.1 }, { side: 'back', u: 0.8 }, { side: 'right', u: 0 },
    ], 'inn'),
    cottage('east-cottage', 14, 8, 8.4, 4.8, 7, -0.2, 'right', 0.4, [
      { side: 'front', u: -1.1 }, { side: 'back', u: 1.15 }, { side: 'left', u: -0.4 },
    ]),
    cottage('west-cottage', -26, 14, 6.8, 3.8, 5.4, -Math.PI * 0.35, 'front', -0.6, [
      { side: 'back', u: 0.5 }, { side: 'left', u: 0 }, { side: 'right', u: -0.2 },
    ]),
    cottage('hill-cottage', 13, -21, 9.5, 4.5, 6.2, Math.PI, 'back', 0, [
      { side: 'front', u: 0 }, { side: 'left', u: -0.7 }, { side: 'right', u: 0.9 },
    ]),
  ]),
  landmarks: Object.freeze({
    signpost: point(0, 0, 30),
    horse: interactionPoint('horse', -17, 0, 5, Math.PI / 2),
    scenicHill: point(24, 0, -27),
    pond: point(25, 0, 18),
    handcart: Object.freeze({ position: point(-2.4, 0, 17), yaw: -2.85 }),
  }),
  interactions: Object.freeze({
    horse: interactionPoint('horse', -17, 0, 5, Math.PI / 2),
    erisHorse: interactionPoint('eris-horse', -21.5, 0, 8.5, Math.PI / 2),
  }),
});
