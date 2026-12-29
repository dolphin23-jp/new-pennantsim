// Pixel coordinates run down from the cap (0) to the cleats (64). The
// throwing arm is on screen left. Wrists and ankles are joint centers.
type Point = [number, number];
type Pose = [
  neck: Point,
  waist: Point,
  elbow: Point,
  ball: Point,
  gloveElbow: Point,
  glove: Point,
  pivotKnee: Point,
  pivotFoot: Point,
  strideKnee: Point,
  strideFoot: Point,
];

// prettier-ignore
const delivery: [number, Pose][] = [
  // Set, rock back, then balance on the pivot leg.
  [0,   [[-1,14],[-1,31], [-12,24],[0,21], [10,24],[2,20], [-6,46],[-8,61], [6,46],[8,61]]],
  [.12, [[-3,15],[-3,32], [-13,24],[-1,18], [8,24],[1,17], [-7,47],[-8,61], [5,47],[8,61]]],
  [.24, [[-6,13],[-6,30], [-16,21],[-4,14], [5,21],[-2,13], [-8,46],[-8,61], [5,38],[5,54]]],
  [.36, [[-7,12],[-7,29], [-16,21],[-6,15], [3,22],[-4,14], [-9,45],[-8,61], [-1,28],[1,43]]],
  // Break the hands, stride and load the throwing arm.
  [.44, [[-7,14],[-6,31], [-17,23],[-14,27], [6,21],[4,19], [-10,46],[-8,61], [5,33],[6,47]]],
  [.52, [[-5,16],[-4,33], [-19,24],[-25,22], [8,20],[14,16], [-10,47],[-8,61], [10,41],[10,54]]],
  [.59, [[-2,17],[0,34], [-18,19],[-26,11], [10,21],[14,18], [-9,48],[-8,61], [13,47],[12,60]]],
  [.65, [[1,17],[2,34], [-16,16],[-23,5], [11,23],[7,23], [-7,48],[-8,61], [13,48],[12,61]]],
  // The simulation takes over the ball at t = .70.
  [.70, [[3,17],[3,34], [-12,14],[-19,5], [12,26],[7,25], [-6,48],[-8,60], [13,48],[12,61]]],
  [.75, [[5,19],[4,34], [-9,19],[-12,17], [13,27],[8,26], [-6,47],[-10,56], [13,48],[12,61]]],
  [.80, [[7,23],[5,35], [-3,28],[3,35], [15,29],[12,27], [-7,45],[-14,48], [14,48],[12,61]]],
  [.89, [[10,25],[6,36], [4,32],[13,40], [16,30],[14,29], [-7,43],[-18,37], [15,49],[12,61]]],
  [1,   [[8,21],[6,34], [0,29],[8,39], [16,29],[12,27], [-7,44],[-12,51], [13,48],[12,61]]],
];
// A simpler silhouette keeps the glove and crouch readable in the outfield.
const fielding = [
  '............####............',
  '...........#rlrra#..........',
  '..........#rlrWra#..........',
  '.........#llrrrraa#.........',
  '..........########..........',
  '..........#f#mf#m#..........',
  '..........#ffmmmd#..........',
  '........###mfmmmd###........',
  '.......#WWr######rww#.......',
  '......#WWWWr#nn#rWWvv#......',
  '......#rrvWWwrrwWrwrr#......',
  '......#nb#WWWWvWWw#nb#......',
  '......#bn#WWWWvWwv#bn#......',
  '......#nn#vWWWvWwv#nn#......',
  '.......#bn########nb#.......',
  '.......#bn#Ww#c#hc#n#.......',
  '......#Wr#fm#hcecche##......',
  '.....#WWw#fm#ceqeqec#w#.....',
  '....#WrWWw###hcqeec#wwr#....',
  '...#WrWWwvu###ccch#vwWWr#...',
  '...#WWwvv##...####.##wWv#...',
  '...#Wwv##............#wv#...',
  '...#WWv#.............#Wv#...',
  '...#Wwv#.............#Wv#...',
  '..#wwv#..............#wwv#..',
  '..#rrr#..............#rrr#..',
  '..#ra#................#ar#..',
  '..#nn#................#nn#..',
  '.#nWr#................#rWn#.',
  '.#####................#####.',
];

