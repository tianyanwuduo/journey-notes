const point = (x, y, z) => Object.freeze({ x, y, z });
const cameraPose = (position, target, duration = 1.6) => Object.freeze({
  position: point(...position),
  target: point(...target),
  duration,
});
const waypoint = (id, position, radius, promptKey, captionKey, camera) => Object.freeze({
  id,
  position: point(...position),
  radius,
  promptKey,
  captionKey,
  camera,
});

// Positions use the village convention: origin at the square, +X east, +Z south, +Y up.
export const BUENA_WAYPOINTS = Object.freeze([
  waypoint(
    'signpost',
    [0, 0, 30],
    2.2,
    'signpost',
    'signpost',
    cameraPose([3.4, 2.8, 25.5], [0, 1.3, 30]),
  ),
  waypoint(
    'cottage',
    [-11.46, 0, 7.35],
    2.2,
    'cottage',
    'cottage',
    cameraPose([-7.2, 2.55, 9.75], [-11.46, 1.35, 7.35]),
  ),
  waypoint(
    'horse',
    [-17, 0, 5],
    2.2,
    'mountHorse',
    'horse',
    cameraPose([-12.5, 2.65, 4.7], [-17, 1.45, 5]),
  ),
  waypoint(
    'eris',
    [-21.5, 0, 8.5],
    2.2,
    'rideTogether',
    'rideTogetherOn',
    cameraPose([-17.3, 3.1, 9.7], [-21.5, 2.1, 8.5]),
  ),
  waypoint(
    'hill',
    [24, 0, -27],
    2.2,
    'hill',
    'hill',
    cameraPose([26.5, 5.8, -18.5], [4, 2.2, -1]),
  ),
]);
