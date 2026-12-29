import { uniformId } from './data/clubs';
import { drawBatter } from './batter';
import { drawPitcher, drawFielder, drawRunner } from './pitcher';
import { current, type Season, type PitchKind } from './engine';
type Ctx = CanvasRenderingContext2D;
const sky = new Image();

export type Point = { x: number; y: number };
export type Frame = {
  aim: Point;
  power: boolean;
  wind: number;
  ready?: number;
  reset?: number;
  speed?: number;
  swing: number;
  flight: number;
  target: Point;
  kind: PitchKind;
  hit: number;
  departure?: { x: number; y: number; z: number };
  homer: boolean;
  direction: number;
  grounder: boolean;
  showTarget: boolean;
};

const clay = '#cd7c41';
function oval(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}
function poly(c: Ctx, color: string, ...pts: number[]) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}

// Build a low-resolution ground plane once per viewport. Distances are
// compressed toward the outfield to keep the infield readable on narrow screens.
function ground(canvas: HTMLCanvasElement, w: number, h: number, unit: number) {
  const scale = Math.max(1, h / 405);
  canvas.width = Math.round(w / scale);
  canvas.height = Math.round(h / scale);
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / w, canvas.height / h);
  c.translate(w / 2, 0);
  const span = Math.max(w, h * 1.5);
  c.fillStyle = '#1e93ee';
  c.fillRect(-w / 2, 0, w, h);
  if (sky.naturalWidth) {
    c.drawImage(sky, 0, 0, 1672, 537, -span / 2, 0, span, h * 0.337);
    c.drawImage(sky, 0, 537, 1672, 403, -span / 2, h * 0.337, span, h * 0.663);
  }
  c.scale(unit, h);
  const edge = w / 2 / unit;
  // Arc behind second base, turf cutout and the two chalk baselines.
  oval(c, 0, 0.569, edge * 1.36, 0.171, '#b96838');
  oval(c, 0, 0.571, edge * 1.36, 0.17, '#dc924b');
  poly(c, '#3a9f32', 0, 0.427, edge * 0.91, 0.527, 0, 0.857, -edge * 0.91, 0.527);
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    poly(c, '#55ae28', 0, 0.427, edge * 0.91, 0.527, 0, 0.857);
    poly(c, '#409929', 0, 0.448, edge * 0.81, 0.553, edge * 0.67, 0.61, 0, 0.813);
    poly(c, '#5eaf28', 0, 0.52, edge * 0.55, 0.653, edge * 0.37, 0.723, 0, 0.62);
    poly(c, '#47a628', 0, 0.47, edge * 0.36, 0.492, edge * 0.61, 0.537, 0, 0.598);
    poly(c, '#379522', 0, 0.586, edge * 0.6, 0.648, edge * 0.45, 0.702, 0, 0.658);
    c.restore();
  }
  // Foul territory
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    poly(c, clay, edge * 0.95, 0.534, edge * 1.3, 0.534, 0.08, 0.93, -0.035, 0.86);
    poly(c, '#47a428', edge * 1.24, 0.532, edge * 1.5, 0.532, edge * 1.5, 1, 0.1, 1, 0.11, 0.9);
    c.restore();
  }
  oval(c, 0, 0.93, 0.89, 0.238, '#974f29');
  oval(c, 0, 0.932, 0.89, 0.236, clay);
  oval(c, 0, 0.943, 0.81, 0.196, '#d98a4b');
  oval(c, 0, 0.946, 0.65, 0.154, '#da9054');
  oval(c, 0, 0.496, 0.174, 0.033, '#914222');
  oval(c, 0, 0.493, 0.174, 0.032, '#db8746');
  oval(c, 0, 0.487, 0.143, 0.023, '#eea961');
  oval(c, 0, 0.489, 0.077, 0.012, '#bb6633');
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    oval(c, 0.31, 0.884, 0.183, 0.059, '#bc6d36');
    oval(c, 0.3, 0.873, 0.168, 0.05, '#c87b40');
    c.restore();
  }
  // Vary soil and turf in pixel clusters following the perspective.
  const raster = c.getImageData(0, 0, canvas.width, canvas.height);
  const d = raster.data;
  let seed = 479;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let y = Math.ceil(canvas.height * 0.399); y < canvas.height; y++) {
    let k = 0;
    for (let x = 0; x < canvas.width; x++) {
      const i = 4 * (y * canvas.width + x);
      if (rand() < 0.54) k = (rand() - 0.5) * (rand() < 0.19 ? 66 : 24);
      const dirt = d[i] > d[i + 1];
      for (let j = 0; j < 3; j++) d[i + j] += Math.round(k * (dirt ? 1 : 0.8));
    }
  }
  c.putImageData(raster, 0, 0);
  c.fillStyle = '#fff4df';
  c.fillRect(-0.029, 0.48, 0.058, 0.006);
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    poly(c, '#fff2d5', edge * 1.05, 0.49, edge * 1.062, 0.49, 0.012, 0.888, -0.015, 0.888);
    poly(
      c,
      '#ffefd6',
      0.142,
      0.762,
      0.45,
      0.762,
      0.608,
      1,
      0.592,
      1,
      0.438,
      0.771,
      0.154,
      0.771,
      0.197,
      1,
      0.181,
      1,
    );
    poly(
      c,
      '#ad6338',
      edge * 0.98,
      0.542,
      edge * 0.98 - 0.056,
      0.537,
      edge * 0.98 - 0.018,
      0.526,
      edge * 0.98 + 0.02,
      0.53,
    );
    poly(
      c,
      '#fff8ed',
      edge * 0.98,
      0.538,
      edge * 0.98 - 0.056,
      0.533,
      edge * 0.98 - 0.018,
      0.522,
      edge * 0.98 + 0.02,
      0.526,
    );
    c.restore();
  }
  poly(c, '#fff', -0.026, 0.416, 0, 0.41, 0.026, 0.416, 0, 0.422);
  poly(c, '#894528', -0.103, 0.848, 0.103, 0.848, 0.11, 0.893, 0, 0.943, -0.11, 0.893);
  poly(c, '#fff9ec', -0.101, 0.844, 0.101, 0.844, 0.107, 0.886, 0, 0.93, -0.107, 0.886);
}