// A runner looks back at the plate, weight forward, hands clear of the knees.
const leading = [
  '........#####...............',
  '.......#rllrra#.............',
  '......#rlWrrraa#............',
  '.....#rlrrrrraa#............',
  '....#########ra#............',
  '......#f#mf#mr#.............',
  '......#ffmmmmd##............',
  '.......#fffmd#ww##..........',
  '......#W#####WWWWv##........',
  '......#WwrrrWWvWWww#........',
  '.....#rvWWwWWrvrrrv#........',
  '.....#br#WWwWWw#nb#.........',
  '....#nn##vWWwWW#nb#.........',
  '....#bn#.#vWWwW#nn#.........',
  '....#n#..#wwvww#nb#.........',
  '...#Wr#..#######bn#.........',
  '...#Wv###rWWWWw#rr#.........',
  '....###rWWWWwWW#Ww##........',
  '....#rWWwwvvvu##Ww#r#.......',
  '...#rWWvv####vw####wr#......',
  '...#WWw##....#vWwWWWr#......',
  '...#Wwv#......##vwwWWr#.....',
  '...#Wwv#........##vWWr#.....',
  '...#Wwv#..........#vvw#.....',
  '..#wwv#............#vwv#....',
  '..#rrr#.............#rrr#...',
  '..#ra#...............#ar#...',
  '..#nn#...............#nn#...',
  '.#nWr#..............#nWr#...',
  '.#####..............#####...',
];

// Keep the ball in the pitcher's hand until the exact release frame.
function poseAt(t: number): Pose {
  const i = delivery.findIndex(([end]) => end >= t);
  if (i <= 0) return delivery[0][1];
  const [start, from] = delivery[i - 1];
  const [end, to] = delivery[i];
  const mix = (t - start) / (end - start);
  return from.map(([x, y], j) => [
    Math.round(x + (to[j][0] - x) * mix),
    Math.round(y + (to[j][1] - y) * mix),
  ]) as Pose;
}

const head = [
  '....######....',
  '..##rllrra##..',
  '.#rrllrrraaa#.',
  '.#rllrrWrraa#.',
  '.#rrrrrWrraa#.',
  '.############.',
  '##rllllrrraa##',
  '####mmmmdd###.',
  '#md##fd##ddm#.',
  '#mfW#mf#Wmdm#.',
  '.#mffmfmmdd#..',
  '..#ffmmmmd#...',
  '...#fm##md#...',
  '....#mmmd#....',
  '.....####.....',
];
const mitt = [
  '...####.#...',
  '.##chee#c#..',
  '#hceccchc#..',
  '#cheqeqec###',
  '#heqqqqeceh#',
  '#ceqqqqqecc#',
  '.#ceqqqecch#',
  '.#hceeeceh#.',
  '..#hccchc#..',
  '...#eee##...',
  '....###.....',
];

