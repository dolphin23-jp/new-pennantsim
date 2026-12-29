/** Field coordinates are metres. Home is the origin, centre field is -Z. */
import type { ResultCode } from './engine';
import type { XZ } from './live';

type Point = XZ & { y: number };
export type Contact = { x: number; y: number };
export interface Trajectory {
  /** Seconds until the fielding opportunity, or impact with the stands. */
  duration: number;
  exitSpeed: number; // km/h
  angle: number; // launch elevation in degrees
  distance: number; // m to the fielding point, or projected unobstructed carry on a home run
  at(t: number): Point;
}

const gravity = 9.81;
const radius = 0.037;
const drag = 0.0052; // effective quadratic drag coefficient per metre
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const centre = { x: 0, y: 1 };

function stats(horizontal: number, vertical: number) {
  return {
    exitSpeed: 3.6 * Math.hypot(horizontal, vertical),
    angle: (Math.atan2(vertical, horizontal) * 180) / Math.PI,
  };
}

/** Fit a flight to the chosen landing zone without running the engine RNG again.
 * Horizontal quadratic drag gives x = log(1 + k v0 t) / k. Vertically, use
 * linear damping with a reduced effective gravity for backspin lift. */
function flight(contact: Contact, target: XZ, duration: number, height: number, lift: number) {
  const dx = target.x - contact.x,
    dz = target.z;
  const d = Math.hypot(dx, dz);
  const v0 = Math.expm1(d * drag) / (duration * drag);
  const g = gravity - lift;
  const damping = 0.114;
  const decay = (t: number) => -Math.expm1(-damping * t) / damping;
  const vy = (height - contact.y + (g * duration) / damping) / decay(duration) - g / damping;
  // Sidespin tails the ball towards the near foul line, with zero offset
  // at the contact and landing points. The initial tangent points infield.
  const bend = 0.00016 * d * d * clamp(dx / 22, -1, 1);
  const speed = (t: number) => v0 / (1 + drag * v0 * t);
  return {
    ...stats(v0 * Math.hypot(1, (4 * bend) / d), vy),
    duration,
    distance: Math.hypot(target.x, target.z),
    landingSpeed: speed(duration),
    descent: g / damping - (vy + g / damping) * Math.exp(-damping * duration),
    at(t: number): Point {
      const u = Math.log1p(drag * v0 * t) / (drag * d);
      const offset = (4 * bend * u * (1 - u)) / d;
      return {
        x: contact.x + dx * u + dz * offset,
        z: dz * u - dx * offset,
        y: contact.y + (vy + g / damping) * decay(t) - (g * t) / damping,
      };
    },
  };
}

// Intersect a ray from home with the same ellipse used by stadium3d.ts.
function wallDistance(angle: number) {
  const a = (Math.sin(angle) / 84) ** 2 + (Math.cos(angle) / 73) ** 2;
  const b = (-2 * 43 * Math.cos(angle)) / 73 ** 2;
  const c = (43 / 73) ** 2 - 1;
  return (Math.sqrt(b * b - 4 * a * c) - b) / (2 * a);
}

function hitsStands(p: Point) {
  // The video board protrudes from the wall in straightaway centre.
  if (Math.abs(p.x) < 22 && p.z <= -112.2 && p.y <= 21.4) return true;
  const depth = (Math.hypot(p.x / 84, (p.z + 43) / 73) - 1) * 76;
  if (depth < 0) return false;
  return (
    p.y <=
    (depth < 8.2
      ? 4.12 + Math.max(0, depth - 1.4) * 0.626
      : 12.6 + Math.max(0, depth - 9.4) * 0.628)
  );
}

export function longBall(
  code: 'HR' | 'foul',
  direction: number,
  quality = 0.65,
  contact: Contact = centre,
): Trajectory {
  const hr = code === 'HR';
  const q = clamp(quality);
  const angle = hr
    ? clamp(direction, -1, 1) * 0.715
    : (Math.sign(direction) || 1) * (1.17 - 0.22 * q);
  const distance = hr ? wallDistance(angle) + 10 + 15 * q : 38 + 28 * q;
  const duration = hr ? 5.1 + 0.56 * q - 0.2 * clamp(Math.abs(direction)) : 2.1 + 0.88 * q;
  const path = flight(
    contact,
    { x: distance * Math.sin(angle), z: -distance * Math.cos(angle) },
    duration,
    radius,
    hr ? 1.3 : 0.7,
  );
  let end = duration;
  if (hr) {
    let lo = 0;
    for (let i = 0; i < 22; i++) {
      const t = (lo + end) / 2;
      if (hitsStands(path.at(t))) end = t;
      else lo = t;
    }
  }
  return {
    distance,
    duration: end,
    angle: path.angle,
    exitSpeed: path.exitSpeed,
    at(t) {
      return path.at(clamp(t, 0, end));
    },
  };
}

/** A train of ballistic hops. Normal and tangential velocity decay separately
 * at each impact. Tiny bounces give way to a roll with constant resistance. */
