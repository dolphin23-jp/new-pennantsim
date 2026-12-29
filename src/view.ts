import type { Season } from './engine';
import { Field, type Frame } from './field';
import { World, type Tour } from './world';
import { bases, baseNames, stations, type LivePlay, type XZ } from './live';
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
    return { x: ((x - rect.left - z.x) * 2) / z.w, y: ((y - rect.top - z.y) * 2) / z.h };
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
  draw(s: Season, f: Frame, time: number, play?: LivePlay) {
    const w = this.width,
      h = this.height,
      c = this.c;
    if (!w || !h) return;
    c.clearRect(0, 0, w, h);
    if (play && (this.tracked !== play || this.lastWidth !== w || this.lastHeight !== h)) {
      this.tracked = play;
      this.lastWidth = w;
      this.lastHeight = h;
      const player = stations[play.primary];
      const extra = play.code === '2B' || play.code === '3B' ? 15 : 0;
      const far = Math.max(41, -player.z + 5, -play.target.z + 6 + extra);
      const left = Math.min(-24, player.x - 7, play.target.x - 7 - extra),
        right = Math.max(24, player.x + 7, play.target.x + 7 + extra);
      this.focus = { x: (left + right) / 2, z: -far * 0.52 };
      this.viewport = Math.max(50, far * 1.055, ((right - left) * 1.12 * h) / w);
    }
    this.world?.draw(s, f, time, w, h, play, this.viewport, this.focus, this.tour);
    if (this.tour) return;
    if (play) {
      this.track(play, time);
    } else if (this.world) {
      const center = this.world.plate(0, 0, w, h),
        edge = this.world.plate(1, 1, w, h);
      this.zone = { ...center, w: (edge.x - center.x) * 2, h: (edge.y - center.y) * 2 };
      this.reticle(f);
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
    const radius = z.w * (f.power ? 0.135 : 0.217);
    c.save();
    c.translate(aim.x, aim.y);
    c.strokeStyle = f.power ? '#ff7c1a' : gold;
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
      const r = this.height * (0.005 + 0.019 * Math.pow(f.flight, 3));
      circle(c, p.x, p.y, r, 'transparent', '#ffffffb5', 1.3);
      if (f.showTarget) {
        const target = this.world!.plate(f.target.x, f.target.y, this.width, this.height);
        circle(c, target.x, target.y, z.w * (0.11 + 0.41 * (1 - f.flight)), 'transparent', 'white');
        if (f.flight < 0.94) circle(c, target.x, target.y, 4, 'white');
      }
    }
  }
  private track(play: LivePlay, time: number) {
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
      if (!play.batting) {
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
    if (!play.batting) badge(c, active.x, active.y - 39, '操作中', cyan);
    for (const r of play.runners) {
      if (!r.active) continue;
      const { x, y } = this.screen(r.point);
      const mine = play.batting && (play.selected < 0 || play.selected === r.start);
      if (this.fallback) circle(c, x, y, 8, play.batting ? '#145ef8' : '#de173d', 'white');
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
      c.save();
      c.shadowBlur = 6;
      c.shadowColor = '#15203d';
      circle(c, p.x, p.y, Math.max(5.3, this.height * 0.009), '#fff', '#8e430c', 1);
      c.restore();
    }
  }
}
