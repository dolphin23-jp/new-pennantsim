// Replay contains positions, not copies of the simulation. Its clock is in
// baseball seconds relative to contact. Seeking never replays a scoring event.
import { createSeason, type PitchKind, type Season } from './engine';
import { bases, dist, LivePlay, type XZ } from './live';
import { longBall, type Trajectory, throwRelease } from './trajectory';
import type { Frame, Point } from './field';

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const plateX = 0.36,
  plateY = 0.93,
  plateDY = 0.44;
export function contactPoint(p: Point) {
  return { x: p.x * plateX, y: plateY - p.y * plateDY };
}
export type Position = XZ & { y: number };
export const releaseTime = 0.7;
// Seconds relative to release. Gather during the pitcher's leg lift, then
// finish the stride as the pitch enters the hitting window.
export function battingLoad(release: number, flight: number) {
  return smooth((release + 0.4) / (0.4 + flight - 0.18));
}
// Relative spin deflection from the chord connecting the release and the
// catch. The ball loses speed and the splitter breaks late in its flight.
export function delivery(
  kind: PitchKind,
  progress: number,
  origin: Position,
  target: Point,
  speed: number,
): Position {
  const t = clamp01(progress),
    k = t + 0.053 * t * (1 - t);
  const arc = 4 * t * (1 - t),
    pitch = contactPoint(target);
  const [side, drop, late] = {
    ストレート: [0.065, 0.095, 0],
    フォーク: [0.035, 0.245, 0.24],
    スライダー: [-0.245, 0.17, 0.095],
    チェンジアップ: [0.16, 0.215, 0.105],
    カーブ: [-0.21, 0.375, 0.12],
  }[kind];
  const bend = arc * (150 / speed) ** 2;
  return {
    x: mix(origin.x, pitch.x, k) + bend * side * (0.6 + 0.8 * t),
    y: mix(origin.y, pitch.y, k) + bend * (drop + late * t * t),
    z: origin.z * (1 - k),
  };
}

