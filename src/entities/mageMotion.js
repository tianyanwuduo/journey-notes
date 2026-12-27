export const LEG_SEGMENT = 0.31;
export const ANKLE_HEIGHT = 0.1;

const legLength = LEG_SEGMENT * 2;
const tau = Math.PI * 2;

// Solve the two equal-length links in the local YZ plane. The planted sole
// stays level at y=0 even while the pelvis bobs and the knee bends.
function placeFoot({ thigh, shin, boot }, down, forward, toePitch) {
  const halfBend = Math.acos(Math.min(1, Math.hypot(down, forward) / legLength));
  thigh.rotation.x = -Math.atan2(forward, down) - halfBend;
  shin.rotation.x = 2 * halfBend;
  boot.rotation.x = toePitch - thigh.rotation.x - shin.rotation.x;
}

export function createMageMotion({ hips, torso, head, cloak, limbs }) {
  let time = 0;
  let phase = 0;
  let walkDrive = 0;
  let runDrive = 0;
  let walk = 0;
  let run = 0;
  let pose = null;

  function applyPetPose() {
    // A low kneel keeps the feet in the same world footprint while the torso
    // reaches toward the cat. The normal gait pose is still calculated first.
    hips.position.y = 0.565;
    torso.rotation.set(0.58, -0.08, -0.08);
    torso.scale.y = 1;
    head.rotation.set(-0.34, 0.1, 0.06);
    cloak.rotation.set(0.72, 0, -0.08);
    for (const limb of limbs) {
      const { side, arm, forearm, hand, thigh, shin, boot, hem } = limb;
      thigh.rotation.x = -1.14;
      shin.rotation.x = 1.83;
      boot.rotation.x = -0.1;
      hem.rotation.x = -0.38;
      arm.rotation.x = -1.06;
      arm.rotation.z = side * 0.12;
      forearm.rotation.x = -0.92;
      forearm.rotation.z = side * 0.08;
      hand.rotation.x = -0.25;
    }
  }

  function applyPushPose() {
    // Keep the legs on their regular walk cycle while both hands stay on the cart handles.
    torso.rotation.set(0.2, 0, -0.04);
    torso.scale.y = 1;
    head.rotation.set(-0.16, 0, 0.03);
    cloak.rotation.set(0.38, 0, -0.03);
    for (const limb of limbs) {
      const { side, arm, forearm, hand } = limb;
      arm.rotation.x = -0.72;
      arm.rotation.z = side * 0.16;
      forearm.rotation.x = -1.02;
      forearm.rotation.z = side * 0.06;
      hand.rotation.x = -0.3;
    }
  }

  function applyRidePose() {
    // The root is attached just below the saddle; bent knees keep the feet
    // beside the horse while the torso and hands stay aligned with the reins.
    hips.position.y = 0.58;
    torso.rotation.set(0.12, 0, -0.035);
    torso.scale.y = 1;
    head.rotation.set(-0.08, 0, 0.025);
    cloak.rotation.set(0.2, 0, -0.02);
    for (const limb of limbs) {
      const { side, arm, forearm, hand, thigh, shin, boot, hem } = limb;
      thigh.rotation.x = -0.72;
      shin.rotation.x = 1.48;
      boot.rotation.x = -0.18;
      hem.rotation.x = -0.1;
      arm.rotation.x = -0.6;
      arm.rotation.z = side * 0.14;
      forearm.rotation.x = -0.78;
      forearm.rotation.z = side * 0.08;
      hand.rotation.x = -0.22;
    }
  }

  function update(dt, state = 'idle') {
    // Seconds. Limit the first step after a background tab resumes.
    dt = Math.min(Math.max(dt, 0), 0.1);
    time += dt;
    // Smooth the drive as well as the pose so a stop mid-stride eases in.
    const blend = 1 - Math.exp(-15 * dt);
    walkDrive += ((state === 'walk' ? 1 : 0) - walkDrive) * blend;
    runDrive += ((state === 'run' ? 1 : 0) - runDrive) * blend;
    walk += (walkDrive - walk) * blend;
    run += (runDrive - run) * blend;

    // Both gaits share a clock: changing speed never resets the leading foot.
    phase = (phase + tau * dt * (1.05 * walk + 1.65 * run)) % tau;
    const stride = Math.sin(phase);
    const passing = Math.cos(phase);
    const idle = 1 - walk - run;
    const breath = Math.sin(time * 2.3) * idle;
    const sway = Math.sin(time * 1.38) * idle;
    const step = stride * (0.205 * walk + 0.335 * run);
    const flight = 0.047 * run * stride ** 6;
    const reach = Math.sqrt(legLength ** 2 - step ** 2);
    hips.position.y = ANKLE_HEIGHT + reach - 0.009 - run * 0.018 + flight + breath * 0.004;

    const lean = 0.075 * walk + 0.265 * run;
    const twist = stride * (0.105 * walk + 0.185 * run);
    torso.rotation.set(lean + breath * 0.012, twist + sway * 0.045,
      sway * 0.02 + passing * (0.034 * walk + 0.05 * run));
    torso.scale.y = 1 + breath * 0.012;
    head.rotation.set(-lean * 0.78 + breath * 0.025, -twist * 0.7 + sway * 0.06, -torso.rotation.z * 0.6);
    cloak.rotation.x = 0.24 + 0.17 * walk + 0.39 * run + breath * 0.03
      + Math.sin(2 * phase - 0.6) * (0.05 * walk + 0.105 * run);
    cloak.rotation.z = -twist * 0.45;

    for (const limb of limbs) {
      const { side, arm, forearm, hand, thigh, hem } = limb;
      const swing = stride * side;
      const recovery = Math.max(0, passing * side) ** 2;
      const lift = recovery * (0.09 * walk + 0.218 * run);
      const toePitch = recovery * (0.12 * walk + 0.54 * run) * (1 - 0.75 * swing);
      placeFoot(limb, hips.position.y - ANKLE_HEIGHT - lift - flight,
        side * step - lift * run * 0.36, toePitch);
      hem.rotation.x = thigh.rotation.x * 0.78 + 0.12 + 0.1 * run;

      // The arm on the advancing leg's side swings back.
      arm.rotation.x = 0.08 + 0.22 * run + swing * (0.46 * walk + 0.83 * run) + side * sway * 0.045;
      arm.rotation.z = side * (0.21 + breath * 0.023 + run * 0.035);
      forearm.rotation.x = -0.2 - 0.22 * walk - 0.95 * run + swing * (0.13 * walk + 0.2 * run);
      hand.rotation.x = -0.055 + swing * (0.07 * walk + 0.13 * run);
    }
    if (pose === 'pet-cat') applyPetPose();
    if (pose === 'push-handcart') applyPushPose();
    if (pose === 'ride-horse') applyRidePose();
  };

  update.setPose = (nextPose = null) => {
    pose = nextPose;
  };

  return update;
}