function ball(c: Ctx, x: number, y: number, r: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  oval(c, 0, 0, r * 1.08, r * 1.08, '#6f553d');
  oval(c, 0, 0, r, r, '#c1cde5');
  oval(c, -r * 0.06, -r * 0.1, r * 0.9, r * 0.88, '#fff');
  c.strokeStyle = '#ea3c2c';
  c.lineWidth = Math.max(1, r * 0.13);
  for (const s of [1, -1]) {
    c.beginPath();
    c.moveTo(s * r * 0.6, -r * 0.77);
    c.quadraticCurveTo(s * r * 0.07, 0, s * r * 0.6, r * 0.77);
    c.stroke();
  }
  c.restore();
}

export class Field {
  private bg = document.createElement('canvas');
  private ctx: Ctx;
  private w = 0;
  private h = 0;
  private u = 0;
  private zone = { x: 0, y: 0, w: 0, h: 0 };
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    sky.src = './stadium.png';
    sky.addEventListener('load', () => this.resize());
    this.resize();
  }
  private resize() {
    const w = (this.w = this.canvas.clientWidth),
      h = (this.h = this.canvas.clientHeight);
    if (!w || !h) return;
    const u = (this.u = Math.min(h, w * 0.91));
    const dpr = Math.min(2, devicePixelRatio);
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.zone = { x: w / 2, y: h * 0.675, w: u * 0.224, h: Math.min(h * 0.267, u * 0.31) };
    ground(this.bg, w, h, u);
  }
  locate(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect(),
      z = this.zone;
    return {
      x: ((clientX - rect.left - z.x) * 2) / z.w,
      y: ((clientY - rect.top - z.y) * 2) / z.h,
    };
  }
  draw(s: Season, f: Frame, t: number) {
    const c = this.ctx,
      w = this.w,
      h = this.h,
      u = this.u,
      z = this.zone;
    if (!w || !h) return;
    const { batting, batter, home, away } = current(s);
    const def = uniformId(s.game.top ? home : away),
      off = uniformId(s.game.top ? away : home);
    c.drawImage(this.bg, 0, 0, w, h);
    // The center-field scoreboard updates alongside the broadcast overlay.
    const span = Math.max(w, h * 1.5);
    c.save();
    c.translate(w / 2, 0);
    c.scale(span / 1672, (h * 0.337) / 537);
    c.fillStyle = '#002025';
    c.fillRect(-183, 358, 366, 48);
    c.font = 'bold 17px monospace';
    c.textAlign = 'center';
    const first = Math.max(0, s.game.lines[0].length - 9);
    if (first) {
      c.fillRect(-129, 335, 192, 23);
      c.fillStyle = '#fffbd1';
      for (let i = 0; i < 9; i++) c.fillText(String(first + i + 1), -118 + 20 * i, 353);
    }
    for (const side of [0, 1]) {
      const y = 376 + side * 25;
      const club = side ? home : away;
      c.fillStyle = club.color;
      c.fillRect(-182, y - 14, 5, 16);
      c.fillStyle = '#fffbd1';
      c.fillText(club.code, -159, y);
      s.game.lines[side]
        .slice(first)
        .forEach((run, i) => c.fillText(String(run), -118 + 20 * i, y));
      c.fillStyle = '#ffce54';
      c.fillText(String(s.game.runs[side]), 107, y);
      c.fillText(String(s.game.hits[side]), 138, y);
      c.fillText('0', 169, y);
    }
    c.restore();
    const shadow = (x: number, y: number, r: number) =>
      oval(c, x + r * 0.08, y, r * 0.31, r * 0.056, '#34211970');
    for (const [x, y, size] of [
      [0.21, 0.37, 0.049],
      [0.79, 0.37, 0.049],
      [0.396, 0.411, 0.077],
      [0.604, 0.411, 0.077],
      [0.075, 0.49, 0.109],
      [0.925, 0.49, 0.109],
    ]) {
      shadow(x * w, y * h, u * size);
      drawFielder(c, x * w, y * h, u * size, t + 3 * x, def);
    }
    s.game.bases.forEach((runner, i) => {
      if (runner === null) return;
      const x = [0.88, 0.48, 0.115][i] * w,
        y = [0.534, 0.421, 0.534][i] * h,
        r = (i === 1 ? 0.076 : 0.122) * u;
      shadow(x, y, r);
      drawRunner(c, x, y, r, t, off, i === 2);
    });
    const ph = Math.min(h * 0.172, u * 0.214),
      py = h * 0.495;
    shadow(w / 2, py, ph);
    drawPitcher(c, w / 2, py, ph, f.wind, t, def);
    const aimX = z.x + f.aim.x * z.w * 0.5,
      aimY = z.y + f.aim.y * z.h * 0.5;
    const tx = z.x + f.target.x * z.w * 0.5,
      ty = z.y + f.target.y * z.h * 0.5;
    if (f.hit < 0) {
      c.save();
      c.translate(z.x - z.w / 2, z.y - z.h / 2);
      c.fillStyle = 'rgba(12,46,62,.17)';
      c.fillRect(0, 0, z.w, z.h);
      c.strokeStyle = '#ffffffb5';
      c.lineWidth = 1.5;
      for (let i = 1; i < 3; i++) {
        c.beginPath();
        c.moveTo((z.w * i) / 3, 0);
        c.lineTo((z.w * i) / 3, z.h);
        c.moveTo(0, (z.h * i) / 3);
        c.lineTo(z.w, (z.h * i) / 3);
        c.stroke();
      }
      c.strokeStyle = '#fff';
      c.lineWidth = 2.4;
      c.shadowColor = '#11264b70';
      c.shadowBlur = 3;
      c.strokeRect(0, 0, z.w, z.h);
      c.restore();
      const r = z.w * (f.power ? 0.135 : 0.205);
      c.save();
      c.translate(aimX, aimY);
      c.strokeStyle = f.power ? '#ff812d' : '#ffe333';
      c.shadowColor = '#533719';
      c.shadowBlur = 4;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = c.strokeStyle;
      for (const a of [-1, 1]) {
        c.fillRect(a * r - 6, -1.5, 12, 3);
        c.fillRect(-1.5, a * r * 0.72 - 4, 3, 8);
      }
      oval(c, 0, 0, 3.4, 3.4, c.strokeStyle);
      c.restore();
    }
    drawBatter(
      c,
      w / 2 - u * 0.302,
      h * 0.9,
      u * 0.504,
      f.swing,
      t,
      batter.number,
      off,
      (((batting ? aimX : tx) - w / 2 + u * 0.302) * 160) / (u * 0.504),
      (((batting ? aimY : ty) - h * 0.9) * 160) / (u * 0.504) + 160,
    );
    const p = f.flight;
    if (p >= 0 && f.hit < 0) {
      if (batting && f.showTarget) {
        c.strokeStyle = '#fff';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(tx, ty, u * (0.022 + 0.1 * (1 - p)), 0, Math.PI * 2);
        c.stroke();
        oval(c, tx, ty, 4, 4, '#fff');
      }
      const curve = f.kind === 'カーブ' ? 1 : f.kind === 'スライダー' ? -0.8 : 0;
      const bend = f.kind === 'フォーク' ? 0.135 : curve ? 0.105 : 0.056;
      const x0 = w / 2 - ph * 0.3,
        y0 = py - ph * 0.92;
      for (let i = 5; i >= 0; i--) {
        const k = Math.max(0, p - i * 0.025);
        const depth = k / (2.1 - 1.1 * k);
        const x = x0 + (tx - x0) * depth + curve * u * 0.074 * Math.sin(k * Math.PI);
        const y = y0 + (ty - y0) * depth - bend * u * Math.sin(k * Math.PI);
        const r = u * (0.008 + 0.016 * depth);
        if (i) oval(c, x, y, r, r, 'rgba(255,249,182,' + (0.32 - i * 0.05) + ')');
        else ball(c, x, y, r, t * 21);
      }
    }
    if (f.hit >= 0 && f.hit < 1) {
      const k = f.hit,
        x = tx + f.direction * w * k * 0.48,
        y = f.grounder
          ? ty +
            (h * 0.45 - ty) * k +
            h * 0.12 * Math.sin(Math.PI * Math.min(1, k * 3)) -
            h * 0.023 * Math.abs(Math.sin(3 * Math.PI * k))
          : ty + (h * 0.36 - ty) * k - Math.sin(k * Math.PI) * (f.homer ? 0.43 : 0.23) * h;
      ball(c, x, y, u * (0.022 - 0.019 * Math.sqrt(k)), t * 32);
      if (k < 0.26) {
        c.save();
        c.translate(tx, ty);
        c.globalAlpha = 1 - k / 0.26;
        for (let i = 0; i < 15; i++) {
          c.rotate(2.4);
          poly(
            c,
            i % 2 ? '#ffc329' : '#fff',
            u * k * 0.36,
            0,
            u * k * (0.58 + 0.15 * Math.cos(i)),
            u * 0.006,
            u * k * 0.36,
            u * 0.013,
          );
        }
        c.restore();
      }
    }
  }
}