type Motion = XZ & {
  angle: number;
  action: 'run' | 'slide' | 'idle' | 'throw' | 'catch';
  k: number;
  height?: number;
  jersey?: number;
  strideTime?: number;
  stoppedAt?: number;
};
export type Moment = {
  at: number;
  ball: Position;
  defense: Motion[];
  runners: Motion[];
  handler: number;
  stage: LivePlay['stage'];
  throwBase?: number;
  throwing?: number;
  duration?: number;
};
export function slideProgress(r: LivePlay['runners'][number]) {
  if (!r.moving || (r.destination === 1 && r.start === 0 && r.progress <= 1)) return 0;
  return clamp01(1 - (Math.abs(r.destination - r.progress) * 27.43) / 3.6);
}
export function snapshot(p: LivePlay): Moment {
  const tr = p.throwTo;
  const defense = p.defense.map((f, i): Motion => {
    const base = { x: f.x, z: f.z, angle: f.running ? f.angle : Math.atan2(-f.x, -f.z) };
    const own = p.handler === i;
    if (own && tr)
      return {
        ...base,
        angle: f.angle,
        action: 'throw',
        k: clamp01((tr.elapsed * 0.48) / throwRelease),
      };
    const collect = own && (p.stage === 'glove' || p.done);
    const aboutToCatch =
      own && p.stage === 'chase' && dist(f, p.target) < 3 && p.flight - p.elapsed < 0.24;
    const receive = tr && tr.duration - tr.elapsed < 0.23 && dist(f, bases[tr.base]) < 1.2;
    if (collect) {
      const sliding = p.runners.find((r) => dist(f, r.point) < 3.5 && slideProgress(r) > 0);
      if (sliding)
        return {
          ...base,
          angle: Math.atan2(sliding.point.x - f.x, sliding.point.z - f.z),
          action: 'catch',
          k: 0.6 * clamp01(1.8 * slideProgress(sliding)),
          height: 0.22,
        };
    }
    if (collect || aboutToCatch || receive) {
      const before = receive
        ? tr!.duration - tr!.elapsed
        : aboutToCatch
          ? Math.max(0, p.flight - p.elapsed)
          : -p.gloveTime;
      const height =
        receive || p.throws
          ? 1.28
          : p.fly && !p.ground && p.elapsed - p.gloveTime <= p.flight + 0.1
            ? 1.96
            : 0.13;
      const facing = receive
        ? Math.atan2(tr!.from.x - f.x, tr!.from.z - f.z)
        : Math.atan2(-f.x, -f.z);
      return { ...base, angle: facing, action: 'catch', k: clamp01(0.6 - before * 2.4), height };
    }
    return { ...base, action: f.running ? 'run' : 'idle', k: 0 };
  });
  const runners = p.runners
    .filter((r) => r.active)
    .map((r): Motion => {
      const k = slideProgress(r);
      return {
        ...r.point,
        jersey: r.jersey,
        angle: r.facing,
        k,
        action: k > 0 ? 'slide' : r.moving ? 'run' : 'idle',
      };
    });
  return {
    at: p.elapsed,
    ball: { ...p.ball },
    defense,
    runners,
    handler: p.handler,
    stage: p.stage,
    throwBase: tr?.base,
    throwing: tr?.elapsed,
    duration: tr?.duration,
  };
}
// Advance each stride by distance so slower athletes take fewer steps and
// the playback speed has no effect on the footfall positions.
function movePose(pose: Motion, prev: Motion, dt: number, releaseIn?: number) {
  if (pose.action === 'run' || pose.action === 'slide')
    pose.strideTime = (prev.strideTime ?? 0) + dist(prev, pose) / 7;
  const turn = pose.angle - prev.angle;
  const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
  // A throw must face its destination by the frame the ball leaves the hand.
  const weight =
    releaseIn === undefined
      ? clamp01((15 * dt) / Math.max(0.001, Math.abs(delta)))
      : releaseIn <= 0
        ? 1
        : clamp01(dt / (dt + releaseIn));
  pose.angle = prev.angle + weight * delta;
}
function blendPose(a: Motion, b: Motion, k: number): Motion {
  const turn = b.angle - a.angle;
  return {
    ...a,
    x: mix(a.x, b.x, k),
    z: mix(a.z, b.z, k),
    angle: a.angle + k * Math.atan2(Math.sin(turn), Math.cos(turn)),
    strideTime:
      a.strideTime === undefined ? undefined : mix(a.strideTime, b.strideTime ?? a.strideTime, k),
    k: a.action === b.action ? mix(a.k, b.k, k) : a.k,
  };
}
export type Angle = '放送席' | '打者側' | '上空';
export type Shot = { clip: Clip; t: number; angle: Angle; pose?: Moment; result?: boolean };
export class Clip {
  frames: Moment[] = [];
  catchAt = Infinity;
  lastAction = 0;
  lastBase = 0;
  private activeCount = 0;

