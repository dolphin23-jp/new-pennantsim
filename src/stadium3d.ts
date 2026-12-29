import * as T from 'three';
import { current, type Season } from './engine';

const tau = Math.PI * 2;
const { sin, cos } = Math;
const rx = 84,
  rz = 73,
  cz = -43;
type V = [number, number, number];
type Brush = CanvasRenderingContext2D;

function brush(w: number, h: number) {
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  return image.getContext('2d')!;
}
function texture(ctx: Brush, anisotropy = 4) {
  const map = new T.CanvasTexture(ctx.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = anisotropy;
  return map;
}
function randomStream(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function fillCircle(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function grit(c: Brush, strength: number) {
  const { width: w, height: h } = c.canvas;
  const img = c.getImageData(0, 0, w, h);
  const d = img.data,
    rand = randomStream(3852);
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * strength;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n * 0.6;
  }
  c.putImageData(img, 0, 0);
}
function plane(w: number, h: number, map: T.Texture) {
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
}
function ink(
  c: Brush,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth?: number,
) {
  c.fillStyle = color;
  c.font = '900 ' + size + 'px Arial, "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y, maxWidth);
}

// One indexed batch for piles, stands, trims, towers and the skyline.
class Solids {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private color = new T.Color();
  quad(a: V, b: V, c: V, d: V, tint: string, shade = 1) {
    const offset = this.positions.length / 3;
    this.positions.push(...a, ...b, ...c, ...d);
    this.color.set(tint).multiplyScalar(shade);
    for (let i = 0; i < 4; i++) this.colors.push(this.color.r, this.color.g, this.color.b);
    this.indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: string, angle = 0) {
    const corner = (i: number, j: number, k: number): V => [
      x + (w * i * cos(angle) + d * k * sin(angle)) / 2,
      y + j * h * 0.5,
      z + (d * k * cos(angle) - w * i * sin(angle)) / 2,
    ];
    const a = corner(-1, -1, 1),
      b = corner(1, -1, 1),
      c = corner(1, 1, 1),
      e = corner(-1, 1, 1);
    const f = corner(-1, -1, -1),
      g = corner(1, -1, -1),
      h0 = corner(1, 1, -1),
      i = corner(-1, 1, -1);
    this.quad(a, b, c, e, col);
    this.quad(g, f, i, h0, col, 0.8);
    this.quad(f, a, e, i, col, 1.14);
    this.quad(b, g, h0, c, col, 0.64);
    this.quad(e, c, h0, i, col, 1.25);
    this.quad(a, f, g, b, col, 0.54);
  }
  beam(a: V, b: V, width: number, color: string) {
    const dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const v = new T.Vector3(0, 0, 1);
    if (Math.abs(dir.z) > 0.95) v.set(1, 0, 0);
    const left = v
      .cross(dir)
      .normalize()
      .multiplyScalar(width * 0.5);
    const depth = dir.clone().cross(left);
    const p = (x: V, i: number, j: number): V => [
      x[0] + left.x * i + depth.x * j,
      x[1] + left.y * i + depth.y * j,
      x[2] + left.z * i + depth.z * j,
    ];
    for (const k of [-1, 1]) {
      this.quad(p(a, k, -1), p(a, k, 1), p(b, k, 1), p(b, k, -1), color, k > 0 ? 0.8 : 0.6);
      this.quad(p(a, -1, k), p(a, 1, k), p(b, 1, k), p(b, -1, k), color, k > 0 ? 1.2 : 1);
    }
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    return new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }));
  }
}

