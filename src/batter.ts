import { uniforms } from './pitcher';

/**
 * The hitter is drawn in a 160-pixel coordinate system, from helmet to cleats.
 * Each pair of joints supplies a local coordinate system for the art on a limb.
 */
const heightPx = 160;
const width = 336;
const rows = 272;
const ox = 145;
const oy = 97;
type Point = [number, number];

function createSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = rows;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx, pixels: ctx.createImageData(width, rows), pose: '' };
}

let sprite: ReturnType<typeof createSprite> | undefined;

// Rasterize the contour on pixel centers so rotated bones stay crisp at any zoom.
function pixelArt(image: ImageData) {
  const data = new Uint32Array(image.data.buffer);
  data.fill(0);
  const cuts: number[] = [];
  function polygon(color: number, vertices: Point[]) {
    const c = (0xff000000 | ((color & 255) << 16) | (color & 65280) | (color >> 16)) >>> 0;
    let top = rows,
      bottom = 0;
    for (const [, y] of vertices) {
      top = Math.min(top, y + oy);
      bottom = Math.max(bottom, y + oy);
    }
    for (let y = Math.max(0, Math.ceil(top)); y < bottom && y < rows; y++) {
      cuts.length = 0;
      let [x1, y1] = vertices[vertices.length - 1];
      const scan = y - oy;
      for (const [x2, y2] of vertices) {
        if (y1 > scan !== y2 > scan)
          cuts.push(Math.round(x1 + ((x2 - x1) * (scan - y1)) / (y2 - y1)) + ox);
        x1 = x2;
        y1 = y2;
      }
      if (cuts.length > 2) cuts.sort((a, b) => a - b);
      else if (cuts[0] > cuts[1]) [cuts[0], cuts[1]] = [cuts[1], cuts[0]];
      for (let i = 1; i < cuts.length; i += 2)
        data.fill(c, y * width + Math.max(0, cuts[i - 1]), y * width + Math.min(width, cuts[i]));
    }
  }
  function local([x, y]: Point, [ex, ey]: Point = [x, y + 1], length = 1, breadth = 1) {
    const dx = ex - x,
      dy = ey - y,
      scale = breadth / (Math.hypot(dx, dy) || 1);
    return (color: number, ...coords: number[]) => {
      const points: Point[] = [];
      for (let i = 0; i < coords.length; i += 2) {
        const u = coords[i] * scale,
          v = coords[i + 1] / length;
        points.push([x + dy * u + dx * v, y - dx * u + dy * v]);
      }
      polygon(color, points);
    };
  }
  return local;
}

// Swing phase, then the screen positions of main joints, bat angle and foreshortening.
// prettier-ignore
const motion = [
  //       hips   neck  rear knee  front knee  front foot  rear elbow  hands    bat
  [0,      -9,80,  1,28,  -24,115,   27,114,    39,160,    -55,43,   -39,21, -115,76],
  [0.18,  -15,82, -8,30,  -29,115,   17,102,    24,148,    -53,48,   -40,24, -105,76],
  [0.32,   -9,82, -1,30,  -24,117,   27,111,    43,158,    -36,55,   -33,29, -125,76],
  [0.4,    -4,82,  5,31,  -16,118,   30,115,    47,160,    -10,59,    -5,49, -157,74],
  [0.45,    1,82, 10,32,  -10,119,   30,114,    47,160,      6,60,    21,65, -206,39],
  [0.5,     4,82, 12,32,   -6,120,   29,114,    47,160,     21,57,    48,69, -352,87],
  [0.56,    7,81, 14,30,   -4,119,   29,113,    47,160,     31,53,    57,50, -370,76],
  [0.65,    8,79, 13,28,   -4,118,   29,113,    47,160,     43,37,    54,22, -402,61],
  [0.78,    9,78, 12,26,   -4,117,   29,113,    47,160,     42,23,    26, 9, -478,56],
  [0.91,   10,77, 11,25,   -4,117,   29,113,    47,160,     39,20,    12,13, -539,60],
  [1,       9,78, 10,26,   -5,118,   29,113,    47,160,     38,23,     9,17, -564,69],
];
const clamp = (value: number) => Math.max(0, Math.min(value, 1));

