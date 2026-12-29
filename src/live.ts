// Units are metres and seconds. A runner's progress is measured in basepaths
// (0 = batter's box, 1 = first, ... 4 = a run across the plate).
import { battedBall, thrownBall, throwDuration, type Contact, type Trajectory } from './trajectory';
import { current, type PlayOutcome, type ResultCode, type Season } from './engine';
export interface XZ {
  x: number;
  z: number;
}
export const bases: XZ[] = [
  { x: 0, z: 0 },
  { x: 19.4, z: -19.4 },
  { x: 0, z: -38.8 },
  { x: -19.4, z: -19.4 },
  { x: 0, z: 0 },
];
export const baseNames = ['打者', '一塁', '二塁', '三塁', '本塁'];
export const stations = [
  { x: 0, z: -18.44 },
  { x: 0, z: 1.2 },
  { x: 18, z: -24 },
  { x: 9, z: -32 },
  { x: -18, z: -24 },
  { x: -9, z: -32 },
  { x: -38, z: -60 },
  { x: 0, z: -74 },
  { x: 38, z: -60 },
];
export const positions = [
  '投手',
  '捕手',
  '一塁手',
  '二塁手',
  '三塁手',
  '遊撃手',
  '左翼手',
  '中堅手',
  '右翼手',
];
export function dist(a: XZ, b: XZ) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
export function between(a: XZ, b: XZ, f: number) {
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
}
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
export const fair = (code: ResultCode) => ['GO', 'DP', 'FO', 'SF', '1B', '2B', '3B'].includes(code);
export type RunCommand = 'go' | 'back' | 'hold';
export class Runner {
  progress: number;
  destination: number;
  reached: number;
  out = false;
  moving = false;
  facing = 0;
  constructor(
    public start: number,
    public jersey: number,
    public speed: number,
    public minimum: number,
  ) {
    this.progress = this.reached = start;
    this.destination = minimum;
  }
  get point() {
    const from = Math.min(3, Math.floor(this.progress));
    return between(bases[from], bases[from + 1], this.progress - from);
  }
  get active() {
    return !this.out && this.progress < 4;
  }
  step(dt: number, limit = this.destination) {
    const before = this.point;
    const diff = limit - this.progress;
    const travel = (dt * this.speed) / 27.43;
    this.progress = Math.abs(diff) <= travel ? limit : this.progress + Math.sign(diff) * travel;
    this.reached = Math.max(this.reached, Math.floor(this.progress));
    this.moving = Math.abs(diff) > 0.0001;
    if (this.moving) this.facing = Math.atan2(this.point.x - before.x, this.point.z - before.z);
  }
}

