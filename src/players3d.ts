import * as T from 'three';

type Role = 'batter' | 'pitcher' | 'fielder' | 'runner';
type Action = 'idle' | 'swing' | 'pitch' | 'run' | 'throw' | 'catch';
type P = [number, number, number];
type Ring = [height: number, radius: number, depth?: number, offsetX?: number, offsetZ?: number];
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const up = v(0, 1, 0);
const pi = Math.PI;
const ink = 0x101931,
  white = 0xf7faff,
  skin = 0xffb681,
  hair = 0x231a25;
const kit = [0x094be9, 0xe51938, 0xf76613, 0x7435d6, 0x008379, 0xffae0d];
const shade = [0x0a2676, 0x861127, 0x962c04, 0x362060, 0x003634, 0xa15c0c];
const names: Record<number, string> = {
  7: 'AOI',
  6: 'KAZAMA',
  9: 'ASAKURA',
  25: 'KUROSE',
  5: 'MORISHITA',
  3: 'MINAMI',
  44: 'TOYAMA',
  2: 'MIZUNO',
  4: 'KAMIYA',
  11: 'HIMURO',
  21: 'KUBO',
  15: 'MIURA',
};
const clubs = ['SKY', 'FAL', 'BRV', 'NBS', 'LNR', 'THD'];

// The shirt wraps around the top half of this atlas. Leave a white
// swatch for the other surfaces, which use per-vertex colours.
function lettering(team: number, jersey: number) {
  const cvs = document.createElement('canvas');
  cvs.width = 512;
  cvs.height = 256;
  const c = cvs.getContext('2d')!;
  const blue = '#' + kit[team].toString(16).padStart(6, '0');
  c.fillStyle = 'white';
  c.fillRect(0, 0, 512, 256);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.fillStyle = blue;
  for (const x of [125, 130]) c.fillRect(x, 0, 2, 126);
  c.save();
  c.translate(128, 67);
  c.rotate(-0.1);
  c.font = 'italic 900 48px Georgia, serif';
  c.lineWidth = 6;
  c.strokeStyle = 'white';
  c.strokeText(clubs[team], 0, 0, 122);
  c.fillText(clubs[team], 0, 0, 122);
  c.restore();
  c.font = '900 28px sans-serif';
  c.fillText('' + jersey, 90, 101);
  const name =
    team === 0 ? names[jersey] || 'SKY' : team === 1 && jersey === 18 ? 'KANZAKI' : clubs[team];
  c.font = '900 18px sans-serif';
  const step = Math.min(17, 110 / name.length);
  for (let i = 0; i < name.length; i++) {
    const x = step * (i - (name.length - 1) * 0.5);
    c.save();
    c.translate(384 + x, 33 + x * x * 0.002);
    c.rotate(x * 0.004);
    c.fillText(name[i], 0, 0, step * 0.94);
    c.restore();
  }
  c.save();
  c.translate(384, 114);
  c.scale(1, 0.8);
  c.font = '1000 100px Arial, sans-serif';
  c.lineWidth = 11;
  c.strokeStyle = '#0b2851';
  c.strokeText('' + jersey, 0, 0, 105);
  c.lineWidth = 7;
  c.strokeStyle = 'white';
  c.strokeText('' + jersey, 0, 0, 105);
  c.lineWidth = 3;
  c.strokeStyle = blue;
  c.strokeText('' + jersey, 0, 0, 105);
  c.fillText('' + jersey, 0, 0, 105);
  c.restore();
  c.fillStyle = blue;
  c.fillRect(0, 130, 512, 126);
  c.fillStyle = 'white';
  c.font = 'italic 1000 70px Arial, sans-serif';
  c.fillText(clubs[team][0], 128, 224);
  c.font = '900 29px Arial, sans-serif';
  c.fillText('' + jersey, 384, 234);
  const t = new T.CanvasTexture(cvs);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Each ring is in its own joint's local space. Rigid weights let all
// moving pieces share one indexed mesh, material, and draw call.
class KitBuilder {
  constructor(readonly distant: boolean) {}
  private pos: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private joints: number[] = [];
  private weights: number[] = [];
  private idx: number[] = [];
  bones: T.Bone[] = [];
  bone() {
    const bone = new T.Bone();
    this.bones.push(bone);
    return bone;
  }
  shape(
    j: T.Bone,
    color: number,
    rings: Ring[],
    n = 12,
    pos: P = [0, 0, 0],
    rot: P = [0, 0, 0],
    label: 'shirt' | 'cap' | '' = '',
  ) {
    // Runners and fielders are seen from the overhead camera at game scale.
    if (this.distant) n = label ? 12 : 6;
    const q = new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const joint = this.bones.indexOf(j),
      rgb = new T.Color(color);
    const [first, last] = [rings[0][0], rings[rings.length - 1][0]];
    for (let r = 0; r < rings.length; r++) {
      const [y, x, z = x, cx = 0, cz = 0] = rings[r];
      for (let k = 0; k <= n; k++) {
        const t = (k / n - 0.25) * 2 * pi,
          point = v(cx + Math.sin(t) * x, y, cz + Math.cos(t) * z).applyQuaternion(q);
        const i = this.pos.length / 3;
        this.pos.push(point.x + pos[0], point.y + pos[1], point.z + pos[2]);
        this.joints.push(joint, 0, 0, 0);
        this.weights.push(1, 0, 0, 0);
        this.col.push(rgb.r, rgb.g, rgb.b);
        const fraction = (y - first) / (last - first);
        if (label) this.uv.push(k / n, (label === 'shirt' ? 0.505 : 0.005) + 0.488 * fraction);
        else this.uv.push(0.06, 0.82);
        if (r && k) this.idx.push(i - n - 2, i - n - 1, i, i - n - 2, i, i - 1);
      }
    }
  }
  rounded(j: T.Bone, color: number, pos: P, [x, y, z]: P, rot: P = [0, 0, 0], n = 10) {
    if (this.distant) {
      if (Math.max(x, y, z) < 0.057) return;
      this.shape(
        j,
        color,
        [
          [-y, 0],
          [0, x, z],
          [y, 0],
        ],
        6,
        pos,
        rot,
      );
      return;
    }
    this.shape(
      j,
      color,
      [
        [-y, 0],
        [-y * 0.78, x * 0.72, z * 0.72],
        [0, x, z],
        [y * 0.78, x * 0.72, z * 0.72],
        [y, 0],
      ],
      n,
      pos,
      rot,
    );
  }
  build(atlas: T.CanvasTexture) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.joints, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(this.weights, 4));
    geo.setIndex(this.idx);
    geo.computeVertexNormals();
    const m = new T.SkinnedMesh(
      geo,
      new T.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.7 }),
    );
    m.add(...this.bones);
    m.bind(new T.Skeleton(this.bones));
    m.castShadow = true;
    m.boundingSphere = new T.Sphere(v(0, 1, 0), 2.1);
    return m;
  }
}

