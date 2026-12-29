import type { Season } from './engine';
import { Field, type Frame, type Point } from './field';
import { World, type Tour } from './world';
import { bases, baseNames, type LivePlay, type XZ } from './live';
import {
  type Clip,
  type Position,
  type Shot,
  reelFrame,
  snapshot,
  slideProgress,
} from './broadcast';
import { chaseCamera, fieldCamera, type Framing } from './cameras';
type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const cyan = '#62f8ff',
  gold = '#ffdb32';
function circle(c: Pen, x: number, y: number, r: number, fill: string, line?: string, width = 2) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.stroke();
  }
}
function badge(c: Pen, x: number, y: number, text: string, color = gold) {
  c.font = 'bold 13px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(text).width + 18;
  const limit = c.canvas.clientWidth;
  x = Math.max(4 + w / 2, Math.min(limit - w / 2 - 4, x));
  c.beginPath();
  c.roundRect(x - w / 2, y - 12, w, 24, 6);
  c.fillStyle = '#051838ec';
  c.fill();
  c.fillStyle = color;
  c.fillText(text, x, y);
}
export class View {
  tour?: Tour;
  private entrance?: { start: number; batting: boolean };
  walkUp(batting: boolean) {
    if (this.moving && this.threeD) this.entrance = { start: performance.now(), batting };
  }
  endWalkUp() {
    this.entrance = undefined;
  }
  // A short live camera cut, interruptible before the first pitch.
  private entryCamera(): Tour | undefined {
    if (!this.entrance) return;
    const { start, batting } = this.entrance;
    const t = (performance.now() - start) / 1650;
    if (t >= 1 || !this.moving) {
      this.endWalkUp();
      return;
    }
    const angle = batting ? 2.63 - 0.28 * t : -0.55 + 0.21 * t;
    return { subject: batting ? 'batter' : 'pitcher', angle, zoom: 0.79 - 0.12 * t };
  }
  private world?: World;
  private fallback?: Field;
  private c: Pen;
  private width = 0;
  private height = 0;
  private focus = { x: 0, z: 0 };
  private lastWidth = 0;
  private lastHeight = 0;
  private viewport = 58;
  private tracked?: LivePlay;
  private wide?: Framing;
  get threeD() {
    return !!this.world;
  }
  moving = true;
  fromMound = false;
  // A positive screen movement goes towards negative field X when
  // looking in from centre field.
  get aimDirection() {
    return this.fromMound && this.world ? -1 : 1;
  }
  film(shot: Shot) {
    const w = this.width,
      h = this.height,
      c = this.c;
    if (!this.world || !w || !h) return;
    c.clearRect(0, 0, w, h);
    const { clip, t, pose } = shot;
    this.world.draw(
      clip.season,
      reelFrame(shot),
      t,
      w,
      h,
      pose,
      50,
      { x: 0, z: 0 },
      undefined,
      shot,
    );
    const project = (p: Position) => this.world!.project(p, w, h);
    if (
      t > 0 &&
      (!pose || pose.stage === 'chase' || (pose.stage === 'throw' && (pose.throwing ?? 0) > 0.13))
    ) {
      const flight = pose?.stage !== 'throw';
      const past = flight
        ? Math.min(t, clip.homer ? 0.65 : 0.19)
        : Math.min(0.14, pose!.throwing! - 0.13);
      const at = (ts: number) => (flight ? clip.flight.at(ts) : clip.ballAt(ts));
      const head = project(at(t));
      if (head.visible) {
        if ((t > 0.15 || clip.practice) && this.moving)
          this.trail((k) => project(at(t - past * k)), clip.homer ? 6 : 3);
        if (t > 0.17) circle(c, head.x, head.y, Math.max(3, h * 0.0065), '#fffefa', '#6c382699', 1);
      }
    }
    for (const r of pose?.runners ?? [])
      if (r.action === 'slide') {
        const a = project({ ...r, y: 0.07 });
        if (a.visible) this.dust(a.x, a.y, r.k, h * 0.085);
      }
  }
  private dust(x: number, y: number, k: number, radius: number) {
    if (!this.moving) return;
    const c = this.c;
    c.save();
    for (let i = 0; i < 19; i++) {
      const age = (k + i * 0.32) % 1;
      c.globalAlpha = Math.min(1, k * 5) * 0.46 * (1 - age);
      circle(
        c,
        x + radius * (1.4 * age * Math.sin(35 * i)),
        y - radius * (1.9 - age) * age * (0.42 + 0.34 * Math.cos(i)),
        radius * (0.05 + 0.17 * age),
        '#fac795',
      );
    }
    c.restore();
  }
  private trail(at: (k: number) => Point, r: number) {
    const c = this.c;
    c.save();
    const head = at(0),
      tail = at(1);
    const fade = c.createLinearGradient(head.x, head.y, tail.x, tail.y);
    fade.addColorStop(0, '#ffffefef');
    fade.addColorStop(0.45, '#ffe07799');
    fade.addColorStop(1, '#ffaa2200');
    const edges: Point[] = [];
    let prev = head;
    c.fillStyle = fade;
    c.beginPath();
    for (let i = 1; i <= 16; i++) {
      const p = at(i / 16);
      const length = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (length > this.width * 0.16) break;
      const scale = (r * (1 - (i - 1) / 16)) / Math.max(0.01, length);
      const dx = (prev.y - p.y) * scale,
        dy = (p.x - prev.x) * scale;
      c.lineTo(prev.x + dx, prev.y + dy);
      edges.push({ x: prev.x - dx, y: prev.y - dy });
      prev = p;
    }
    c.lineTo(prev.x, prev.y);
    for (const p of edges.reverse()) c.lineTo(p.x, p.y);
    c.fill();
    c.restore();
  }
  private zone = { x: 0, y: 0, w: 0, h: 0 };
  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
    const layer = document.createElement('canvas');
    layer.className = 'world';
    layer.setAttribute('aria-hidden', 'true');
    const gl = layer.getContext('webgl2', { antialias: true, alpha: false });
    if (gl) {
      this.world = new World(gl);
      canvas.after(layer);
    } else {
      // Same controls and scoring when the browser cannot create a 3D context.
      this.fallback = new Field(canvas);
      document.body.classList.add('legacy');
    }
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }
  private resize() {
    const w = (this.width = this.canvas.clientWidth),
      h = (this.height = this.canvas.clientHeight);
    if (this.fallback || !w || !h) return;
    const d = Math.min(2, devicePixelRatio);
    this.canvas.width = w * d;
    this.canvas.height = h * d;
    this.c.setTransform(d, 0, 0, d, 0, 0);
  }
  locate(x: number, y: number) {
    if (this.fallback) return this.fallback.locate(x, y);
    const rect = this.canvas.getBoundingClientRect(),
      z = this.zone;
    return {
      x: ((x - rect.left - z.x) * 2 * this.aimDirection) / z.w,
      y: ((y - rect.top - z.y) * 2) / z.h,
    };
  }
  private screen(p: XZ, alt = 0) {
    const scale = this.height / this.viewport;
    return {
      x: this.width / 2 + (p.x - this.focus.x) * scale,
      y: this.height / 2 + ((p.z - this.focus.z) * 0.8 - alt * 0.6) * scale,
    };
  }
  ground(x: number, y: number) {
    const rect = this.canvas.getBoundingClientRect(),
      scale = this.viewport / this.height;
    return {
      x: this.focus.x + (x - rect.left - this.width / 2) * scale,
      z: this.focus.z + ((y - rect.top - this.height / 2) * scale) / 0.8,
    };
  }
  draw(s: Season, f: Frame, time: number, play?: LivePlay, clip?: Clip) {
    const w = this.width,
      h = this.height,
      c = this.c;
    if (!w || !h) return;
    c.clearRect(0, 0, w, h);
    if (play && (this.tracked !== play || this.lastWidth !== w || this.lastHeight !== h)) {
      this.tracked = play;
      this.lastWidth = w;
      this.lastHeight = h;
      this.wide = chaseCamera(play, w / h);
    }
    if (play && this.wide) {
      const framing = this.moving ? fieldCamera(this.wide, play, w / h) : this.wide;
      this.focus = framing.focus;
      this.viewport = framing.height;
    }
    const camera = this.tour ?? this.entryCamera();
    this.world?.draw(
      s,
      f,
      time,
      w,
      h,
      play ? (clip?.frames.at(-1) ?? snapshot(play)) : undefined,
      this.viewport,
      this.focus,
      camera,
      undefined,
      this.fromMound,
    );
    if (this.tour) return;
    if (play) {
      this.track(play, time, clip);
    } else if (this.world) {
      const center = this.world.plate(0, 0, w, h),
        edge = this.world.plate(1, 1, w, h);
      this.zone = { ...center, w: Math.abs(edge.x - center.x) * 2, h: (edge.y - center.y) * 2 };
      if (!camera) this.reticle(f);
    } else this.fallback!.draw(s, f, time);
  }
  private reticle(f: Frame) {
    if (f.hit >= 0) return;
    const c = this.c,
      z = this.zone;
    const aim = this.world!.plate(f.aim.x, f.aim.y, this.width, this.height);
    c.save();
    c.translate(z.x - z.w / 2, z.y - z.h / 2);
    c.fillStyle = '#00284b29';
    c.fillRect(0, 0, z.w, z.h);
    c.lineWidth = 1.35;
    c.strokeStyle = '#ffffffc6';
    for (let i = 1; i < 3; i++) {
      c.beginPath();
      c.moveTo((z.w * i) / 3, 0);
      c.lineTo((z.w * i) / 3, z.h);
      c.moveTo(0, (z.h * i) / 3);
      c.lineTo(z.w, (z.h * i) / 3);
      c.stroke();
    }
    c.shadowColor = '#07162a99';
    c.shadowBlur = 4;
    c.strokeStyle = '#fff';
    c.lineWidth = 2.3;
    c.strokeRect(0, 0, z.w, z.h);
    c.restore();
    const radius = this.fromMound ? Math.max(z.w * 0.22, 12) : z.w * (f.power ? 0.135 : 0.217);
    c.save();
    c.translate(aim.x, aim.y);
    c.strokeStyle = f.power && !this.fromMound ? '#ff7c1a' : gold;
    c.lineWidth = 3;
    c.shadowColor = '#381c14';
    c.shadowBlur = 4;
    c.beginPath();
    c.ellipse(0, 0, radius, radius * 0.72, 0, 0, tau);
    c.stroke();
    c.fillStyle = c.strokeStyle;
    for (const d of [-1, 1]) {
      c.fillRect(radius * d - 6, -1.5, 12, 3);
      c.fillRect(-1.5, radius * d * 0.72 - 4, 3, 8);
    }
    circle(c, 0, 0, 3, c.strokeStyle);
    c.restore();
    if (f.flight >= 0) {
      const p = this.world!.projectedBall(this.width, this.height);
      const r =
        this.height *
        (this.fromMound ? 0.011 + 0.009 * (1 - f.flight) : 0.005 + 0.019 * Math.pow(f.flight, 3));
      circle(c, p.x, p.y, r, 'transparent', '#ffffffb5', 1.3);
      if (f.showTarget) {
        const target = this.world!.plate(f.target.x, f.target.y, this.width, this.height);
        circle(c, target.x, target.y, z.w * (0.11 + 0.41 * (1 - f.flight)), 'transparent', 'white');
        if (f.flight < 0.94) circle(c, target.x, target.y, 4, 'white');
      }
    }
  }
  private track(play: LivePlay, time: number, clip?: Clip) {
    const c = this.c,
      scale = this.height / this.viewport;
    const mark = (p: XZ, color: string, r: number) => {
      const { x, y } = this.screen(p);
      c.beginPath();
      c.ellipse(x, y, r, r * 0.8, 0, 0, tau);
      c.fillStyle = color + '36';
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = color;
      c.stroke();
    };
    if (this.fallback) {
      const w = this.width,
        h = this.height;
      c.fillStyle = '#24884a';
      c.fillRect(0, 0, w, h);
      c.beginPath();
      bases.forEach((b) => {
        const pt = this.screen(b);
        c.lineTo(pt.x, pt.y);
      });
      c.lineWidth = scale * 4;
      c.strokeStyle = '#d19459';
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = 'white';
      c.stroke();
      for (const p of play.defense) {
        const { x, y } = this.screen(p);
        circle(c, x, y, 8, play.batting ? '#de173d' : '#145ef8', 'white');
      }
    }
    for (let i = 1; i <= 4; i++) {
      const b = bases[i],
        p = this.screen(b);
      const hot = play.tagBase === i;
      if (hot) mark(b, gold, Math.max(14, scale * 1.8));
      if (i !== 2 || Math.abs(play.field.z - b.z) > 4 || Math.abs(play.field.x) > 5)
        badge(
          c,
          p.x + (i === 1 ? 19 : i === 3 ? -19 : 0),
          p.y + (i === 2 ? -25 : 18),
          baseNames[i],
          hot ? gold : 'white',
        );
    }
    if (play.stage === 'chase') {
      const target = this.screen(play.target),
        fielder = this.screen(play.field);
      mark(play.target, gold, Math.max(15, scale * 2.55 + Math.sin(time * 6)));
      if (!play.batting && !play.autoField) {
        c.save();
        c.strokeStyle = '#fff';
        c.setLineDash([4, 5]);
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(fielder.x, fielder.y);
        c.lineTo(target.x, target.y);
        c.stroke();
        c.restore();
        c.strokeStyle = gold;
        c.beginPath();
        c.moveTo(target.x - 7, target.y);
        c.lineTo(target.x + 7, target.y);
        c.moveTo(target.x, target.y - 7);
        c.lineTo(target.x, target.y + 7);
        c.stroke();
      }
    }
    const active = this.screen(play.field);
    mark(play.field, play.batting ? '#ff7467' : cyan, Math.max(12, scale * 1.65));
    if (!play.batting)
      badge(c, active.x, active.y - 39, play.autoField ? 'オート守備' : '操作中', cyan);
    for (const r of play.runners) {
      if (!r.active) continue;
      const { x, y } = this.screen(r.point);
      const mine = play.batting && (play.selected < 0 || play.selected === r.start);
      if (this.fallback) circle(c, x, y, 8, play.batting ? '#145ef8' : '#de173d', 'white');
      const skid = slideProgress(r);
      if (skid) this.dust(x, y, skid, Math.max(14, scale * 1.65));
      mark(r.point, mine ? gold : '#ffffff', Math.max(11, scale * 1.45));
      if (mine) {
        badge(c, x, y - 30, '#' + r.jersey + ' → ' + baseNames[r.destination]);
      }
    }
    const shadow = this.screen(play.ball),
      p = this.screen(play.ball, play.ball.y);
    if (play.stage === 'chase' && play.ball.y > 2) {
      c.fillStyle = '#06211e7f';
      c.beginPath();
      c.ellipse(shadow.x, shadow.y, 6, 4, 0, 0, tau);
      c.fill();
    }
    if (play.stage !== 'glove' && !play.done) {
      if (clip && this.moving) {
        if (play.stage === 'chase')
          this.trail((k) => {
            const point = play.trajectory.at(Math.max(0, play.elapsed - k * 0.155));
            return this.screen(point, point.y);
          }, 3.3);
        else if (play.throwTo && play.throwTo.elapsed > 0.14)
          this.trail((k) => {
            const b = clip.ballAt(play.elapsed - k * Math.min(0.18, play.throwTo!.elapsed - 0.13));
            return this.screen(b, b.y);
          }, 3.3);
      }
      c.save();
      c.shadowBlur = 6;
      c.shadowColor = '#15203d';
      circle(c, p.x, p.y, Math.max(5.3, this.height * 0.009), '#fff', '#8e430c', 1);
      c.restore();
    }
  }
}