function groundMap() {
  const c = brush(2048, 2048);
  const scale = 2048 / 180;
  c.scale(scale, scale);
  c.translate(90, 90 - cz);
  // Two passes at opposing angles give the outfield a checkerboard cut.
  c.fillStyle = '#42a039';
  c.fillRect(-90, cz - 90, 180, 180);
  for (const sign of [-1, 1]) {
    c.save();
    c.rotate(sign * 0.58);
    c.fillStyle = sign === 1 ? '#cff34428' : '#065f432d';
    for (let x = -168; x < 168; x += 14) c.fillRect(x, -180, 7, 360);
    c.restore();
  }
  // Eighty-foot grass cutout within a raked dirt apron.
  const clay = '#d3834c';
  c.fillStyle = clay;
  c.beginPath();
  c.arc(0, -18.44, 28.7, -Math.PI * 1.018, 0.018 * Math.PI);
  c.lineTo(22, -18);
  c.lineTo(0, 3.2);
  c.lineTo(-22, -18);
  c.closePath();
  c.fill();
  c.save();
  c.rotate(Math.PI / 4);
  c.fillStyle = '#439832';
  c.fillRect(-25.2, -25.2, 23, 23);
  c.fillStyle = '#7bb640';
  for (let j = 0; j < 5; j += 2) c.fillRect(-25.2, -25.2 + j * 4.6, 23, 4.6);
  c.fillStyle = '#165d4033';
  for (let j = 0; j < 5; j += 2) c.fillRect(-25.2 + j * 4.6, -25.2, 4.6, 23);
  c.restore();
  // Raked streaks and compacted paths between bags.
  c.strokeStyle = '#fabb7470';
  c.lineWidth = 0.095;
  for (let j = 0; j < 6; j++) {
    c.beginPath();
    c.arc(0, -18.44, 28.3 - j * 0.15, -Math.PI + 0.1, -0.1);
    c.stroke();
  }
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    c.strokeStyle = '#ae5f3840';
    c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(19.4, -19.4);
    c.lineTo(0, -38.8);
    c.stroke();
    c.restore();
  }
  // Warning track.
  c.lineWidth = 5;
  c.strokeStyle = '#b56539';
  c.beginPath();
  c.ellipse(0, cz, rx - 2.25, rz - 2.25, 0, 0, tau);
  c.stroke();
  fillCircle(c, 0, -18.44, 2.86, '#935533');
  fillCircle(c, 0, 0, 3.95, '#bc6e3e');
  grit(c, 24);
  return texture(c, 8);
}
function dirt(home: boolean) {
  const size = home ? 7.84 : 5.5;
  const c = brush(home ? 1024 : 512, home ? 1024 : 512);
  const k = c.canvas.width / size,
    random = randomStream(6544);
  c.scale(k, k);
  c.translate(size / 2, size / 2);
  const gradient = c.createRadialGradient(0, 0, 0.1, 0, 0, size * 0.5);
  gradient.addColorStop(0, '#e6945d');
  gradient.addColorStop(0.9, '#cd7445');
  gradient.addColorStop(1, '#cf7847');
  c.fillStyle = gradient;
  c.fillRect(-size / 2, -size / 2, size, size);
  for (let i = 0; i < 8000; i++) {
    c.fillStyle = random() > 0.5 ? '#74391738' : '#ffcf8944';
    c.fillRect(
      (random() - 0.5) * size,
      (random() - 0.5) * size,
      random() * 0.035,
      random() * 0.013,
    );
  }
  if (home) {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      // Left and right batter's box, with short divots from both cleats.
      for (const z of [-0.33, 0.36]) {
        c.beginPath();
        c.ellipse(0.98, z, 0.42, 0.24, 0.15, 0, tau);
        c.fillStyle = '#70271524';
        c.fill();
        for (let i = 0; i < 140; i++) {
          const x = 0.97 + (random() + random() - 1) * 0.45;
          c.fillStyle = random() > 0.5 ? '#80451f42' : '#ffb77a40';
          c.fillRect(
            x,
            z + (random() + random() - 1) * 0.26,
            0.08 * random() + 0.015,
            0.02 * random(),
          );
        }
      }
      c.strokeStyle = '#fff9ed';
      c.lineWidth = 0.052;
      c.strokeRect(0.39, -1.01, 1.22, 1.83);
      // Worn chalk particles.
      for (let i = 0; i < 1100; i++) {
        c.fillStyle = i % 3 ? '#ffeec199' : '#ce7c4944';
        c.fillRect(
          (i % 2 ? 1.61 : 0.39) + (random() - 0.5) * 0.096,
          random() * 1.9 - 1.04,
          random() * 0.013,
          random() * 0.012,
        );
      }
      c.restore();
    }
  }
  grit(c, 30);
  return texture(c, 8);
}
function diamond(scene: T.Group, batch: Solids) {
  const turf = new T.Mesh(
    new T.PlaneGeometry(180, 180),
    new T.MeshLambertMaterial({ map: groundMap() }),
  );
  turf.rotation.x = -Math.PI / 2;
  turf.position.z = cz;
  turf.receiveShadow = true;
  scene.add(turf);
  // Geometry keeps the narrow foul lines crisp from the low batting camera.
  for (const side of [-1, 1]) {
    const chalk = (d: number, w: number): V => [side * d, 0.014, 0.2 - d + w];
    batch.quad(
      chalk(1.21, -0.041),
      chalk(77, -0.075),
      chalk(77, 0.075),
      chalk(1.21, 0.041),
      '#fff9ed',
    );
  }
  const dirtSurface = new T.Mesh(
    new T.CircleGeometry(3.92, 96),
    new T.MeshLambertMaterial({ map: dirt(true) }),
  );
  dirtSurface.rotation.x = -Math.PI / 2;
  dirtSurface.position.y = 0.008;
  dirtSurface.material.polygonOffset = true;
  dirtSurface.material.polygonOffsetUnits = -1;
  dirtSurface.receiveShadow = true;
  scene.add(dirtSurface);
  const plate = new T.Shape();
  plate.moveTo(-0.22, 0.18);
  plate.lineTo(0.22, 0.18);
  plate.lineTo(0.22, -0.03);
  plate.lineTo(0, -0.25);
  plate.lineTo(-0.22, -0.03);
  plate.closePath();
  const bag = new T.Mesh(
    new T.ExtrudeGeometry(plate, {
      depth: 0.014,
      bevelThickness: 0.005,
      bevelSize: 0.007,
      bevelSegments: 1,
    }),
    [
      new T.MeshLambertMaterial({ color: '#fffdf6' }),
      new T.MeshLambertMaterial({ color: '#895436' }),
    ],
  );
  bag.rotation.x = -Math.PI / 2;
  bag.position.y = 0.016;
  bag.receiveShadow = true;
  scene.add(bag);
  const moundGeo = new T.CircleGeometry(0.88, 64);
  // A level top under the rubber and a 1:10 slope off the sides.
  const slope = new T.CylinderGeometry(0.88, 2.78, 0.25, 64, 1, true);
  const rim = new T.Mesh(slope, new T.MeshLambertMaterial({ map: dirt(false) }));
  rim.position.set(0, 0.125, -18.44);
  rim.receiveShadow = true;
  scene.add(rim);
  const mound = new T.Mesh(moundGeo, rim.material);
  mound.rotation.x = -Math.PI / 2;
  mound.position.set(0, 0.25, -18.44);
  mound.receiveShadow = true;
  scene.add(mound);
  batch.box(0, 0.256, -18.44, 0.61, 0.014, 0.153, '#fff5dc');
  for (const [x, z] of [
    [-19.4, -19.4],
    [0, -38.8],
    [19.4, -19.4],
  ]) {
    batch.box(x, 0.025, z, 0.5, 0.05, 0.5, '#cda078', Math.PI / 4);
    batch.box(x, 0.075, z, 0.47, 0.075, 0.47, '#faf3e8', Math.PI / 4);
  }
}