function body(b: KitBuilder, team: number, batting: boolean) {
  const shirt = b.bone(),
    head = b.bone(),
    hips = b.bone();
  const blue = kit[team],
    dark = shade[team];
  b.shape(
    hips,
    white,
    [
      [-0.145, 0],
      [-0.13, 0.116, 0.1],
      [-0.06, 0.182, 0.144],
      [0.042, 0.172, 0.132],
      [0.07, 0],
    ],
    16,
  );
  b.shape(
    hips,
    ink,
    [
      [0.018, 0.181, 0.141],
      [0.074, 0.178, 0.136],
    ],
    16,
  );
  for (const a of [-2.6, -1.07, 1.07, 2.6]) {
    b.rounded(
      hips,
      white,
      [0.177 * Math.sin(a), 0.045, 0.138 * Math.cos(a)],
      [0.016, 0.033, 0.014],
    );
  }
  b.rounded(hips, 0xbac9d1, [0, 0.046, 0.142], [0.046, 0.025, 0.009]);
  b.shape(
    shirt,
    0xffffff,
    [
      [0.05, 0.171, 0.126],
      [0.081, 0.187, 0.14],
      [0.15, 0.179, 0.142],
      [0.31, 0.219, 0.154],
      [0.421, 0.238, 0.142],
      [0.466, 0.205, 0.126],
      [0.495, 0.105, 0.086],
      [0.502, 0],
    ],
    24,
    [0, 0, 0],
    [0, 0, 0],
    'shirt',
  );
  b.shape(shirt, dark, [
    [0.483, 0.116, 0.105],
    [0.508, 0.106, 0.094],
    [0.523, 0.09],
    [0.525, 0],
  ]);
  b.shape(shirt, skin, [
    [0.509, 0.083],
    [0.645, 0.087],
  ]);
  // Jaw, face and nape.
  b.shape(
    head,
    skin,
    [
      [-0.159, 0, 0.01, 0, 0.085],
      [-0.136, 0.084, 0.092, 0, 0.042],
      [-0.076, 0.122, 0.125, 0, 0.023],
      [0.038, 0.134, 0.143],
      [0.118, 0.099, 0.1],
      [0.141, 0],
    ],
    16,
  );
  b.rounded(head, hair, [0, 0.01, -0.057], [0.141, 0.159, 0.13]);
  for (const s of [-1, 1]) {
    b.rounded(head, hair, [s * 0.106, -0.028, -0.027], [0.039, 0.079, 0.06]);
    b.rounded(head, skin, [s * 0.132, -0.048, 0.004], [0.024, 0.037, 0.026]);
    b.rounded(
      head,
      white,
      [s * 0.059, -0.048, 0.137],
      [0.033, 0.019, 0.008],
      [0, s * 0.47, s * 0.19],
    );
    b.rounded(head, ink, [s * 0.053, -0.046, 0.145], [0.014, 0.019, 0.005], [0, s * 0.46, 0]);
    b.rounded(
      head,
      hair,
      [s * 0.057, -0.019, 0.14],
      [0.044, 0.008, 0.009],
      [0, s * 0.47, s * 0.24],
    );
  }
  b.rounded(head, 0xe98856, [0, -0.071, 0.151], [0.014, 0.016, 0.018]);
  b.rounded(head, 0x893931, [0, -0.098, 0.14], [0.029, 0.004, 0.006]);
  const radius = batting ? 0.171 : 0.156;
  b.shape(
    head,
    0xffffff,
    [
      [0.005, radius, 0.191],
      [0.088, radius, 0.184],
      [0.143, radius * 0.86, 0.164],
      [0.188, radius * 0.61, 0.119],
      [0.212, 0],
    ],
    20,
    [0, 0, -0.012],
    [0, 0, 0],
    'cap',
  );
  b.shape(
    head,
    dark,
    [
      [-0.009, radius, 0.193],
      [0.007, radius + 0.001, 0.193],
    ],
    20,
    [0, 0, -0.012],
  );
  b.rounded(head, blue, [0, 0.211, -0.022], [0.016, 0.01, 0.016]);
  b.rounded(head, dark, [0, 0.012, 0.157], [0.152, 0.014, 0.143], [0.13, 0, 0], 16);
  b.rounded(head, blue, [0, 0.019, 0.157], [0.153, 0.013, 0.144], [0.13, 0, 0], 16);
  if (batting) {
    for (const s of [-1, 1]) {
      b.rounded(head, blue, [s * 0.138, -0.028, 0.005], [0.043, 0.081, 0.072]);
      b.rounded(head, dark, [s * 0.18, -0.05, 0.01], [0.006, 0.015, 0.015]);
      b.rounded(head, blue, [s * 0.108, -0.006, -0.082], [0.057, 0.049, 0.089]);
      for (let i = 0; i < 3; i++)
        b.rounded(
          head,
          dark,
          [s * 0.148, 0.121, -0.02 - i * 0.035],
          [0.009, 0.008, 0.016],
          [0.1, 0, 0],
          6,
        );
    }
  }
  return { shirt, head, hips };
}
function limb(b: KitBuilder, team: number, side: number, offense: boolean) {
  const blue = kit[team],
    dark = shade[team];
  const upper = b.bone(),
    fore = b.bone(),
    hand = b.bone(),
    thigh = b.bone(),
    shin = b.bone(),
    shoe = b.bone();
  // Each long bone runs from y=0 to 1, to be scaled to the posed length.
  b.shape(upper, white, [
    [-0.245, 0],
    [-0.206, 0.062],
    [-0.04, 0.1],
    [0.21, 0.098],
    [0.53, 0.09],
    [0.62, 0.093],
    [0.628, 0],
  ]);
  b.shape(upper, blue, [
    [0.456, 0.094],
    [0.525, 0.094],
  ]);
  b.shape(upper, dark, [
    [0.556, 0.094],
    [0.59, 0.094],
  ]);
  b.shape(upper, dark, [
    [0.59, 0.081],
    [0.88, 0.069],
    [1.08, 0.062],
    [1.19, 0],
  ]);
  b.shape(fore, dark, [
    [-0.16, 0],
    [-0.11, 0.06],
    [0.22, 0.07],
    [0.63, 0.053],
    [0.87, 0.046],
    [0.88, 0],
  ]);
  b.shape(fore, blue, [
    [0.64, 0.055],
    [0.87, 0.052],
  ]);
  b.shape(fore, white, [
    [0.746, 0.055],
    [0.79, 0.055],
  ]);
  if (offense || side < 0) {
    b.rounded(hand, offense ? white : skin, [0, 0, 0], [0.06, 0.066, 0.06]);
    b.rounded(hand, offense ? blue : skin, [0.026, -0.01, 0.02], [0.044, 0.035, 0.04]);
    if (offense)
      for (let i = -1; i < 2; i++)
        b.rounded(hand, 0xa4bfef, [-0.029, i * 0.023, 0], [0.035, 0.012, 0.032]);
  } else {
    b.rounded(hand, 0x6a301b, [0, 0, 0], [0.125, 0.129, 0.078]);
    b.rounded(hand, 0xb65624, [0, 0.023, 0.026], [0.128, 0.142, 0.074]);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.047;
      b.rounded(
        hand,
        0x7c3619,
        [x, 0.09, 0.025],
        [0.031, 0.102 - Math.abs(i) * 0.015, 0.055],
        [0.2, 0, -x * 3],
        8,
      );
      b.rounded(hand, 0xfab64b, [x, 0.122, 0.086], [0.022, 0.006, 0.006], [0, 0, -x * 3], 6);
    }
    b.rounded(hand, 0x52211b, [0, 0.018, 0.097], [0.093, 0.082, 0.028]);
  }
  b.shape(thigh, white, [
    [-0.23, 0],
    [-0.14, 0.103, 0.125],
    [0.04, 0.116, 0.128],
    [0.33, 0.113, 0.117],
    [0.79, 0.085, 0.093],
    [0.88, 0.093, 0.099],
    [0.97, 0.088],
    [1.05, 0.08],
    [1.15, 0],
  ]);
  b.shape(shin, white, [
    [-0.12, 0],
    [-0.05, 0.083],
    [0.12, 0.092],
    [0.19, 0.075],
    [0.27, 0.078],
    [0.32, 0.065],
    [0.34, 0],
  ]);
  b.shape(shin, dark, [
    [0.27, 0.071],
    [0.466, 0.073],
    [0.84, 0.052],
    [1.04, 0.048],
  ]);
  b.shape(shin, blue, [
    [0.35, 0.076],
    [0.56, 0.072],
  ]);
  b.shape(shin, white, [
    [0.39, 0.077],
    [0.436, 0.077],
  ]);
  b.shape(shin, white, [
    [0.47, 0.076],
    [0.5, 0.076],
  ]);
  b.shape(shoe, ink, [
    [-0.092, 0],
    [-0.089, 0.081, 0.158, 0, 0.051],
    [-0.064, 0.083, 0.16, 0, 0.052],
  ]);
  b.shape(shoe, white, [
    [-0.068, 0.084, 0.16, 0, 0.052],
    [-0.049, 0.084, 0.159, 0, 0.051],
  ]);
  b.shape(shoe, blue, [
    [-0.049, 0.083, 0.16, 0, 0.051],
    [-0.013, 0.079, 0.151, 0, 0.05],
    [0.034, 0.069, 0.096, 0, 0.006],
    [0.049, 0.057, 0.063],
    [0.05, 0],
  ]);
  b.rounded(shoe, white, [side * 0.074, -0.026, 0.05], [0.009, 0.017, 0.063], [0.29, 0, 0]);
  for (let i = 0; i < 3; i++)
    b.rounded(shoe, white, [0, 0.041 - i * 0.012, 0.061 + i * 0.025], [0.036, 0.006, 0.011]);
  return { upper, fore, hand, thigh, shin, shoe };
}
function makeBat(b: KitBuilder) {
  const bat = b.bone();
  b.shape(bat, 0xd28436, [
    [-0.113, 0],
    [-0.112, 0.026],
    [-0.102, 0.026],
    [-0.09, 0.016],
    [0.23, 0.017],
    [0.53, 0.037],
    [0.785, 0.04],
    [0.8, 0.035],
    [0.802, 0],
  ]);
  b.shape(bat, ink, [
    [-0.09, 0.017],
    [0.158, 0.018],
  ]);
  b.shape(bat, 0xffc562, [
    [0.17, 0.018],
    [0.538, 0.038],
    [0.784, 0.041],
    [0.794, 0.038],
  ]);
  b.shape(bat, 0x5b3618, [
    [0.48, 0.035],
    [0.495, 0.036],
  ]);
  b.shape(bat, 0x5b3618, [
    [0.514, 0.037],
    [0.57, 0.039],
  ]);
  return bat;
}

