import { RUINS_OBSERVATIONS } from './ruinsObservations.js';

const point = (x, y, z) => Object.freeze({ x, y, z });
const cameraPose = (position, target, duration = 1.6) => Object.freeze({
  position: point(...position),
  target: point(...target),
  duration,
});
const observation = (id, kind, position, radius, camera, captionKey) => Object.freeze({
  id,
  kind,
  position: point(...position),
  radius,
  camera,
  captionKey,
  discoveryId: `observation-${id}`,
});

// Observation coordinates follow the village convention: +X east, +Z south.
export const BUENA_OBSERVATIONS = Object.freeze([
  observation(
    'deer-pond',
    'deer',
    [24.6, 0, 22.9],
    3.2,
    cameraPose([29.5, 3.1, 26.4], [24.8, 1.1, 21.2], 2),
    'deerPond',
  ),
  observation(
    'sparrows-windmill',
    'sparrows',
    [25.5, 0, -27.8],
    3.8,
    cameraPose([20.4, 5.4, -22.4], [25.5, 3.9, -27.8], 2),
    'sparrowsWindmill',
  ),
  observation(
    'swallows-eaves',
    'swallows',
    [-14, 0, -9.5],
    3.2,
    cameraPose([-8.2, 3.3, -7.2], [-14, 2.8, -10.4], 2),
    'swallowsEaves',
  ),
  observation(
    'butterflies-fence',
    'butterflies',
    [-29, 0, 8],
    3.2,
    cameraPose([-24.3, 2.6, 10.8], [-29, 0.9, 8], 2),
    'butterfliesFence',
  ),
  observation(
    'hare-hillside',
    'hare',
    [19, 0, -23],
    3.5,
    cameraPose([24.2, 3.1, -18.3], [19, 0.75, -23], 2),
    'hareHillside',
  ),
]);

// Share the journal count across stations, keeping wildlife local to Buena.
export const OBSERVATION_IDS = Object.freeze([
  ...BUENA_OBSERVATIONS.map(({ discoveryId }) => discoveryId),
  ...RUINS_OBSERVATIONS.map(({ id }) => id),
]);
export const OBSERVATION_TOTAL = 79;