const digits = [
  '111101101101111',
  '010110010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001001001',
  '111101111101111',
  '111101111001111',
];

/**
 * x and y mark the middle of the player's stance on the ground.
 * swing runs from 0 (waiting) through 0.5 (contact) to 1 (finish).
 * aimX and aimY use the sprite space with its origin at helmet height.
 */
export function drawBatter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  swing: number,
  time: number,
  number: number,
  teamId: number,
  aimX = 96,
  aimY = 80,
) {
  sprite ??= createSprite();
  const ink = 0x101d3d,
    deep = 0x192c55,
    navy = 0x284370,
    grey = 0x667ea3,
    shade = 0xa3b6d0,
    half = 0xdce5f2,
    white = 0xfffdf2;
  const {
    colors: [light, flash, base, dark, edge],
    helmet: logo,
  } = uniforms[teamId];
  const skin = 0xffd193,
    tan = 0xe49762,
    sienna = 0xae5551,
    umber = 0x602d3a;
  const t = clamp(swing);
  const idx = motion.findIndex((row) => row[0] >= t) || 1;
  const from = motion[idx - 1],
    to = motion[idx];
  const mix = (t - from[0]) / (to[0] - from[0]);
  const [, hx, hipY, nx, neckY, kx, ky, fx, fy, px, py, ex, ey, gx, gy, angle, reach] = from.map(
    (v, i) => v + (to[i] - v) * mix,
  );
  const idle = 1 - clamp(t * 6);
  const bob = Math.round(Math.sin(time * 3.8) * idle);
  const wind = Math.round(Math.sin(time * 3.8 - 0.5) * idle * 1.6);
  const turn = clamp((t - 0.32) / 0.28);
  const end = clamp((t - 0.64) / 0.21);
  // Angle the bat through the cursor on contact. For low pitches the hitter
  // also bends his knees, keeping the barrel in reach without stretching.
  const weight = clamp(1 - Math.abs(t - 0.5) / 0.12);
  const lift = Math.max(-62, Math.min(54, aimY - 80));
  const pull = Math.max(-41, Math.min(42, aimX - 96));
  const low = Math.max(0, lift) * weight;
  const hy = hipY + low * 0.14,
    ny = neckY + low * 0.2;
  const hips: Point = [hx, hy + bob],
    neck: Point = [nx, ny + bob],
    grip: Point = [gx, gy + wind];
  const elbow: Point = [ex + pull * 0.2 * weight, ey + wind + lift * 0.33 * weight];
  grip[0] += pull * 0.35 * weight;
  grip[1] += lift * 0.44 * weight;
  const targetAngle = Math.atan2(11 + lift * 0.56, 48 + pull * 0.65);
  const batAngle = ((angle + 3 * wind - 8 * weight) * Math.PI) / 180 + targetAngle * weight;
  const ux = Math.cos(batAngle),
    uy = Math.sin(batAngle);
  const batTip: Point = [grip[0] + reach * ux, grip[1] + reach * uy];
  const backFoot: Point = [-40 + turn * 9, 160];
  const frontFoot: Point = [px, py];

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(height / heightPx, height / heightPx);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(49,26,35,.28)';
  for (const [a, b] of [backFoot, frontFoot]) {
    ctx.beginPath();
    ctx.ellipse(a - 6, 1, 24, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (b >= 158) {
      ctx.beginPath();
      ctx.ellipse(a, 1, 12, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Reuse the previous raster while the batter holds a stance.
  const pose = t === 0 || t === 1 ? [number, teamId, t, bob, wind].join(':') : '';
  if (pose && sprite.pose === pose) {
    ctx.drawImage(sprite.canvas, -ox, -oy - heightPx);
    ctx.restore();
    return;
  }
  sprite.pose = pose;
  const local = pixelArt(sprite.pixels);

  // prettier-ignore
  function shoe([a,b]: Point, pivot:number) {
    const p = local([a,b-pivot*6],[a-pivot*.53,b-pivot*6+1])
    p(ink,-9,-12, 4,-12, 7,-8, 15,-5, 17,-1, 16,2, 13,3, -9,3, -10,1, -10,-6)
    p(edge,-8,-9, 3,-10, 7,-6, 14,-4, 15,0, -9,0)
    p(base,-8,-9, 2,-8, 4,-7, -2,-2, -8,-4)
    p(flash,-8,-9, 4,-10, 3,-8, -6,-6)
    p(base,5,-7, 14,-4, 15,-2, 8,-3, 0,-1)
    p(light,9,-5, 14,-4, 15,-3, 11,-3)
    p(white,-5,-5, 1,-4, 7,-7, 4,-4, 0,-2, -5,-3)
    p(half,-9,-1, 2,0, 15,-1, 15,1, -9,1)
    p(shade,-9,-1, -2,0, -3,1, -9,1)
    p(half,3,-8, 4,-9, 8,-6, 7,-5)
    p(half,6,-7, 7,-8, 11,-5, 10,-4)
    for(const i of [-8,-3,7,12])p(ink,i,2, i+2,2, i+2,4, i,4)
  }

  // prettier-ignore
  function leg(rear:boolean, knee:Point, foot:Point) {
    const ankle: Point = [foot[0]-1,foot[1]-11 - (rear?turn*4:0)]
    const upper: Point = [hips[0]+(rear?-10:10),hips[1]+5]
    const p = local(knee,ankle,34)
    // Striped socks and pant cuff.
    p(ink,-10,-5, 8,-5, 9,6, 6,25, 6,35, -6,35, -9,13)
    p(dark,-8,-2, 6,-2, 7,10, 4,30, 4,34, -4,34, -7,13)
    p(base,-3,8, 7,7, 5,25, 4,31, -1,31)
    p(flash,3,10, 7,10, 5,24)
    p(half,-6,15, 6,14, 6,16, -6,17)
    p(white,-2,15, 6,14, 6,16, -2,16)
    p(white,-6,19, 6,18, 6,19, -6,20)
    const q = local(upper,knee,36)
    q(ink,-15,-4, 12,-5, 14,9, 12,25, 13,31, 10,39, 11,42, 5,46, -6,46, -12,42, -10,37, -14,20, -16,6)
    q(shade,-14,-3, 10,-3, 12,10, 10,25, 11,31, 7,38, 9,41, 3,44, -6,44, -10,41, -8,37, -12,20, -14,6)
    q(grey,-13,3, -8,12, -4,21, -8,20, -3,32, -5,34, -1,39, -8,37, -12,20)
    q(half,-10,-4, 10,-4, 12,10, 10,25, 11,31, 7,38, 1,41, -5,36, 1,37, -5,30, -3,25, -9,13)
    q(white,-7,0, 9,0, 12,10, 10,25, 11,31, 6,36, -3,30, 3,31, -3,19, 4,24, -5,13)
    q(grey,-7,40, 1,42, 8,39, 6,43, 2,44, -6,44)
    q(white,0,39, 9,36, 6,39)
    if (rear) {
      q(dark,-12,-1, -8,-1, -7,15, -4,32, -1,38, -5,37, -10,16)
      q(base,-11,0, -9,0, -8,16, -5,31, -8,22)
      q(dark,-7,41, -4,42, -3,45, -6,44)
    } else {
      q(shade,-8,6, 10,11, 3,11)
      q(half,0,15, 9,21, 2,19)
    }
    shoe(foot,rear?turn:0)
  }

  // prettier-ignore
  function pants() {
    const p=local(hips)
    p(shade,-20,-2, 18,-2, 22,6, 16,15, 1,20, -9,21, -22,13, -22,6)
    p(grey,1,16, 14,10, 15,15, 8,21, 4,22)
    p(half,-16,0, 16,0, 22,9, 13,14, 3,18, -10,19, -19,14)
    p(white,-12,3, 17,2, 21,6, 16,9, 14,14, 4,17, -7,14, -3,14)
    p(shade,-11,11, 5,10, 4,11, -9,13, -7,15, -11,14)
    p(grey,-10,9, 4,8, 5,10, -9,11)
    p(white,-10,11, 5,10, 4,11, -8,13)
    p(dark,-21,-1, -17,0, -20+5*turn,14, -23+5*turn,14)
    p(ink,-21,-5, 18,-5, 19,2, 1,5, -20,3)
    p(navy,-19,-4, 16,-4, 16,1, -2,3, -19,1)
    for(const i of [-15,1,13]) p(half,i,-4, i+2,-4, i+2,4, i,4)
  }
  // prettier-ignore
  function uniform() {
    const p=local(neck,hips,52,1-.22*end)
    p(ink,-9,-4, 10,-4, 15,0, 23,3, 27,10, 26,21, 23,29, 21,35, 23,37, 21,41, 23,45, 19,51, -1,52, -22,49, -24,46, -22,41, -24,37, -22,34, -27,20, -26,8, -23,3)
    p(shade,-8,-2, 10,-2, 15,2, 21,4, 25,11, 24,22, 21,28, 18,35, 21,37, 18,40, 21,45, 18,49, -2,50, -21,47, -22,45, -20,41, -22,37, -20,34, -25,20, -24,9, -21,5)
    p(half,-10,1, 10,0, 19,4, 23,7, 25,15, 21,28, 15,36, 5,42, 15,40, 19,45, 10,48, -2,48, -18,44, -10,45, -20,37, -17,35, -22,23, -21,11)
    p(white,-10,2, 8,1, 20,4, 23,9, 25,15, 21,26, 16,34, 4,40, -7,41, -14,34, -18,24, -16,10)
    p(white,4,45, 16,42, 15,45, 7,48, -2,47)
    p(grey,-23,24, -14,34, -20,31, -15,39, -20,37)
    p(grey,-20,40, -10,45, -22,43)
    p(shade,20,22, 18,28, 20,27, 14,34)
    p(grey,18,39, 15,41, 3,44)
    p(shade,10,3, 19,6, 22,13, 21,17, 20,12, 17,7)
    p(base,10,2, 18,4, 21,9, 17,6)
    p(navy,-14,0, 9,-2, 12,3, 8,7, 0,9, -8,7)
    p(base,-12,0, -2,2, 11,1, 7,5, 0,7, -7,5)
    p(edge,-10,-4, 10,-4, 9,2, 1,5, -6,3)
    // Block numerals sewn into the jersey, following the torso's rotation.
    const value=String(number).slice(-2)
    const unit=value.length===1 ? 5 : 3.4
    const x0= -((value.length*4-1)*unit)/2 + 2 - 10*end
    for (const layer of [1,0]) {
      for(let n=0;n<value.length;n++) {
        const d=digits[Number(value[n])]
        for(let j=0;j<15;j++) {
          if(d[j]!=='1') continue
          const x=x0+unit*(4*n+j%3)-layer
          const y=13+5*Math.floor(j/3)+layer
          p(layer ? dark : base, x,y, x+unit+.35,y, x+unit+.35,y+5.25, x,y+5.25)
        }
      }
    }
  }

  // prettier-ignore
  function helmet() {
    const a=nx+6, b=ny-28+bob
    const down=Math.sin(turn*Math.PI)*.24
    const p=local([a,b],[a-down,b+1])
    // Jaw, neck, front of face and eye.
    p(ink,-10,12, 12,12, 14,20, 17,23, 14,24, 13,30, 10,32, 4,31, -3,33, -12,28)
    p(sienna,-8,17, 7,18, 4,29, -3,31, -10,27)
    p(umber,-10,20, 4,22, -1,29, -9,26)
    p(tan,5,14, 12,14, 13,21, 15,23, 13,23, 12,29, 10,30, 4,29, 0,26)
    p(skin,8,19, 12,19, 13,22, 15,23, 12,23, 12,29, 10,30, 7,27)
    p(umber,10,26, 14,25, 13,26, 10,27)
    p(white,7,18, 13,18, 12,21, 9,21)
    p(ink,10,18, 12,18, 12,21, 10,21)
    p(umber,7,17, 13,18, 12,19, 7,18)
    p(umber,8,22, 12,21, 11,23, 8,23)
    // A few locks under the helmet.
    p(ink,-15,15, 2,15, -3,27, -6,25, -7,28, -10,25, -11,27, -12,24, -16,25, -14,22, -17,21)
    p(navy,-15,20, -5,20, -6,25, -8,22, -12,24, -10,21)
    // Glossy shell and raised ear guard.
    p(ink,-18,14, -16,8, -13,4, -8,1, -3,0, 5,0, 11,2, 15,6, 17,12, 16,16, 6,18, 5,26, 2,29, -2,29, -5,26, -6,21, -17,21, -18,19)
    p(dark,-16,14, -14,9, -11,5, -5,2, 5,2, 11,4, 14,8, 15,13, 13,15, 4,16, 3,24, 1,27, -2,27, -4,24, -5,19, -16,19)
    p(base,-15,13, -13,8, -8,4, -3,2, 5,2, 10,3, 14,8, 15,12, 4,15, -4,15, -6,17, -13,16)
    p(flash,-11,8, -7,4, -1,2, 5,2, 10,3, 14,9, 12,11, 2,10, -3,7)
    p(light,-8,5, -2,2, 6,2, 10,4, 13,8, 7,5, -2,4)
    p(white,-4,3, 4,2, 8,4, 3,4, 2,5, 0,4, -5,5)
    p(flash,-15,11, -13,9, -14,13, -12,17, -15,15)
    p(edge,-13,18, -7,18, -4,15, 3,14, 4,16, -3,17, -4,21, -5,20, -13,20)
    p(base,-3,18, 0,16, 4,17, 3,23, 1,26, -2,25)
    p(flash,-2,18, 0,16, 4,17, 4,22, 2,24, 2,19)
    p(ink,-2,20, 1,19, 1,23, -1,23)
    // Brim.
    p(ink,4,15, 15,12, 24,12, 24,14, 20,16, 7,18)
    p(base,5,15, 15,12, 23,12, 19,14, 6,16)
    p(light,9,14, 15,12, 23,12, 20,13, 14,13)
    for (const rim of [1,0]) {
      for(let i=0;i<logo.length;i++) for(let j=0;j<5;j++) {
        if(logo[i][j]==='1') {
          const u=5+j, v=7+i
          p(rim?dark:white,u-rim,v-rim,u+1+rim,v-rim,u+1+rim,v+1+rim,u-rim,v+1+rim)
        }
      }
    }
  }

  // prettier-ignore
  function arm(shoulder:Point, joint:Point, hand:Point, near:boolean) {
    const p=local(shoulder,joint,30)
    p(ink,-10,0, -5,-7, 3,-8, 10,-4, 12,6, 9,19, 7,32, 4,36, -5,36, -8,32, -9,15)
    p(deep,-7,15, 7,13, 6,31, 3,34, -4,34, -6,30)
    p(navy,0,19, 7,16, 5,31, 1,33)
    p(grey,5,18, 8,16, 6,28)
    const q=local(joint,hand,27)
    q(ink,-7,-2, -4,-6, 4,-6, 7,-2, 7,7, 4,25, -5,25, -8,7)
    q(deep,-6,-2, -3,-4, 3,-4, 5,-1, 5,8, 3,24, -3,24, -6,8)
    q(navy,-5,-2, -3,-4, 1,-4, 1,7, -3,21, -6,10)
    q(grey,-5,-2, -4,-3, -2,5, -4,11)
    q(base,-6,14, 5,14, 5,21, -5,21)
    q(flash,-5,14, 0,14, -1,21, -5,21)
    q(half,-5,17, -1,17, -2,19, -5,19)
    // Jersey sleeve is tucked over the compression sleeve.
    p(ink,-11,3, -9,-4, -5,-8, 2,-9, 8,-7, 11,-3, 13,9, 11,19, -9,20, -12,16)
    p(near?half:shade,-10,3, -8,-3, -4,-6, 2,-7, 7,-6, 10,-2, 11,9, 10,17, -8,18, -10,15)
    p(near?white:half,-8,1, -3,-6, 4,-7, 9,-3, 11,7, 6,10, 4,6, 3,13, -3,8)
    p(shade,-10,5, -6,10, -4,9, -2,15, -8,16)
    p(dark,-10,13, -5,15, 11,13, 11,17, -7,18, -10,16)
    p(base,-8,13, -2,14, 11,13, 11,15, -5,16)
    p(flash,4,13, 11,12, 11,14, 6,14)
    if(near) {
      p(dark,-4,2, 4,2, 4,7, 1,10, -2,10, -5,7)
      p(base,-3,2, 2,2, 2,7, 0,9, -3,8)
      p(white,0,3, 1,5, 3,5, 1,6, 1,8, -1,7, -3,8, -2,6, -4,5, -1,5)
    }
  }

  // prettier-ignore
  function bat() {
    const p = local(grip,batTip,80)
    p(ink,-4,-13, 4,-13, 4,-9, 2,-8, 3,24, 5,48, 5,79, 3,81, -3,81, -5,79, -5,46, -3,23, -2,-8, -4,-9)
    p(0x9a492c,-2,6, 1,6, 2,24, 4,45, 4,78, 2,80, -2,80, -4,78, -4,45)
    p(0xea8b3c,-2,9, 1,9, 2,26, 3,45, 3,78, 0,80, -3,79, -4,77, -4,46)
    p(0xffc262,-1,12, 1,12, 1,32, 2,51, 1,79, -3,79, -4,76, -4,46)
    p(0xffe498,-2,26, -1,42, -1,75, 1,79, -3,79, -4,74, -4,46)
    p(0xfff4cd,-4,53, -3,50, -2,75, -4,71)
    p(0xfff4cd,-3,78, -1,77, 3,78, 1,80, -2,80)
    p(0xb96834,1,55, 2,43, 3,63)
    p(0xde813c,-3,45, 4,42, 4,44, -3,47)
    p(0xa15332,-3,43, 4,40, 4,42, -3,45)
    p(navy,-1,-11, 1,-11, 1,16, -1,16)
    p(0xf3a757,-3,-12, 3,-12, 3,-10, -3,-10)
  }

  // prettier-ignore
  function glove([a,b]: Point, side: number) {
    const p=local([a,b],[a+ux,b+uy])
    p(ink,-6,-5, 2,-6, 6,-3, 6,3, 2,6, -5,5, -7,2)
    p(shade,-5,-4, 2,-4, 5,-2, 5,2, 1,4, -4,4, -6,1)
    p(white,-5,-2, -2,-4, 3,-3, 4,1, 2,4, -4,3)
    p(base,2,-3, 5,-2, 6,2, 2,4, 1,2)
    p(half,-5,-3, 2,-3, 0,3, -4,1)
    for (const d of [-2,0,2]) p(grey,-6,d, -3,d-1, 0,d, -6,d+1)
    p(white,0,2*side, 4,2*side, 3,4*side, -3,5*side)
  }
  const rearHand: Point = [grip[0] + 4 * ux, grip[1] + 4 * uy];
  const frontHand: Point = [grip[0] - 5 * ux, grip[1] - 5 * uy];
  const midTurn = Math.sin(turn * Math.PI);
  const frontShoulder: Point = [nx + 15 - 13 * turn - 9 * end, ny + 12 + bob];
  const frontElbow: Point = [
    (frontShoulder[0] + grip[0]) * 0.5 + 5 * turn,
    (frontShoulder[1] + grip[1]) * 0.5 + 19 - 13 * turn,
  ];
  const rearShoulder: Point = [nx - 22 + 18 * turn + 14 * end, ny + 11 + bob + 3 * midTurn];

  leg(false, [fx, fy], frontFoot);
  leg(true, [kx, ky], backFoot);
  pants();
  arm(frontShoulder, frontElbow, frontHand, false);
  if (t > 0.69) {
    bat();
    glove(frontHand, -1);
    glove(rearHand, 1);
  }
  uniform();
  helmet();
  arm(rearShoulder, elbow, rearHand, true);
  if (t <= 0.69) {
    bat();
    glove(frontHand, -1);
    glove(rearHand, 1);
  }
  sprite.ctx.putImageData(sprite.pixels, 0, 0);
  ctx.drawImage(sprite.canvas, -ox, -oy - heightPx);
  ctx.restore();
}