// Club id order follows data/clubs.ts. Each palette runs from specular
// reflection to the deepest fold. Helmet letters need more pixels than caps.
// prettier-ignore
export const uniforms = [
  { // S
    colors: [0x52bfff, 0x339bff, 0x1462d8, 0x183790, 0x142562],
    cap: ['WW.', 'W..', 'WW.', '.W.', 'WW.'],
    helmet: ['01111', '11000', '01110', '00011', '00011', '11110'],
  },
  { // F
    colors: [0xff7360, 0xff4c44, 0xd82030, 0x881938, 0x591832],
    cap: ['WWW', 'W..', 'WW.', 'W..', 'W..'],
    helmet: ['11111', '11000', '11110', '11000', '11000', '11000'],
  },
  { // B
    colors: [0xffc267, 0xff9c32, 0xee6413, 0xa33910, 0x642134],
    cap: ['WW.', 'W.W', 'WW.', 'W.W', 'WW.'],
    helmet: ['11110', '11001', '11110', '11001', '11001', '11110'],
  },
  { // N
    colors: [0xcb9bff, 0x946fff, 0x6548d3, 0x443195, 0x282062],
    cap: ['W.W', 'WWW', 'WWW', 'W.W', 'W.W'],
    helmet: ['10011', '11011', '11111', '11111', '11011', '11001'],
  },
  { // L
    colors: [0x78ffcb, 0x0dc7aa, 0x008e84, 0x055665, 0x113858],
    cap: ['W..', 'W..', 'W..', 'W..', 'WWW'],
    helmet: ['11000', '11000', '11000', '11000', '11000', '11111'],
  },
  { // T
    colors: [0xffef9a, 0xffd441, 0xdc9c0b, 0x8f5914, 0x603123],
    cap: ['WWW', '.W.', '.W.', '.W.', '.W.'],
    helmet: ['11111', '11111', '01110', '01110', '01110', '01110'],
  },
  { // A
    colors: [0x97d6ff, 0x499ce2, 0x1764a7, 0x0a305c, 0x081e42],
    cap: ['.W.', 'W.W', 'WWW', 'W.W', 'W.W'],
    helmet: ['01110', '11011', '11011', '11111', '11011', '11011'],
  },
  { // C
    colors: [0xff96b3, 0xf34f7f, 0xbb204b, 0x661032, 0x410c23],
    cap: ['.WW', 'W..', 'W..', 'W..', '.WW'],
    helmet: ['01111', '11000', '11000', '11000', '11000', '01111'],
  },
  { // M
    colors: [0xffc9e7, 0xec8dca, 0xad518d, 0x602955, 0x391639],
    cap: ['W.W', 'WWW', 'WWW', 'W.W', 'W.W'],
    helmet: ['10001', '11011', '11111', '10101', '10001', '10001'],
  },
  { // G
    colors: [0x8ef8b5, 0x40c775, 0x17854b, 0x0a4629, 0x082d24],
    cap: ['.WW', 'W..', 'W.W', 'W.W', '.WW'],
    helmet: ['01111', '11000', '11000', '11011', '11001', '01110'],
  },
  { // W
    colors: [0x94faff, 0x2bd4ed, 0x0089aa, 0x004060, 0x0e2943],
    cap: ['W.W', 'W.W', 'WWW', 'WWW', 'W.W'],
    helmet: ['10001', '10001', '10101', '11111', '11011', '10001'],
  },
  { // R
    colors: [0xb4bdff, 0x778aea, 0x3e52ab, 0x20275d, 0x131639],
    cap: ['WW.', 'W.W', 'WW.', 'W.W', 'W.W'],
    helmet: ['11110', '11001', '11001', '11110', '11011', '11001'],
  },
];