// Texture strips follow an elliptical bowl; each image is reused at the same
// apparent seat width so the upper tier gets more fans.
function ringPoint(rad: number, y: number, depth: number): V {
  return [sin(rad) * (rx + depth), y, cz - cos(rad) * (rz + depth)];
}
function strip(
  scene: T.Group,
  depth: number,
  y: number,
  depth2: number,
  y2: number,
  paint: string | T.Texture,
  count = 1,
) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= 128; i++) {
    const rad = (i * tau) / 128;
    pos.push(...ringPoint(rad, y, depth), ...ringPoint(rad, y2, depth2));
    uv.push((i / 128) * count, 0, (i / 128) * count, 1);
    const n = i * 2;
    if (i) idx.push(n - 2, n, n - 1, n - 1, n, n + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  if (typeof paint !== 'string') paint.wrapS = T.RepeatWrapping;
  scene.add(
    new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        ...(typeof paint === 'string' ? { color: paint } : { map: paint }),
      }),
    ),
  );
}
function stands() {
  const c = brush(2048, 384),
    r = randomStream(345381);
  const colours = [
    '#e5f6ff',
    '#0c51b8',
    '#def1ff',
    '#ef5a36',
    '#225db3',
    '#f6faff',
    '#fbe279',
    '#4bb8ff',
    '#fd6c50',
    '#152a6d',
    '#ffffff',
  ];
  c.fillStyle = '#113465';
  c.fillRect(0, 0, 2048, 384);
  for (let row = 0; row < 16; row++) {
    c.fillStyle = '#3671ab';
    c.fillRect(0, row * 24, 2048, 6);
    for (let seat = 0; seat < 96; seat++) {
      const x = seat * (2048 / 96) + 11,
        y = row * 24 + 6 + r() * 5;
      c.fillStyle = '#2084cb';
      c.fillRect(x - 8, y, 16, 17);
      if (r() < 0.08) continue;
      const shirt = colours[Math.floor(r() * colours.length)];
      c.fillStyle = shirt;
      c.fillRect(x - 8, y + 5, 16, 16);
      c.fillRect(x - 10, y + 8, 20, 7);
      c.fillStyle = '#1925403b';
      c.fillRect(x - 8, y + 13, 16, 8);
      const skin = r() > 0.35 ? '#f7ae7c' : '#cc724b';
      fillCircle(c, x, y, 5.2, skin);
      c.fillStyle = r() < 0.48 ? '#1b2140' : colours[Math.floor(r() * colours.length)];
      c.fillRect(x - 5, y - 5, 10, 5);
      c.fillRect(x - 4, y - 6, 7, 1);
      if (r() < 0.22) {
        c.fillStyle = skin;
        c.fillRect(x - 10, y - 5, 2, 13);
        c.fillRect(x + 9, y - 5, 2, 13);
        c.fillStyle = r() < 0.6 ? 'white' : '#ffca22';
        c.fillRect(x - 11, y - 10, 23, 5);
      }
    }
  }
  for (const x of [0, 682, 1365]) {
    c.fillStyle = '#8ba9c2';
    c.fillRect(x, 0, 54, 384);
    c.fillStyle = '#d9ebf2';
    for (let y = 0; y < 384; y += 12) c.fillRect(x, y, 54, 4);
    c.fillStyle = '#163763';
    c.fillRect(x - 26, 74, 106, 87);
    c.fillStyle = '#051932';
    c.fillRect(x - 19, 82, 92, 66);
    c.fillStyle = '#addaf9';
    c.fillRect(x - 26, 74, 106, 6);
  }
  return texture(c);
}
function wall() {
  const c = brush(4096, 128);
  c.fillStyle = '#064798';
  c.fillRect(0, 0, 4096, 128);
  for (let x = 0; x < 4096; x += 32) {
    c.fillStyle = '#003a82';
    c.fillRect(x, 0, 2, 128);
    c.fillStyle = '#1c56a1';
    c.fillRect(x + 2, 0, 1, 128);
  }
  const marks = [
    '神港モーター',
    'ACE SPORTS',
    '大空銀行',
    '星海電鉄',
    'PENNANT',
    'みなと製菓',
    'SkyAir',
    '陽光新聞',
  ];
  marks.forEach((name, i) => {
    const x = i * 512 + (i === 1 ? 348 : i === 6 ? 200 : 256);
    ink(c, name, x, 65, 65, i === 4 ? '#ffce46' : '#f5fbff', 405);
  });
  return texture(c);
}
function bowl(scene: T.Group, batch: Solids) {
  strip(scene, 0, -0.2, 0, 3.8, wall(), 4);
  strip(scene, 0, 3.8, 0, 4.12, '#ffcf29');
  strip(scene, 0, 4.12, 1.4, 4.12, '#e5f2ff');
  const fans = stands();
  strip(scene, 1.4, 4.12, 12.4, 11.0, fans, 9);
  strip(scene, 12.4, 11, 8.2, 11, '#173a58');
  strip(scene, 8.2, 11, 8.2, 11.25, '#f5fdff');
  strip(scene, 8.2, 11.25, 8.2, 12.35, '#0d68b9');
  strip(scene, 8.2, 12.35, 8.2, 12.6, '#d7ecff');
  strip(scene, 8.2, 12.6, 9.4, 12.6, '#61768e');
  strip(scene, 9.4, 12.6, 18, 18, fans, 10);
  strip(scene, 18, 18, 18, 18.37, '#f6fbff');
  strip(scene, 18, 18.37, 19.4, 18.37, '#2b5274');
  strip(scene, 19.4, 18.37, 19.4, 0, '#819fba');
  for (let i = 0; i < 100; i++) {
    const a = (i * tau) / 100;
    const [x, , z] = ringPoint(a, 0, 18);
    batch.box(x, 18.74, z, 0.1, 0.86, 0.1, '#86adc8');
    batch.beam([x, 19.15, z], ringPoint(a + tau / 100, 19.15, 18), 0.13, '#d4e4f2');
    // Thin red, white and navy pennants along the back rail.
    if (i % 2 === 0 && Math.abs(sin(a)) > 0.24) {
      batch.box(x, 19.7, z, 0.11, 3.8, 0.11, '#c6ebff');
      const c = ['#f03046', '#ffe048', '#1779dd', '#ffffff'][(i / 2) % 4];
      batch.quad(
        [x, 21.6, z],
        [x + 2, 21.88, z + 0.35],
        [x + 1.55, 21.23, z + 0.1],
        [x, 20.65, z],
        c,
      );
    }
    if (i % 4 === 1) {
      const [xx, , zz] = ringPoint(a, 0, 8);
      batch.box(xx, 11.78, zz, 3, 0.43, 0.15, '#d1ebff', -a);
    }
  }
  // Foul poles stand at the intersections of the baselines and perimeter.
  const a = 1 / (rx * rx) + 1 / (rz * rz),
    b = (2 * cz) / (rz * rz),
    d = (cz * cz) / (rz * rz) - 1;
  const f = (-b + Math.sqrt(b * b - 4 * a * d)) / (2 * a);
  for (const sign of [-1, 1]) {
    batch.box(f * sign, 11, -f, 0.24, 22, 0.24, '#ffd328');
    for (let j = 0; j < 16; j++)
      batch.box((f - 0.4) * sign, 6 + j, -f - 0.4, 1.3, 0.055, 0.08, '#edaa19', -sign * 0.79);
  }
}
// Concentric service road, walkways, trees and parked cars are visible
// around the stadium from the high outfield camera.
function exterior(scene: T.Group, batch: Solids) {
  const random = randomStream(745);
  strip(scene, 15, 0.013, 27, 0.013, '#97adba');
  strip(scene, 27, 0.013, 27.6, 0.013, '#e9e8cf');
  strip(scene, 27.6, 0.013, 36.5, 0.013, '#43596d');
  strip(scene, 36.5, 0.013, 37, 0.013, '#e9e8cf');
  strip(scene, 37, 0.013, 58, 0.013, '#4a905e');
  for (let i = 0; i < 144; i++) {
    const a = (i * tau) / 144;
    batch.box(...ringPoint(a, 0.04, 32), 2, 0.01, 0.13, '#ffeac2', -a);
    if (i % 4 !== 0) {
      const [x, , z] = ringPoint(a, 0, 38.7);
      const size = 2 + random() * 1.25;
      batch.box(x, 0.8, z, 0.35, 1.6, 0.35, '#784730');
      batch.box(x, 2.5, z, size, size, size, random() > 0.5 ? '#318258' : '#277653', -a);
      batch.box(x, 4, z, size * 0.66, 1.65, size * 0.66, '#53a545', -a);
    }
    if (random() < 0.15) {
      const side = random() > 0.5 ? 29.8 : 34.3;
      const [x, , z] = ringPoint(a, 0, side);
      const color = ['#dae4f2', '#2971ca', '#cc5446', '#f0c04a'][i % 4];
      batch.box(x, 0.52, z, 3.9, 0.91, 1.7, color, -a);
      batch.box(x, 1.17, z, 2.6, 0.61, 1.58, '#293e59', -a);
      batch.box(x, 1.52, z, 1.86, 0.13, 1.64, color, -a);
    }
  }
}
function lights(batch: Solids) {
  const steel = '#829cb3';
  for (const side of [-1, 1])
    for (const angle of [0.5, 1.67, 2.63]) {
      const a = side * angle,
        [x, , z] = ringPoint(a, 0, 22);
      const point = (u: number, y: number, v = 0): V => [
        x + u * cos(a) + v * sin(a),
        y,
        z + u * sin(a) - v * cos(a),
      ];
      for (const dir of [-1, 1]) {
        for (const j of [-2, 2])
          batch.beam(point(dir * 3, 0, j), point(dir * 2.4, 29, j), 0.46, steel);
        for (let y = 16; y <= 26; y += 3) {
          batch.beam(point(dir * 2.6, y, -2), point(-2.6 * dir, y + 3, -2), 0.22, '#56738f');
          batch.beam(point(dir * 2.6, y, -2), point(2.6 * dir, y + 3, 2), 0.15, steel);
        }
      }
      batch.box(...point(0, 30), 15.7, 6.4, 0.8, '#36516d', -a);
      batch.box(...point(0, 26.86, -0.52), 16, 0.36, 0.75, '#e0eeff', -a);
      batch.box(...point(0, 33.25, -0.52), 16, 0.27, 0.75, '#afc9d6', -a);
      for (let j = -6; j <= 6; j++)
        for (let row = -2; row <= 2; row++) {
          const h = row * 1.17 + 30;
          const u = j * 1.17;
          batch.quad(
            point(u - 0.48, h - 0.48, -0.44),
            point(u + 0.48, h - 0.48, -0.44),
            point(u + 0.48, h + 0.48, -0.44),
            point(u - 0.48, h + 0.48, -0.44),
            row % 2 ? '#e8f5ff' : '#ffffff',
          );
        }
    }
}
function skyline(batch: Solids) {
  const rand = randomStream(10318);
  for (let i = 0; i < 132; i++) {
    const angle = (tau * (i + rand())) / 132;
    const [x, , z] = ringPoint(angle, 0, 47 + rand() * 45);
    const w = 5 + rand() * 10,
      d = 6 + 8 * rand(),
      height = 11 + rand() * 16;
    const color = ['#acd6f3', '#bde0f5', '#c7e4ff', '#95bef1'][i % 4];
    if (Math.abs(x) < 20 && z < cz) continue;
    batch.box(x, height / 2, z, w, height, d, color);
    batch.box(x, height + 0.6, z, w * 0.57, 1.2, d * 0.61, color);
    if (i % 5 === 0) batch.box(x, height + 2, z, 0.21, 4, 0.21, color);
    if (z > cz) continue;
    for (let j = 18; j < height - 0.7; j += 1.65) {
      batch.quad(
        [x - w * 0.47, j, z + d * 0.501],
        [x + w * 0.47, j, z + d * 0.501],
        [x + w * 0.47, j + 0.7, z + d * 0.501],
        [x - w * 0.47, j + 0.7, z + d * 0.501],
        '#7daeda',
      );
    }
  }
  // Painted lattice landmark above left field.
  const tx = -56,
    tz = -214;
  const leg = (y: number, sign: number): V => [
    tx + sign * (0.8 + 8.5 * ((52 - y) / 52) ** 2),
    y,
    tz,
  ];
  for (let j = 0; j < 24; j++) {
    const y = j * 2,
      col = j === 16 || j === 17 || j === 21 ? '#f1f7f9' : '#ef5536';
    for (const s of [-1, 1]) {
      batch.beam(leg(y, s), leg(y + 2, s), 0.56, col);
      batch.beam(leg(y, s), leg(y + 2, -s), 0.21, col);
    }
  }
  batch.box(tx, 34, tz, 6.4, 2.3, 3, '#ea6439');
  batch.box(tx, 34.3, tz, 6.5, 1.1, 3.2, '#d6e2e5');
  batch.box(tx, 46, tz, 3.4, 1.4, 2, '#e8f0f7');
  for (let j = 0; j < 5; j++)
    batch.box(
      tx,
      49 + 1.85 * j,
      tz,
      0.89 - j * 0.14,
      1.85,
      0.89 - j * 0.14,
      j % 2 ? '#f6f8ff' : '#ed5939',
    );
}