function segment(b: T.Bone, from: T.Vector3, to: T.Vector3) {
  const d = to.clone().sub(from);
  b.position.copy(from);
  b.scale.y = d.length();
  b.quaternion.setFromUnitVectors(up, d.normalize());
}
// Two-segment IK with an anatomical pole vector. Skinning stays rigid across
// the bent joints, with the end caps nesting inside sleeves and cuffs.
function chain(
  a: T.Bone,
  b: T.Bone,
  from: T.Vector3,
  to: T.Vector3,
  pole: T.Vector3,
  length: number,
) {
  const mid = from.clone().lerp(to, 0.5);
  const axis = to.clone().sub(from).normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  mid.addScaledVector(
    pole,
    Math.sqrt(Math.max(0.002, length * length - mid.distanceToSquared(from))),
  );
  segment(a, from, mid);
  segment(b, mid, to);
}

function mix(p: number, start: number, end: number) {
  const x = T.MathUtils.clamp((p - start) / (end - start), 0, 1);
  return x * x * (3 - 2 * x);
}
function track(p: number, keys: [number, ...P][]) {
  const i = Math.max(
    1,
    keys.findIndex((k) => k[0] >= p),
  );
  const [a, x, y, z] = keys[i - 1],
    [b, xx, yy, zz] = keys[i];
  const w = (p - a) / (b - a);
  return v(x + (xx - x) * w, y + (yy - y) * w, z + (zz - z) * w);
}