// Rasterise poses at native pixel resolution once. The main canvas can
// then draw several fielders and the pitcher in a handful of blits.
const frames = new Map<string, HTMLCanvasElement>();
function sprite(frame: number, teamId: number) {
  const key = teamId + ':' + frame;
  const cached = frames.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 80;
  canvas.height = 72;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(canvas.width, canvas.height);
  function finish() {
    context.putImageData(pixels, 0, 0);
    frames.set(key, canvas);
    return canvas;
  }
  const t = frame / 50;
  const pose = poseAt(t);
  const [neck, waist, elbow, ball, gloveElbow, glove, knee, foot, frontKnee, frontFoot] = pose;
  const lift = frame === 0 ? 1 : 0;
  const {
    colors: [, flash, base, dark],
    cap,
  } = uniforms[teamId];
  const colors: Record<string, number> = {
    '#': 0x101e3d,
    n: 0x26365b,
    b: 0x445479,
    W: 0xfffdf2,
    w: 0xdce5f2,
    v: 0xa3b6d0,
    u: 0x627997,
    l: flash,
    r: base,
    a: dark,
    f: 0xffd193,
    m: 0xe49762,
    d: 0xae5551,
    h: 0xffb15c,
    c: 0xc76c31,
    e: 0x83432c,
    q: 0x4e2d30,
  };
  function rect(color: string, x: number, y: number, width = 1, height = 1) {
    const rgb = colors[color];
    for (let row = 0; row < height; row++) {
      let i = ((y + row + 8) * pixels.width + x + 40) * 4;
      for (let col = 0; col < width; col++) {
        pixels.data[i++] = rgb >> 16;
        pixels.data[i++] = (rgb >> 8) & 255;
        pixels.data[i++] = rgb & 255;
        pixels.data[i++] = 255;
      }
    }
  }
  function stamp(data: string[], x: number, y: number) {
    data.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '.') rect(row[i], x + i, y + j);
      }
    });
  }
  if (frame < 0) {
    const offsetY = frame % 2 === 0 ? 1 : 0;
    const player = frame <= -3 ? leading : fielding;
    stamp(player.slice(0, 13), -14, 34 + offsetY);
    stamp(player.slice(13), -14, 47);
    return finish();
  }
  function disk(color: string, [x, y]: Point, radius: number) {
    for (let i = -radius; i <= radius; i++) {
      const r = Math.round(Math.sqrt(radius * radius - i * i));
      rect(color, x - r, y + i, 2 * r + 1);
    }
  }
  function line(color: string, [x, y]: Point, [x1, y1]: Point, r = 0) {
    const steps = Math.max(1, Math.abs(x1 - x), Math.abs(y1 - y));
    for (let i = 0; i <= steps; i++) {
      disk(
        color,
        [Math.round(x + ((x1 - x) * i) / steps), Math.round(y + ((y1 - y) * i) / steps)],
        r,
      );
    }
  }
  function offset([x, y]: Point, dx: number, dy: number): Point {
    return [x + dx, y + dy];
  }
  function between([x, y]: Point, [x1, y1]: Point, u: number): Point {
    return [Math.round(x + (x1 - x) * u), Math.round(y + (y1 - y) * u)];
  }

  function leg(side: number, bent: Point, ankle: Point) {
    const hip = offset(waist, 3 * side, 3);
    const sock = between(bent, ankle, 0.55);
    const shoe = offset(ankle, 3 * side, 0);
    line('#', hip, bent, 5);
    line('#', bent, ankle, 3);
    line('a', sock, ankle, 2);
    line('r', sock, offset(ankle, -1, 0), 1);
    line('#', bent, sock, 4);
    line('u', bent, sock, 3);
    line('w', offset(bent, -1, 0), offset(sock, -1, 0), 2);
    line('v', hip, bent, 4);
    line('W', offset(hip, -1, 0), offset(bent, -1, 0), 3);
    line('r', offset(hip, side * 3, 0), offset(bent, side * 3, 0));
    rect('w', bent[0] - 2, bent[1], 4);
    rect('v', bent[0] - 1, bent[1] + 1, 3);
    line('#', ankle, shoe, 2);
    line('n', ankle, shoe, 1);
    rect('W', Math.min(ankle[0], shoe[0]), ankle[1] - 1, 3);
    rect('r', Math.min(ankle[0], shoe[0]) - 1, ankle[1] + 1, 6);
  }
  const collar = offset(neck, 0, lift);
  const left = offset(collar, -6, 2);
  const right = offset(collar, 6, 2);
  function forearm(bend: Point, wrist: Point) {
    line('#', bend, wrist, 3);
    line('n', bend, wrist, 2);
    line('b', offset(bend, -1, -1), offset(wrist, -1, -1));
  }
  function arm(shoulder: Point, bend: Point, wrist: Point) {
    const sleeve = between(shoulder, bend, 0.55);
    line('#', shoulder, bend, 3);
    line('n', shoulder, bend, 2);
    forearm(bend, wrist);
    line('#', shoulder, sleeve, 4);
    line('r', shoulder, sleeve, 3);
    line('v', shoulder, between(shoulder, sleeve, 0.65), 3);
    line('W', offset(shoulder, -1, -1), offset(between(shoulder, sleeve, 0.65), -1, -1), 2);
  }
  leg(-1, knee, foot);
  if (t < 0.25 || t > 0.48) leg(1, frontKnee, frontFoot);
  arm(right, gloveElbow, glove);
  if (t < 0.75) arm(left, elbow, ball);

  // Jersey, placket, piping and belt.
  const [bx, by] = waist;
  const [cx, cy] = collar;
  for (let y = cy; y <= by + 4; y++) {
    const x = between(collar, waist, Math.min(1, (y - cy) / (by - cy)))[0];
    const width = y < cy + 6 ? 8 : 7;
    rect('#', x - width, y, width * 2 + 1);
    rect('u', x - width + 1, y, width * 2 - 1);
    rect('w', x - width + 1, y, width * 2 - 3);
    if (y < by - 1) rect('W', x - width + 2, y, width * 2 - 6);
    if (y < by) rect('v', x, y);
  }
  const v = offset(collar, 0, 5);
  line('r', offset(collar, -4, 0), v);
  line('r', offset(collar, 4, 0), v);
  line('n', offset(collar, -2, 1), offset(collar, 2, 1), 1);
  rect('r', cx + 2, cy + 6, 3, 3);
  rect('W', cx + 3, cy + 7);
  line('v', [cx + 6, cy + 6], [bx + 4, by - 3]);
  line('w', [cx - 5, cy + 7], [bx - 4, by - 6]);
  rect('v', bx - 5, by - 3, 4);
  rect('#', bx - 6, by, 13, 2);
  rect('w', bx - 1, by, 3);
  rect('u', bx - 4, by + 3, 5);
  if (t >= 0.25 && t <= 0.48) leg(1, frontKnee, frontFoot);
  stamp(head, cx - 7, cy - 14);
  stamp(cap, cx - 1, cy - 13);

  if (t < 0.44 || t > 0.61) forearm(gloveElbow, glove);
  if (t < 0.44) forearm(elbow, ball);
  if (t >= 0.75) arm(left, elbow, ball);
  disk('#', ball, 3);
  disk('m', ball, 2);
  disk('f', offset(ball, -1, -1), 1);
  if (t < 0.7) {
    disk('#', offset(ball, -1, -1), 2);
    disk('W', offset(ball, -1, -1), 1);
  }
  stamp(mitt, glove[0] - 6, glove[1] - 5 + lift);
  return finish();
}

function blit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  frame: number,
  teamId: number,
) {
  const smoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sprite(frame, teamId),
    Math.round(x - 40 * scale),
    Math.round(y - 72 * scale),
    Math.round(80 * scale),
    Math.round(72 * scale),
  );
  ctx.imageSmoothingEnabled = smoothing;
}

export function drawPitcher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  windup: number,
  time: number,
  teamId: number,
) {
  const frame = windup > 0 ? Math.min(50, Math.floor(windup * 50)) : Math.sin(time * 3) > 0 ? 0 : 1;
  blit(ctx, x, y, height / 64, frame, teamId);
}

export function drawFielder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  time: number,
  teamId: number,
) {
  blit(ctx, x, y, height / 30, Math.sin(time * 2.5 + x) > 0 ? -1 : -2, teamId);
}

export function drawRunner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  time: number,
  teamId: number,
  toRight = false,
) {
  ctx.save();
  ctx.translate(x, y);
  if (toRight) ctx.scale(-1, 1);
  blit(ctx, 0, 0, height / 30, Math.sin(time * 3 + x) > 0 ? -3 : -4, teamId);
  ctx.restore();
}