type Flight = { from: XZ; base: number; elapsed: number; duration: number };
export class LivePlay {
  batting: boolean;
  readonly autoField: boolean;
  runners: Runner[] = [];
  defense = stations.map((p) => ({ ...p, angle: 0, running: false }));
  selected = -1; // -1 commands all runners
  queued = 0;
  throwTo: Flight | null = null;
  elapsed = 0;
  stage: 'chase' | 'glove' | 'throw' | 'done' = 'chase';
  ball = { x: 0, y: 1, z: 0 };
  handler: number;
  readonly primary: number;
  readonly target: XZ;
  readonly flight: number;
  readonly trajectory: Trajectory;
  readonly fly: boolean;
  readonly ground: boolean;
  readonly initialOuts: number;
  gloveTime = 0;
  outs = 0;
  caught = false;
  throws = 0;
  note = '';
  noteTime = 0;
  private groundMiss = false;
  private pickupSpot: (XZ & { y: number }) | null = null;
  private held = 0;
  private forcedThird = false;
  private reaction = 0.35;
  private aim: XZ | null = null;
  private initialAim: XZ;
  private cover: number[];
  private lastTag = -1;
  private hitPenalty = false;
  constructor(
    s: Season,
    public code: ResultCode,
    direction: number,
    contact?: Contact,
    autoField = false,
  ) {
    const { batting, away, home, batter } = current(s);
    this.batting = batting;
    this.autoField = !batting && autoField;
    const team = s.game.top ? away : home;
    this.initialOuts = s.game.outs;
    this.fly = code === 'FO' || code === 'SF';
    this.ground = code === 'GO' || code === 'DP';
    const deep = code === '2B' || code === '3B';
    const angle = clamp(direction, -1, 1) * 0.715;
    const depth = this.ground
      ? 29
      : code === 'SF'
        ? 94
        : this.fly
          ? 67
          : deep
            ? code === '3B'
              ? 100
              : 93
            : 53;
    const offset =
      (this.ground ? 0 : this.fly ? 0 : deep ? 0.31 : 0.21) * Math.sign(direction || 1);
    const a = clamp(angle + offset, -0.73, 0.73);
    this.target = { x: Math.sin(a) * depth, z: -Math.cos(a) * depth };
    const choices = this.ground ? [2, 3, 4, 5] : [6, 7, 8];
    this.handler = this.primary = choices.reduce((i, j) =>
      dist(stations[i], this.target) < dist(stations[j], this.target) ? i : j,
    );
    // Keep fly balls and easy grounders within reach of their designated fielder.
    const reach = dist(this.target, stations[this.primary]);
    if (this.ground || this.fly) {
      const max = this.ground ? 8 : code === 'SF' ? 30 : 16;
      const home = stations[this.primary];
      if (reach > max) this.target = between(home, this.target, max / reach);
      else if (reach < 4) this.target.x += (home.x > 0 ? -1 : 1) * 5;
    }
    this.initialAim = { ...this.target };
    this.trajectory = battedBall(code, this.initialAim, contact);
    this.flight = this.trajectory.duration;
    this.ball = this.trajectory.at(0);
    this.cover = [
      0,
      this.primary === 2 ? 0 : 2,
      this.primary === 3 ? 5 : 3,
      this.primary === 4 ? 5 : 4,
      1,
    ];
    let force = true;
    for (let i = 0; i < 4; i++) {
      const jersey = i === 0 ? batter.number : s.game.bases[i - 1];
      if (!jersey) {
        force = false;
        continue;
      }
      const player = team.batters.find((p) => p.number === jersey)!;
      const min = i + (force ? 1 : 0);
      const r = new Runner(i, jersey, 5.3 + player.speed * 0.019, min);
      if (this.fly && i > 0 && s.game.outs < 2) r.destination = i;
      else if (!this.ground || !batting)
        r.destination = Math.min(4, i + (deep && !batting ? 2 : 1));
      // CPU takes the extra base on deep gap shots.
      if (!batting && code === '3B') r.destination = Math.min(4, i + 3);
      this.runners.push(r);
    }
    this.runners.reverse();
  }
  get done() {
    return this.stage === 'done';
  }
  get field() {
    return this.defense[this.handler];
  }
  get batter() {
    return this.runners.at(-1)!;
  }
  get pending() {
    return this.runners.filter((r) => r.active && r.progress !== r.destination);
  }
  get waitFly() {
    return (
      this.stage === 'chase' && this.fly && this.initialOuts < 2 && this.elapsed <= this.flight
    );
  }
  get tagBase() {
    return this.throwTo?.base ?? this.queued;
  }
  private tell(text: string) {
    this.note = text;
    this.noteTime = 1.0;
  }
  moveTo(p: XZ) {
    if (this.autoField) return;
    this.aim = p;
  }
  queue(base: number) {
    if (
      this.done ||
      this.batting ||
      this.autoField ||
      !Number.isInteger(base) ||
      base < 1 ||
      base > 4 ||
      this.elapsed >= 22
    )
      return;
    this.queued = base;
  }
  command(command: RunCommand) {
    if (!this.batting || this.done || this.elapsed >= 22) return;
    if (this.waitFly && command === 'go') this.tell('捕球後にスタート');
    for (const r of this.runners) {
      if (!r.active || (this.selected >= 0 && r.start !== this.selected)) continue;
      const minimum = this.waitFly && r.start > 0 ? r.start : Math.max(r.minimum, r.reached);
      r.destination =
        command === 'go'
          ? Math.min(4, Math.max(r.destination + 1, Math.floor(r.progress) + 1))
          : command === 'back'
            ? minimum
            : Math.max(minimum, Math.ceil(r.progress));
    }
    this.separate();
  }
  // A runner cannot retreat onto a base a teammate already earned. Reserve
  // those bases first, then cap each pursuer at the open base behind the lead.
  private separate() {
    let floor = 0;
    for (let i = this.runners.length - 1; i >= 0; i--) {
      const r = this.runners[i];
      if (!r.active || (this.waitFly && r.start === 0)) continue;
      floor = Math.max(floor, r.reached, this.waitFly ? r.start : r.minimum);
      r.destination = Math.max(floor, r.destination);
      floor = Math.min(4, floor + 1);
    }
    let ceiling = 4;
    for (const r of this.runners) {
      if (!r.active || (this.waitFly && r.start === 0)) continue;
      r.destination = Math.min(ceiling, r.destination);
      if (r.destination < 4) ceiling = r.destination - 1;
    }
  }
  // Step retreats from behind and advances from the front so a faster runner
  // never overlaps or passes another runner, even on a last-second reversal.
  private moveRunners(dt: number) {
    const gap = 0.065;
    let floor = 0;
    for (let i = this.runners.length - 1; i >= 0; i--) {
      const r = this.runners[i];
      if (!r.active) continue;
      r.moving = false;
      if (r.destination < r.progress && !this.waitFly) r.step(dt, Math.max(floor, r.destination));
      floor = r.progress + gap;
    }
    let ceiling = 4;
    for (const r of this.runners) {
      if (!r.active) continue;
      if (r.destination > r.progress && !(this.waitFly && r.start > 0))
        r.step(dt, Math.min(ceiling, r.destination));
      if (r.active) ceiling = r.progress - gap;
    }
  }
  private pursue(index: number, target: XZ, speed: number, dt: number) {
    const p = this.defense[index],
      d = dist(p, target);
    p.running = d > 0.15;
    if (!p.running) return;
    p.angle = Math.atan2(target.x - p.x, target.z - p.z);
    Object.assign(p, between(p, target, Math.min(1, (speed * dt) / d)));
  }
  private pickup() {
    this.stage = 'glove';
    this.gloveTime = 0;
    this.field.running = false;
    this.pickupSpot = { ...this.ball };
    this.caught = this.fly && this.elapsed <= this.flight + 0.09 && !this.groundMiss;
    if (this.caught) {
      this.batter.out = true;
      this.outs++;
      this.tell('キャッチ！');
      for (const r of this.runners) {
        if (!r.active) continue;
        r.minimum = r.start;
        // Held runners can tag up, a runner with two outs cannot score on a catch.
        // An opponent watching a shallow catch holds at third. In manual
        // fielding the runner tests the player's choice of throw.
        const tagUp = r.start === 3 && (!this.autoField || this.code === 'SF');
        if (!this.batting) r.destination = tagUp ? 4 : r.start;
      }
    } else {
      this.tell('捕球！');
      if (!this.batting) {
        // The CPU checks the fielder before committing to an extra base.
        for (const r of this.runners) {
          if (!r.active || r.destination <= r.start + 1) continue;
          const n = r.destination;
          const arrival = ((n - r.progress) * 27.43) / r.speed;
          if (arrival > throwDuration(dist(this.field, bases[n])) + 1.62)
            r.destination = Math.max(r.reached, n - 1);
        }
      }
    }
    this.separate();
    if (this.initialOuts + this.outs === 3) {
      this.forcedThird = true;
      this.stage = 'done';
    }
  }
  private cpuThrow() {
    const choices = this.pending;
    // Stay on the bag for a non-force tag rather than immediately
    // throwing the ball away as the runner approaches.
    if (this.autoField && this.held && choices.some((r) => r.destination === this.held)) return 0;
    let best = -1e3,
      base = 0;
    for (const r of choices) {
      const n = r.progress < r.destination ? Math.floor(r.progress) + 1 : Math.ceil(r.progress) - 1;
      const arrival = (Math.abs(n - r.progress) * 27.43) / r.speed;
      if (n === this.held) {
        if (arrival < 0.75) return 0;
        continue;
      }
      const margin = arrival - throwDuration(dist(this.field, bases[n])) - 0.22;
      // Take a certain third out first. With a runner forced from first,
      // favor second so the middle infielder can turn two.
      const force = this.autoField && this.forced(r, n);
      const priority = force ? (this.initialOuts + this.outs === 2 ? 4 : 1.5) : 0;
      const score = (margin > 0 ? 10 : 0) + n * 0.65 + priority + Math.min(0, margin);
      if (score > best) {
        base = n;
        best = score;
      }
    }
    return base;
  }
  private send(n: number) {
    const from = { x: this.field.x, z: this.field.z };
    this.throwTo = { from, base: n, elapsed: 0, duration: throwDuration(dist(from, bases[n])) };
    this.field.angle = Math.atan2(bases[n].x - from.x, bases[n].z - from.z);
    this.queued = 0;
    this.held = 0;
    this.throws++;
    this.stage = 'throw';
  }
  private receive(n: number) {
    const receiver = this.cover[n];
    this.handler = receiver;
    this.field.running = false;
    this.held = n;
    this.stage = 'glove';
    this.gloveTime = 0;
    this.throwTo = null;
    this.tell(baseNames[n] + 'に送球');
    this.checkTag();
  }
  private forced(r: Runner, n: number) {
    return r.minimum === n && n > r.start && r.reached < n;
  }
  // Touching the bag immediately retires a forced runner. Otherwise the
  // receiver must wait for a tag, giving the runner a chance to turn back.
  private checkTag() {
    const n = this.held;
    if (!n) return;
    const runner = this.pending.find(
      (r) =>
        this.forced(r, n) ||
        (Math.abs(r.progress - n) < 0.035 &&
          ((r.progress < n && r.destination >= n) || (r.progress > n && r.destination <= n))),
    );
    if (runner) this.tag(runner, n);
  }
  private tag(r: Runner, n: number) {
    const force = this.forced(r, n);
    r.out = true;
    this.outs++;
    this.lastTag = n;
    if ((force || (this.autoField && this.ground)) && r.start > 0) this.hitPenalty = true;
    if (this.initialOuts + this.outs === 3) {
      this.forcedThird = force;
      this.stage = 'done';
    }
    // Retiring a trailing runner removes the force on the runners ahead.
    for (const lead of this.runners) if (lead.start > r.start) lead.minimum = lead.start;
    this.tell(baseNames[n] + 'アウト！');
  }
  update(dt: number, dx = 0, dz = 0) {
    // Small steps avoid skipping a tag or a catch at low frame rates.
    while (dt > 0 && !this.done) {
      const step = Math.min(dt, 1 / 60);
      this.tick(step, dx, dz);
      dt -= step;
    }
  }
  private tick(dt: number, dx: number, dz: number) {
    this.elapsed += dt;
    this.noteTime -= dt;
    if (this.elapsed < this.reaction) {
      this.ball = this.trajectory.at(this.elapsed);
      return;
    }
    for (let n = 1; n <= 4; n++) {
      const i = this.cover[n];
      if (i !== this.handler && i !== this.primary) this.pursue(i, bases[n], 8.6, dt);
    }
    this.moveRunners(dt);
    if (this.stage === 'chase') {
      const past = Math.max(0, this.elapsed - this.flight);
      const deep = this.code === '2B' || this.code === '3B';
      this.ball = this.trajectory.at(this.elapsed);
      if (past > 0 && (!this.fly || this.groundMiss)) {
        this.target.x = this.ball.x;
        this.target.z = this.ball.z;
      }
      const manual = !this.batting && !this.autoField && past < 2.9;
      this.field.running = false;
      if (manual && (dx || dz)) {
        this.aim = null;
        this.pursue(this.handler, { x: this.field.x + dx, z: this.field.z + dz }, 8.3, dt);
      } else if (!manual || this.aim) {
        // A CPU outfielder cuts across a gap shot, then chases the bounce.
        const cutoff = between(bases[0], this.initialAim, this.code === '2B' ? 0.875 : 0.79);
        const to =
          manual && this.aim
            ? this.aim
            : (this.batting || this.autoField) && deep && past === 0
              ? cutoff
              : this.target;
        this.pursue(this.handler, to, manual ? 8.3 : this.code === '1B' ? 5.7 : 7.6, dt);
      }
      this.field.z = Math.min(this.field.z, 1);
      const ratio = Math.hypot(this.field.x / 83.65, (this.field.z + 43) / 72.65);
      if (ratio > 1) {
        this.field.x /= ratio;
        this.field.z = -43 + (this.field.z + 43) / ratio;
      }
      if (this.elapsed >= this.flight) {
        if (dist(this.field, this.target) < 2.45) this.pickup();
        else if (!this.groundMiss) {
          this.groundMiss = true;
          if (this.fly)
            for (const r of this.runners)
              if (r.active) r.destination = Math.max(r.destination, Math.min(4, r.start + 1));
          if (manual) this.tell(this.fly ? '落球　追いかけよう' : '打球を追おう');
        }
      }
    } else if (this.stage === 'throw' && this.throwTo) {
      const tr = this.throwTo;
      tr.elapsed += dt;
      this.ball = thrownBall(tr.from, bases[tr.base], tr.elapsed, tr.duration);
      if (tr.elapsed >= tr.duration) this.receive(tr.base);
    } else {
      this.gloveTime += dt;
      const source = this.held ? bases[this.held] : (this.pickupSpot ?? this.field);
      const transferProgress = Math.min(1, this.gloveTime / 0.18);
      const caughtAt = this.held ? 1.28 : (this.pickupSpot?.y ?? 1.2);
      this.ball = {
        ...between(source, this.field, transferProgress),
        y: caughtAt + (1.2 - caughtAt) * transferProgress,
      };
      this.checkTag();
      if (this.done) return;
      if (this.queued === this.held) this.queued = 0;
      const n =
        this.queued ||
        (this.batting || this.autoField || this.gloveTime > 1.45 ? this.cpuThrow() : 0);
      // Set the feet after charging a single or turning on a deep fly.
      // A relay from the bag needs only a quick glove-to-hand transfer.
      const transfer =
        this.throws > 0
          ? 0.22
          : this.caught && this.code === 'SF'
            ? 1.04
            : this.code === '1B'
              ? 0.87
              : 0.22;
      if (this.gloveTime > transfer && n && this.pending.length) {
        // A throw must not magically pull the covering fielder to the bag.
        const duration = throwDuration(dist(this.field, bases[n]));
        if (dist(this.defense[this.cover[n]], bases[n]) < duration * 8.6) this.send(n);
      } else if (
        !this.pending.length &&
        this.gloveTime > (this.caught && this.throws === 0 ? 1.6 : 0.66)
      )
        this.stage = 'done';
    }
  }
  result(): PlayOutcome {
    const runs = this.forcedThird
      ? 0
      : this.runners.filter((r) => r.progress >= 4 && !r.out).length;
    const occupied = [1, 2, 3].map(
      (n) => this.runners.find((r) => r.active && r.progress === n)?.jersey ?? null,
    );
    const hitBases = (this.caught || this.hitPenalty ? 0 : Math.min(3, this.batter.reached)) as
      0 | 1 | 2 | 3;
    const label =
      this.outs === 2
        ? 'ダブルプレー'
        : this.caught
          ? runs
            ? '犠牲フライ'
            : 'フライアウト'
          : this.batter.out && !hitBases
            ? 'ゴロアウト'
            : this.hitPenalty
              ? 'フィルダースチョイス'
              : ['アウト', 'ヒット', 'ツーベース', 'スリーベース'][hitBases];
    const info =
      this.lastTag > 0 && this.outs === 1 && hitBases
        ? '・' + baseNames[this.lastTag] + 'アウト'
        : '';
    return {
      runs,
      bases: occupied,
      outs: this.outs,
      caught: this.caught,
      hitBases,
      label: label + info,
    };
  }
}