export class Athlete extends T.Group {
  private skin: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
  private body: ReturnType<typeof body>;
  private limbs: ReturnType<typeof limb>[];
  private bat?: T.Bone;
  readonly throwHand: T.Bone;
  constructor(
    teamId: number,
    jersey: number,
    private role: Role,
  ) {
    super();
    const b = new KitBuilder(role === 'fielder' || role === 'runner'),
      o = role === 'runner' || role === 'batter';
    this.body = body(b, teamId, o);
    this.limbs = [limb(b, teamId, -1, o), limb(b, teamId, 1, o)];
    this.throwHand = this.limbs[0].hand;
    if (role === 'batter') this.bat = makeBat(b);
    this.skin = b.build(lettering(teamId, jersey));
    this.add(this.skin);
    this.pose(0, 'idle', 0);
  }
  dispose() {
    this.skin.geometry.dispose();
    this.skin.material.map?.dispose();
    this.skin.material.dispose();
    this.skin.skeleton.dispose();
  }
  pose(time: number, action: Action, progress: number, targetHeight = 0.93, targetX = 0) {
    const p = T.MathUtils.clamp(progress, 0, 1);
    const { shirt, head, hips } = this.body;
    const bob = Math.sin(time * 3);
    const sprint = action === 'run';
    const stride = time * 15;
    const moving = action === 'throw' || action === 'pitch';
    const catcher = action === 'catch';
    const throwing = action === 'throw';
    const batting = !!this.bat && !sprint;
    const hands = [v(), v()],
      feet = [v(), v()];
    const shoeYaws = [0, 0];
    const hip = v(0, 0.95, 0);
    let yaw = 0,
      hipYaw = 0,
      headYaw = 0,
      bend = 0.16,
      tilt = 0;
    if (this.bat) this.bat.scale.setScalar(sprint ? 0.0001 : 1);
    if (batting && this.bat) {
      const s = action === 'swing' ? p : 0;
      const load = mix(s, 0, 0.21),
        sweep = mix(s, 0.21, 0.69),
        end = mix(s, 0.53, 1);
      const drop = T.MathUtils.clamp(0.99 - targetHeight, -0.6, 0.64);
      const reach = T.MathUtils.clamp(targetX, -0.53, 0.53);
      const extension = mix(s, 0.22, 0.45) * (1 - mix(s, 0.56, 0.85));
      hip.set(
        0.005,
        0.844 + 0.008 * bob - 0.045 * load + 0.065 * sweep - 0.09 * drop * extension,
        0.024 + 0.07 * load - 0.235 * sweep,
      );
      hip.x += extension * reach * 0.39;
      hipYaw = 2.08 - 0.22 * load + 1.23 * sweep;
      yaw = 3.15 - 0.46 * load + 0.67 * sweep + 0.37 * end;
      headYaw = 1.82 + 0.82 * sweep;
      bend = 0.095 + extension * drop * 0.38;
      tilt = -0.07 - 0.15 * sweep;
      feet[0].set(-0.223, 0.092 + 0.05 * sweep, 0.356 - 0.124 * sweep);
      feet[1].set(
        0.24,
        0.092 + 0.099 * Math.sin(pi * mix(s, 0, 0.4)),
        -0.34 - 0.15 * mix(s, 0.2, 0.42),
      );
      shoeYaws[0] = 1.14 + 1.07 * sweep;
      shoeYaws[1] = 1.93 + 0.66 * sweep;
      const grip = track(s, [
        [0, -0.295, 1.485 + 0.019 * bob, 0.032],
        [0.18, -0.245, 1.484, 0.228],
        [0.26, 0.066, 1.413, 0.355],
        [0.32, 0.378, 1.343, 0.264],
        [0.415, 0.473, 1.166, 0.045],
        [0.5, 0.385, 1.056, -0.206],
        [0.59, 0.252, 1.173, -0.43],
        [0.74, -0.18, 1.48, -0.47],
        [1, -0.268, 1.58, -0.235],
      ]);
      // The grip adjusts with the strike location. At contact the line of the
      // bat passes through the target, including the corners of the zone.
      grip.y -= extension * drop * 0.61;
      grip.x += extension * reach * (reach > 0 ? 0.83 : 0.61);
      const axis = track(s, [
        [0, -0.446 + 0.025 * bob, 0.89, 0.21],
        [0.15, -0.518, 0.963, 0.33],
        [0.31, -0.06, 0.52, 0.86],
        [0.42, 0.49, 0.023, 0.83],
        [0.5, 0.97 + reach - grip.x, targetHeight - grip.y, 0.206],
        [0.585, 0.38, 0.14, -0.898],
        [0.78, -0.794, 0.54, -0.072],
        [1, 0.11, 0.808, 0.596],
      ]).normalize();
      this.bat.position.copy(grip);
      this.bat.quaternion.setFromUnitVectors(up, axis);
      hands[0].copy(grip).addScaledVector(axis, 0.047);
      hands[1].copy(grip).addScaledVector(axis, -0.047);
    } else if (sprint) {
      const swing = Math.sin(stride);
      hip.y = 0.902 + 0.054 * Math.abs(swing);
      yaw = 0.33 * swing;
      hipYaw = -0.19 * swing;
      bend = 0.29;
      for (let i = 0; i < 2; i++) {
        const sign = i * 2 - 1;
        const lift = Math.max(0, sign * Math.cos(stride));
        feet[i].set(sign * 0.108, 0.092 + lift * 0.47, sign * 0.44 * swing - 0.12 * lift);
        hands[i].set(
          sign * (0.26 + 0.08 * sign * swing),
          1.055 - 0.178 * sign * swing,
          0.2 - 0.41 * sign * swing,
        );
      }
    } else if (moving || (this.role === 'pitcher' && !catcher)) {
      const t = moving ? p : 0;
      const coil = mix(t, 0.1, 0.33) * (1 - mix(t, 0.36, 0.66)),
        push = mix(t, 0.42, 0.74);
      yaw = -1.15 * coil + 0.63 * push;
      hipYaw = -0.94 * coil + 0.42 * push;
      const follow = mix(t, 0.65, 0.92);
      hip.set(
        -0.15 * coil + 0.083 * push,
        0.96 + 0.059 * coil - 0.111 * push,
        0.46 * push + 0.124 * follow,
      );
      bend = 0.09 + 0.62 * follow;
      tilt = -0.116 * push;
      feet[0].set(-0.176, 0.092 + 0.343 * follow, -0.076);
      feet[1].set(
        0.18 - 0.18 * coil,
        0.092 + (throwing ? 0.16 : 0.51) * coil,
        0.008 + 0.389 * coil + 0.854 * mix(t, 0.35, 0.63),
      );
      shoeYaws[0] = -0.23 - 0.8 * coil;
      hands[0] = track(t, [
        [0, -0.053, 1.28 + 0.01 * bob, 0.3],
        [0.34, -0.33, 1.512, 0.07],
        [0.52, -0.595, 1.044, -0.29],
        [0.59, -0.758, 1.46, -0.203],
        [0.65, -0.54, 1.954, 0.098],
        [0.7, -0.44, 1.81, 0.55],
        [0.77, -0.19, 1.23, 1.094],
        [0.91, 0.357, 0.738, 0.997],
        [1, 0.405, 0.928, 0.866],
      ]);
      hands[1] = track(t, [
        [0, 0.04, 1.31 + 0.01 * bob, 0.386],
        [0.34, -0.26, 1.548, 0.16],
        [0.53, 0.13, 1.45, 0.726],
        [0.69, 0.32, 1.145, 0.58],
        [1, 0.374, 1.065, 0.89],
      ]);
    } else {
      const reach = catcher ? Math.sin(p * pi) : 0;
      bend = 0.41 + 0.39 * reach;
      feet[0].set(-0.32, 0.092, 0);
      feet[1].set(0.32, 0.092, 0);
      hip.y = 0.833 + 0.012 * bob - 0.21 * reach;
      hands[0].set(-0.256, 0.813 - 0.29 * reach, 0.455);
      hands[1].set(0.176 - 0.13 * reach, 0.733 - 0.532 * reach, 0.628);
    }
    hips.position.copy(hip);
    hips.rotation.y = hipYaw;
    shirt.position.copy(hip);
    shirt.rotation.set(bend, yaw, tilt, 'YXZ');
    head.position.copy(v(0, 0.665, 0).applyQuaternion(shirt.quaternion)).add(hip);
    head.rotation.set(0.064 + 0.21 * bend, headYaw, tilt * 0.42, 'YXZ');
    for (let i = 0; i < 2; i++) {
      const sign = i * 2 - 1;
      const { upper, fore, hand, thigh, shin, shoe } = this.limbs[i];
      const shoulder = v(sign * 0.202, 0.407, 0)
        .applyQuaternion(shirt.quaternion)
        .add(hip);
      const socket = v(sign * 0.096, -0.035, 0)
        .applyQuaternion(hips.quaternion)
        .add(hip);
      hand.position.copy(hands[i]);
      shoe.position.copy(feet[i]);
      shoe.rotation.set(
        sprint ? Math.max(0, sign * Math.cos(stride)) * 1.03 : 0,
        shoeYaws[i],
        0,
        'YXZ',
      );
      chain(
        thigh,
        shin,
        socket,
        feet[i],
        batting ? v(1, 0, -sign * 0.32) : v(sign * 0.22, 0, 1),
        0.425,
      );
      const elbow = batting
        ? i
          ? v(-1, -0.34, 0.46).lerp(v(-0.35, -0.71, -1), mix(action === 'swing' ? p : 0, 0.2, 0.38))
          : v(0.15, -0.23, -1)
        : v(sign * 0.42, -0.73, -1);
      chain(upper, fore, shoulder, hands[i], elbow, 0.313);
    }
  }
}