function score(c: Brush, s: Season) {
  const { away, home } = current(s),
    g = s.game;
  // Keep the latest nine innings visible when a game goes to extras.
  const first = Math.max(0, g.lines[0].length - 9);
  c.fillStyle = '#03252a';
  c.fillRect(0, 0, 1280, 300);
  c.strokeStyle = '#1a5254';
  c.lineWidth = 4;
  for (const y of [95, 194]) {
    c.beginPath();
    c.moveTo(20, y);
    c.lineTo(1260, y);
    c.stroke();
  }
  for (const x of [198, 902, 1122]) {
    c.beginPath();
    c.moveTo(x, 15);
    c.lineTo(x, 285);
    c.stroke();
  }
  ink(c, 'TEAM', 106, 51, 40, '#defff5');
  for (let i = 0; i < 9; i++) ink(c, String(first + i + 1), 241 + 77 * i, 51, 53, '#defff5');
  for (let i = 0; i < 3; i++) ink(c, 'RHE'[i], 941 + 71 * i, 51, 48, '#defff5');
  for (const [i, team] of [away, home].entries()) {
    const y = 146 + 100 * i;
    c.fillStyle = team.color;
    c.fillRect(24, y - 45, 12, 78);
    ink(c, team.city, 110, y - 6, 51, '#fffef3', 146);
    g.lines[i]
      .slice(first)
      .forEach((run, index) => ink(c, String(run), 241 + 77 * index, y, 69, '#ffc743', 73));
    [g.runs[i], g.hits[i], 0].forEach((n, j) =>
      ink(c, String(n), 941 + 71 * j, y, 65, '#ffe469', 64),
    );
  }
  for (const [i, amount] of [g.balls, g.strikes, g.outs].entries()) {
    ink(c, 'BSO'[i], 1152, 52 + i * 99, 36, '#fff');
    for (let j = 0; j < (i ? 2 : 3); j++)
      fillCircle(
        c,
        1190 + j * 28,
        51 + i * 99,
        11,
        j < amount ? ['#50efb2', '#ffdb48', '#f94148'][i] : '#305252',
      );
  }
}
function signage(scene: T.Group, batch: Solids, display: T.CanvasTexture) {
  const z = cz - rz + 3;
  batch.box(0, 10.7, z - 1.6, 40, 21.4, 3, '#034039');
  batch.box(0, 14.5, z, 44, 11.9, 1, '#075850');
  batch.box(0, 9.05, z + 0.3, 44.8, 0.52, 1, '#042d3b');
  batch.box(0, 20.62, z, 45, 0.6, 1.5, '#35867d');
  batch.box(0, 21.9, z, 17, 2.4, 0.8, '#094338');
  const logo = brush(512, 80);
  logo.fillStyle = '#094338';
  logo.fillRect(0, 0, 512, 80);
  ink(logo, 'PENNANT  ACE', 256, 42, 58, '#f5faf2', 458);
  const sign = plane(17, 2.35, texture(logo));
  sign.position.set(0, 21.9, z + 0.5);
  scene.add(sign);
  const screen = plane(42.5, 9.95, display);
  screen.position.set(0, 14.65, z + 0.55);
  scene.add(screen);
  for (const dir of [-1, 1]) {
    batch.box(19.6 * dir, 5, z, 0.35, 9, 0.5, '#277562');
    batch.box(21.7 * dir, 14.6, z + 0.44, 0.32, 11.3, 0.4, '#0e7165');
  }
  const flag = brush(120, 80);
  flag.fillStyle = '#fff';
  flag.fillRect(0, 0, 120, 80);
  fillCircle(flag, 60, 40, 23, '#e62648');
  const flags: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  for (const side of [-1, 0, 1]) {
    const x = 12 * side,
      h = side ? 25.6 : 27.1;
    batch.box(x, 23.4, z, 0.12, 2 * (h - 23.4) + 0.4, 0.12, '#d6dfdf');
    if (side) batch.box(x, 21.6, z, 0.12, 1.7, 0.12, '#d6dfdf');
    const cloth = new T.Mesh(
      new T.PlaneGeometry(3.8, 2.56, 9, 1),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        map: side === 0 ? texture(flag) : null,
      }),
    );
    cloth.position.set(x + 1.9, h - 1.28, z);
    scene.add(cloth);
    flags.push(cloth);
  }
  return flags;
}