  label = '';
  constructor(
    readonly season: Season,
    readonly flight: Trajectory,
    readonly kind: PitchKind,
    readonly speed: number,
    readonly target: Point,
    readonly homer = false,
    readonly practice = false,
  ) {}
  get end() {
    return this.frames.at(-1)?.at ?? this.flight.duration;
  }
  get start() {
    return this.practice ? 0 : -1.42;
  }
  get pitchTravel() {
    return (16.7 / (this.speed / 3.6)) * 1.055;
  }
  record(p: LivePlay) {
    const prev = this.frames.at(-1),
      frame = snapshot(p);
    if (prev && prev.stage !== frame.stage) {
      if (prev.stage === 'chase') {
        this.catchAt = this.lastAction = frame.at;
      }
      if (prev.throwBase) {
        this.lastBase = prev.throwBase;
        this.lastAction = frame.at;
      }
    }
    if (frame.runners.length < this.activeCount) this.lastAction = frame.at;
    this.activeCount = frame.runners.length;
    if (prev) {
      const dt = frame.at - prev.at;
      frame.defense.forEach((defender, i) => {
        const old = prev.defense[i];
        // A receiver stays turned towards the throw while securing it.
        if (
          p.throws &&
          i === frame.handler &&
          defender.action === 'catch' &&
          defender.height === 1.28
        )
          defender.angle = old.angle;
        movePose(
          defender,
          old,
          dt,
          defender.action === 'throw' ? throwRelease - frame.throwing! : undefined,
        );
      });
      for (const old of prev.runners) {
        let runner = frame.runners.find((r) => r.jersey === old.jersey);
        // Preserve contact through the tag, including the frame on which
        // the simulation retires the runner. Clear home for the next runner
        // on a multi-run play, or let a safe runner get back to their feet.
        if (old.action === 'slide' && (!runner || runner.action === 'idle')) {
          const stoppedAt = old.stoppedAt ?? frame.at;
          const held = frame.at - stoppedAt;
          if (!runner && held < 0.52) {
            const resolved = p.runners.find((r) => r.jersey === old.jersey)!;
            runner = {
              ...old,
              ...resolved.point,
              stoppedAt,
              k: Math.max(old.k, slideProgress(resolved)),
            };
            frame.runners.push(runner);
          } else if (runner && held < 0.71) {
            runner.action = 'slide';
            runner.stoppedAt = stoppedAt;
            runner.k = 1 + clamp01((held - 0.25) / 0.46);
          }
        }
        if (!runner) continue;
        movePose(runner, old, dt);
      }
    }
    this.frames.push(frame);
    return frame;
  }
  private interval(t: number) {
    let l = 0,
      r = this.frames.length - 1;
    if (t >= this.frames[r].at) l = r;
    while (l + 1 < r) {
      const m = (l + r) >> 1;
      if (this.frames[m].at <= t) l = m;
      else r = m;
    }
    const a = this.frames[l],
      b = this.frames[r],
      k = clamp01((t - a.at) / (b.at - a.at || 1));
    return {
      a,
      b,
      k,
      ball: {
        x: mix(a.ball.x, b.ball.x, k),
        y: mix(a.ball.y, b.ball.y, k),
        z: mix(a.ball.z, b.ball.z, k),
      },
    };
  }
  ballAt(t: number) {
    return this.frames.length ? this.interval(t).ball : this.flight.at(t);
  }
  sample(t: number): Moment | undefined {
    if (!this.frames.length || t < 0) return undefined;
    const { a, b, k, ball } = this.interval(t);
    return {
      ...a,
      at: t,
      ball,
      defense: a.defense.map((p, i) => blendPose(p, b.defense[i], k)),
      runners: a.runners.map((p) =>
        blendPose(p, b.runners.find((q) => q.jersey === p.jersey) ?? p, k),
      ),
    };
  }
  shot(t: number, angle: Angle = '放送席', result = false): Shot {
    return {
      clip: this,
      t,
      angle,
      result,
      pose: !this.practice && t < (angle === '打者側' ? 0.42 : 0.145) ? undefined : this.sample(t),
    };
  }
}
// Motion before contact is reconstructed from the original pitch parameters.
// The actual field play, including a late throw or return, is sampled verbatim.
export function reelFrame({ t, clip }: Shot): Frame {
  const travel = clip.pitchTravel;
  const flight = t < -travel ? -1 : clamp01(1 + t / travel);
  const wind =
    t < -travel
      ? clamp01(1 + (t + travel) / 0.92) * releaseTime
      : releaseTime + 0.3 * clamp01((t + travel) / 0.49);
  return {
    aim: clip.target,
    target: clip.target,
    kind: clip.kind,
    wind,
    flight,
    speed: clip.speed,
    ready: battingLoad(t + travel, travel),
    power: false,
    swing: t < 0 ? 0.5 * clamp01(1 + t / 0.16) : 0.5 + 0.5 * clamp01(t / 0.315),
    hit: t < 0 ? -1 : t / clip.flight.duration,
    departure: t < 0 ? undefined : clip.flight.at(t),
    homer: clip.homer,
    grounder: false,
    direction: 0,
    showTarget: false,
  };
}
export function sampleClip(id: 'homer' | 'double' | 'tag') {
  const s = createSeason(9331);
  const target = { x: 0.22, y: -0.08 };
  if (id === 'homer') {
    const c = new Clip(
      s,
      longBall('HR', -0.46, 0.96, contactPoint(target)),
      'ストレート',
      154,
      target,
      true,
    );
    c.label = 'ホームラン';
    return c;
  }
  s.game.top = false;
  s.game.lines[1] = [0];
  s.game.bases = id === 'double' ? [6, null, null] : [null, null, 6];
  const p = new LivePlay(
    s,
    id === 'double' ? 'DP' : 'FO',
    id === 'double' ? 0.28 : 0.64,
    contactPoint(target),
  );
  const c = new Clip(s, p.trajectory, 'スライダー', 138, target);
  p.moveTo({ ...p.target });
  p.queue(id === 'double' ? 2 : 4);
  c.record(p);
  while (!p.done && p.elapsed < 24) {
    if (id === 'double' && p.throwTo?.base === 2) p.queue(1);
    p.update(1 / 60);
    c.record(p);
  }
  c.label = p.result().label;
  return c;
}
