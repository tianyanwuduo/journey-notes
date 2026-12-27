// The approach follows the south-east radial avenue. Local +Z runs from the
// fountain through the gate to the royal box; +X is the long axis of the oval.
export const ARENA_ANGLE = 3 * Math.PI / 8;
export const ARENA_DISTANCE = 70;
export const SAND_X = 28;
export const SAND_Z = 18;
export const GATE_HALF_WIDTH = 5;
export const FLOOR_Y = 0.18;

const sin = Math.sin(ARENA_ANGLE);
const cos = Math.cos(ARENA_ANGLE);

export function avenueDistance(position) {
  return position.x * sin + position.z * cos;
}

// Project onto the union of the plaza, passage and arena. At each mouth of
// the passage, slide along whichever boundary is closer, leaving no sill.
export function constrainArsBoundary(position, velocity, plazaRadius, playerRadius) {
  const x = position.x * cos - position.z * sin;
  const depth = avenueDistance(position);
  const inArena = depth > (plazaRadius + ARENA_DISTANCE - SAND_Z) / 2;
  const origin = inArena ? ARENA_DISTANCE : 0;
  const z = depth - origin;
  const rx = inArena ? SAND_X - playerRadius : plazaRadius;
  const rz = inArena ? SAND_Z - playerRadius : plazaRadius;
  const radius = Math.hypot(x / rx, z / rz);
  const halfWidth = GATE_HALF_WIDTH - playerRadius;
  const byPassage = depth > plazaRadius - 1 && depth < ARENA_DISTANCE - SAND_Z + 2;
  // Rise gently onto the runner before reaching the gate, then stay level
  // with the sand all the way across the arena.
  const approach = Math.max(0, Math.min(1, (depth - 10) / 2, GATE_HALF_WIDTH + 2 - Math.abs(x)));
  position.y = FLOOR_Y * (inArena ? 1 : approach);
  if (radius <= 1 || (byPassage && Math.abs(x) <= halfWidth)) return;

  let px = x / radius;
  let pz = z / radius;
  let nx = px / (rx * rx);
  let nz = pz / (rz * rz);
  if (byPassage && Math.abs(x) - halfWidth < Math.hypot(x - px, z - pz)) {
    px = Math.sign(x) * halfWidth;
    pz = z;
    nx = Math.sign(x);
    nz = 0;
  }
  position.x = px * cos + (pz + origin) * sin;
  position.z = -px * sin + (pz + origin) * cos;
  const normalX = nx * cos + nz * sin;
  const normalZ = -nx * sin + nz * cos;
  const outward = (velocity.x * normalX + velocity.z * normalZ) / (nx * nx + nz * nz);
  if (outward > 0) {
    velocity.x -= normalX * outward;
    velocity.z -= normalZ * outward;
  }
}