export class Stadium extends T.Group {
  private scoreboard = brush(1280, 300);
  private screen = texture(this.scoreboard);
  private flags: ReturnType<typeof signage>;
  private lastKey = '';
  constructor() {
    super();
    const batch = new Solids();
    diamond(this, batch);
    bowl(this, batch);
    lights(batch);
    exterior(this, batch);
    skyline(batch);
    this.flags = signage(this, batch, this.screen);
    this.add(batch.build());
  }
  update(s: Season, t: number) {
    const { away, home } = s.schedule[s.day][0];
    const awayTeam = s.teams[away],
      homeTeam = s.teams[home];
    const key = [
      awayTeam.code,
      homeTeam.code,
      s.day,
      s.game.log.length,
      s.game.pitches,
      ...s.game.runs,
    ].join('-');
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.flags[0].material.color.set(awayTeam.color);
      this.flags[2].material.color.set(homeTeam.color);
      score(this.scoreboard, s);
      this.screen.needsUpdate = true;
    }
    this.flags.forEach((cloth, index) => {
      const pos = cloth.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const u = (i % 10) / 9;
        const phase = u * 5 - t * 4 + index;
        pos.setZ(i, 0.42 * u * sin(phase));
        pos.setY(i, (i < 10 ? 1.28 : -1.28) + 0.2 * u * sin(phase - 1));
      }
      pos.needsUpdate = true;
    });
  }
}