function skips(height: number, vy: number, restitution: number, grip: number) {
  let time = 0,
    distance = 0,
    speed = 1;
  const hops: { time: number; distance: number; speed: number; height: number; vy: number }[] = [];
  while (height > radius || Math.abs(vy) > 0.55) {
    const descent = Math.sqrt(vy * vy + 2 * gravity * (height - radius));
    const duration = (vy + descent) / gravity;
    hops.push({ time, distance, speed, height, vy });
    time += duration;
    distance += duration * speed;
    height = radius;
    vy = descent * restitution;
    speed *= grip;
  }
  return {
    end: time,
    distance,
    speed,
    at(t: number) {
      for (let i = hops.length - 1; i >= 0; i--) {
        const h = hops[i],
          u = t - h.time;
        if (u >= 0)
          return { y: h.height + h.vy * u - (gravity * u * u) / 2, d: h.distance + h.speed * u };
      }
      return { y: radius, d: 0 };
    },
  };
}
function roll(t: number, speed: number, resistance: number) {
  const u = Math.min(t, speed / resistance);
  return speed * u - (resistance * u * u) / 2;
}

function grounder(contact: Contact, target: XZ): Trajectory {
  const duration = 2.05;
  const vy = -5.7;
  const skipsOnDirt = skips(contact.y, vy, 0.49, 0.775);
  const dx = target.x - contact.x,
    dz = target.z;
  const d = Math.hypot(dx, dz);
  const { end, distance, speed } = skipsOnDirt;
  const remaining = duration - end;
  const resistance = 2.4;
  const v0 = (d + (resistance * remaining * remaining) / 2) / (distance + speed * remaining);
  return {
    ...stats(v0, vy),
    distance: Math.hypot(target.x, target.z),
    duration,
    at(t) {
      t = Math.max(0, t);
      const hop = t < end ? skipsOnDirt.at(t) : null;
      const travelled = hop ? hop.d * v0 : distance * v0 + roll(t - end, v0 * speed, resistance);
      const x = contact.x + (dx * travelled) / d,
        z = (dz * travelled) / d;
      const mound = 0.25 * clamp((2.78 - Math.hypot(x, z + 18.44)) / 1.9);
      return { x, y: (hop?.y ?? radius) + mound, z };
    },
  };
}

export function battedBall(code: ResultCode, target: XZ, contact: Contact = centre): Trajectory {
  if (code === 'GO' || code === 'DP') return grounder(contact, target);
  const fly = code === 'SF' || code === 'FO',
    deep = code === '2B' || code === '3B';
  const baseTime = code === 'SF' ? 4.8 : fly ? 3.65 : deep ? (code === '3B' ? 2.95 : 3.08) : 2.04;
  const duration = baseTime + clamp((contact.y - 1) * 0.22 - contact.x * 0.1, -0.2, 0.2);
  const fieldingHeight = fly ? 1.96 : radius;
  const path = flight(contact, target, duration, fieldingHeight, fly ? 1.12 : deep ? 0.74 : 0.32);
  const hops = skips(
    fieldingHeight,
    -path.descent,
    fly ? 0.32 : deep ? 0.41 : 0.36,
    deep ? 0.82 : 0.67,
  );
  const speed = path.landingSpeed;
  const angle = Math.atan2(target.x, -target.z);
  const wall = wallDistance(angle);
  const edge = Math.atan2((wall * Math.sin(angle)) / 84, (wall * Math.cos(angle) - 43) / 73);
  const afterImpact = (t: number) => {
    const hop = t < hops.end ? hops.at(t) : null;
    const extra = hop
      ? hop.d * speed
      : hops.distance * speed + roll(t - hops.end, speed * hops.speed, deep ? 1.85 : 3.35);
    const x = target.x * (1 + extra / path.distance),
      z = target.z * (1 + extra / path.distance);
    const y = hop?.y ?? radius;
    if (deep || fly) {
      const beyond = extra + path.distance - wall;
      if (beyond > 0) {
        // Off the padding a square hit kicks back towards the infield.
        // A drive into the corner can skim the wall into the next gap.
        const turn = edge - Math.sign(edge) * beyond * (code === '3B' ? 0.011 : 0.003);
        const recoil = code === '3B' ? Math.min(beyond * 0.12, 2.2) : beyond * 0.38;
        return {
          x: (84 - recoil) * Math.sin(turn),
          y,
          z: Math.max(-112.7, -43 - (73 - recoil) * Math.cos(turn)),
        };
      }
    }
    return { x, y, z: Math.max(-112.7, z) };
  };
  return {
    duration,
    distance: path.distance,
    exitSpeed: path.exitSpeed,
    angle: path.angle,
    at(t) {
      return t <= duration ? path.at(Math.max(0, t)) : afterImpact(t - duration);
    },
  };
}

export const throwRelease = 0.13;
export function throwDuration(distance: number) {
  // A short flip has a softer release than an outfielder's crow-hop throw.
  return (
    throwRelease + distance / (20 + 15 * clamp(distance / 32)) + distance * distance * 0.000035
  );
}
export function thrownBall(from: XZ, to: XZ, elapsed: number, duration: number): Point {
  const t =
    duration <= throwRelease ? 1 : clamp((elapsed - throwRelease) / (duration - throwRelease));
  const k = t + 0.12 * t * (1 - t);
  // At release the right hand on the fielder rig is 78 cm in front
  // and 32 cm to the side. Rotate that position into the throw direction.
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const extension = clamp(elapsed / throwRelease);
  const offset = (extension * (1 - k)) / Math.max(1, Math.hypot(dx, dz));
  const y = 1.2 + 0.36 * extension - 0.28 * t + 4.2 * (duration - throwRelease) ** 2 * t * (1 - t);
  return {
    x: from.x + dx * k + (0.78 * dx - 0.32 * dz) * offset,
    y,
    z: from.z + dz * k + (0.78 * dz + 0.32 * dx) * offset,
  };
}
