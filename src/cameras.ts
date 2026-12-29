import { PerspectiveCamera } from 'three';
import { bases, stations, type LivePlay, type XZ } from './live';
import { mix, smooth, type Shot } from './broadcast';

export type Framing = { focus: XZ; height: number };
// Include the landing, tailing or caroming ball and its shadow. Fit once,
// before any manual input, instead of moving the field under a held finger.
export function chaseCamera(play: LivePlay, aspect: number): Framing {
  const player = stations[play.primary];
  let far = Math.max(41, -player.z + 5, -play.target.z + 6);
  let left = Math.min(-24, player.x - 7, play.target.x - 7),
    right = Math.max(24, player.x + 7, play.target.x + 7);
  for (let t = 0; t < play.flight + 13; t += 0.1) {
    const p = play.trajectory.at(t);
    far = Math.max(far, -p.z + 0.75 * p.y + 1);
    left = Math.min(left, p.x - 4);
    right = Math.max(right, p.x + 4);
  }
  return {
    focus: { x: (left + right) / 2, z: -far * 0.52 },
    height: Math.max(50, far * 1.055, ((right - left) * 1.12) / aspect),
  };
}
// Keep the chase view absolutely still while a pointer can be steering.
// After a pickup, push in on the diamond while keeping every base in view.
export function fieldCamera(wide: Framing, play: LivePlay, aspect: number): Framing {
  const tr = play.throwTo;
  // A long throw needs the outfield in frame until the ball passes the cutoff.
  const weight =
    play.throws > 1 ? 1 : tr ? smooth((tr.elapsed / tr.duration - 0.1) / 0.9) : play.throws ? 1 : 0;
  const side = play.ball.x / 30;
  const room = Math.max(45, 56 / aspect);
  return {
    focus: { x: mix(wide.focus.x, side * 1.6, weight), z: mix(wide.focus.z, -20, weight) },
    height: mix(wide.height, room, weight),
  };
}
// Shots use field coordinates. Aim through the plate from behind the pitcher,
// switch to the open side of the batter, then pick up the ball in flight.
export function broadcastCamera(cam: PerspectiveCamera, shot: Shot, aspect: number) {
  const { t, clip, angle, pose } = shot;
  const ball = pose?.ball ?? clip.flight.at(Math.max(0, t));
  const sign = clip.flight.at(clip.flight.duration).x > 0 ? -1 : 1;
  const portrait = Math.max(1, 0.95 / aspect);
  function frame(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number) {
    cam.aspect = aspect;
    cam.fov = fov;
    cam.position.set(tx + (x - tx) * portrait, ty + (y - ty) * portrait, tz + (z - tz) * portrait);
    cam.lookAt(tx, ty, tz);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  if (angle === '上空') {
    const focus = t < 0 ? { x: 0, y: 0, z: -9 } : ball;
    const k = smooth(t / 1.25);
    return frame(
      focus.x + 8,
      29 + focus.y * 0.58,
      focus.z + 20 + 12 * k,
      focus.x,
      focus.y * 0.62,
      focus.z,
      43,
    );
  }
  const side = angle === '打者側';
  if (t < -0.31 && !side) {
    return frame(2.8, 2.18, -25.4 - t * 0.72, 0.12, 1.34, -15, 31);
  }
  if (!clip.practice && t < (side ? 0.42 : 0.145)) {
    const drift = smooth((t + 0.45) / 0.9);
    return side
      ? frame(3.25, 1.28, -2.75 + drift, -0.62, 1.05, -0.36, 40)
      : frame(2.9 - drift * 0.72, 1.23, 2.15 + drift * 0.5, -0.58, 1.04, -0.42, 40);
  }
  const k = smooth(t / clip.flight.duration);
  if (clip.homer || !clip.frames.length) {
    // A moving three-quarter angle keeps a horizon and grandstand under the arc.
    if (side) return frame(-2.6, 2.45, 7, ball.x, ball.y * 0.9, ball.z, 44 - 32 * k);
    return frame(
      ball.x * 0.65 + sign * (32 - 13 * k),
      17 + 12 * k,
      ball.z * 0.69 + 10,
      ball.x,
      ball.y * 0.91,
      ball.z,
      46 - 18 * k,
    );
  }
  const p = pose!;
  if (t < clip.catchAt - 0.58 && !shot.result) {
    if (side) return frame(-12, 8, 15, ball.x, ball.y * 0.85, ball.z, 38 - 20 * k);
    const low = clip.flight.angle < 12;
    return frame(
      ball.x + sign * (low ? 11 : 22),
      low ? 5.6 : 13 + ball.y * 0.5,
      ball.z + (low ? 10 : 22),
      ball.x,
      Math.max(0.55, ball.y * 0.82),
      ball.z - 1.8,
      44,
    );
  }
  // Keep a long relay in view from the outfield before cutting to the bag.
  if (
    !shot.result &&
    p.duration &&
    p.duration > 1.46 &&
    p.throwing! > 0.18 &&
    p.throwing! < p.duration - 0.46
  ) {
    return frame(ball.x + sign * 14, ball.y + 7, ball.z + 19, ball.x, ball.y * 0.85, ball.z, 44);
  }
  const receive = p.throwBase && p.throwing !== undefined && p.throwing > 0.2;
  const receiver = receive ? bases[p.throwBase!] : p.defense[p.handler];
  const end = shot.result && clip.lastBase ? bases[clip.lastBase] : receiver;
  const goingHome = end.z > -5;
  const lens = side ? -1 : 1;
  const flank = (goingHome ? -1 : end.x >= 0 ? 1 : -1) * lens;
  const push = smooth((t - clip.lastAction + 0.75) / 1.1);
  const gap = goingHome ? 6.7 : 7.4;
  return frame(
    end.x + flank * (gap - push),
    2.05 + 1.2 * (1 - push),
    end.z + (side ? -4 : goingHome ? 7 : 4.8),
    end.x,
    0.89,
    end.z - 0.48,
    37,
  );
}

// A centre-field lens puts the whole delivery on the left and the plate
// to the right. Aim stays stationary from the first input through contact.
export function pitchingCamera(cam: PerspectiveCamera, aspect: number) {
  const narrow = Math.min(1, Math.max(0, (1.35 - aspect) / 0.68));
  const distance = 42;
  const height = (3.96 + 0.48 * narrow) * Math.max(1, 0.605 / aspect);
  cam.position.set(-3.55 + 0.99 * narrow, 2.94, -distance);
  cam.aspect = aspect;
  cam.fov = (2 * Math.atan(height / (2 * (distance - 18.44))) * 180) / Math.PI;
  cam.lookAt(0, 1.19, 0);
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[8] = -(0.109 + 0.216 * narrow);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld();
}
