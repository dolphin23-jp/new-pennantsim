import type { Player } from './engine';
import { clubBranding } from './data/clubs';
import * as T from 'three';

type Role = 'catcher' | 'batter' | 'pitcher' | 'fielder' | 'runner';
type Action = 'ready' | 'slide' | 'idle' | 'swing' | 'pitch' | 'run' | 'throw' | 'catch';
type P = [number, number, number];
type Ring = [height: number, radius: number, depth?: number, offsetX?: number, offsetZ?: number];
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const up = v(0, 1, 0);
const pi = Math.PI;
const ink = 0x101931,
  white = 0xf7faff,
  skin = 0xffb681,
  hair = 0x231a25;
// The original six kits used separate shades for stadium lighting.
const kit = [
  0x094be9,
  0xe51938,
  0xf76613,
  0x7435d6,
  0x008379,
  0xffae0d,
  ...clubBranding.slice(6).map(({ color }) => parseInt(color.slice(1), 16)),
];
const shade = [
  0x0a2676, 0x861127, 0x962c04, 0x362060, 0x003634, 0xa15c0c, 0x0a305c, 0x661032, 0x602955,
  0x0a4629, 0x004060, 0x20275d,
];
// Nameplates follow the player through transfers and jersey changes.
// prettier-ignore
const surnames: Record<string, string> = {
  安達: 'ADACHI', 相田: 'AIDA', 相原: 'AIHARA', 相沢: 'AIZAWA', 赤木: 'AKAGI',
  赤松: 'AKAMATSU', 明石: 'AKASHI', 安芸: 'AKI', 秋津: 'AKITSU', 秋山: 'AKIYAMA',
  天城: 'AMAGI', 天野: 'AMANO', 安藤: 'ANDO', 安西: 'ANZAI', 青葉: 'AOBA',
  蒼井: 'AOI', 青野: 'AONO', 荒井: 'ARAI', 新井: 'ARAI', 荒川: 'ARAKAWA',
  有馬: 'ARIMA', 浅井: 'ASAI', 朝霞: 'ASAKA', 朝倉: 'ASAKURA', 東: 'AZUMA',
  堂島: 'DOJIMA', 堂本: 'DOMOTO', 海老原: 'EBIHARA', 遠藤: 'ENDO', 江藤: 'ETO',
  藤井: 'FUJII', 藤川: 'FUJIKAWA', 藤森: 'FUJIMORI', 藤本: 'FUJIMOTO', 藤村: 'FUJIMURA',
  藤岡: 'FUJIOKA', 藤崎: 'FUJISAKI', 藤原: 'FUJIWARA', 深谷: 'FUKAYA', 福田: 'FUKUDA',
  福島: 'FUKUSHIMA', 古沢: 'FURUSAWA', 古谷: 'FURUYA', 後藤: 'GOTO', 浜田: 'HAMADA',
  花田: 'HANADA', 半田: 'HANDA', 長谷: 'HASE', 長谷川: 'HASEGAWA', 橋本: 'HASHIMOTO',
  畠山: 'HATAKEYAMA', 早川: 'HAYAKAWA', 早坂: 'HAYASAKA', 樋口: 'HIGUCHI', 氷室: 'HIMURO',
  日野: 'HINO', 平井: 'HIRAI', 平泉: 'HIRAIZUMI', 平山: 'HIRAYAMA', 広崎: 'HIROSAKI',
  本田: 'HONDA', 星川: 'HOSHIKAWA', 星野: 'HOSHINO', 兵頭: 'HYODO', 市原: 'ICHIHARA',
  一ノ瀬: 'ICHINOSE', 井田: 'IDA', 井口: 'IGUCHI', 伊原: 'IHARA', 飯島: 'IIJIMA',
  池田: 'IKEDA', 今出: 'IMADE', 今井: 'IMAI', 今村: 'IMAMURA', 稲葉: 'INABA',
  稲垣: 'INAGAKI', 石原: 'ISHIHARA', 石井: 'ISHII', 石川: 'ISHIKAWA', 石崎: 'ISHIZAKI',
  伊東: 'ITO', 伊藤: 'ITO', 岩田: 'IWATA', 岩槻: 'IWATSUKI', 泉: 'IZUMI',
  泉田: 'IZUMIDA', 甲斐: 'KAI', 梶原: 'KAJIWARA', 鎌田: 'KAMATA', 神谷: 'KAMIYA',
  神山: 'KAMIYAMA', 鴨川: 'KAMOGAWA', 神田: 'KANDA', 金田: 'KANEDA', 神崎: 'KANZAKI',
  葛西: 'KASAI', 柏木: 'KASHIWAGI', 片平: 'KATAHIRA', 片岡: 'KATAOKA', 片瀬: 'KATASE',
  片山: 'KATAYAMA', 加藤: 'KATO', 桂: 'KATSURA', 川口: 'KAWAGUCHI', 川村: 'KAWAMURA',
  川崎: 'KAWASAKI', 風間: 'KAZAMA', 木場: 'KIBA', 木戸: 'KIDO', 木下: 'KINOSHITA',
  桐山: 'KIRIYAMA', 岸本: 'KISHIMOTO', 北原: 'KITAHARA', 北島: 'KITAJIMA', 北村: 'KITAMURA',
  北山: 'KITAYAMA', 小早川: 'KOBAYAKAWA', 小林: 'KOBAYASHI', 小松: 'KOMATSU', 小宮: 'KOMIYA',
  小森: 'KOMORI', 河本: 'KOMOTO', 越野: 'KOSHINO', 久保: 'KUBO', 工藤: 'KUDO',
  久我: 'KUGA', 九条: 'KUJO', 熊谷: 'KUMAGAI', 黒田: 'KURODA', 黒川: 'KUROKAWA',
  黒瀬: 'KUROSE', 桑田: 'KUWATA', 前川: 'MAEKAWA', 牧田: 'MAKITA', 真鍋: 'MANABE',
  丸山: 'MARUYAMA', 益田: 'MASUDA', 松田: 'MATSUDA', 松戸: 'MATSUDO', 松岡: 'MATSUOKA',
  三原: 'MIHARA', 三上: 'MIKAMI', 南: 'MINAMI', 湊: 'MINATO', 三沢: 'MISAWA',
  三浦: 'MIURA', 宮川: 'MIYAGAWA', 宮原: 'MIYAHARA', 宮島: 'MIYAJIMA', 宮本: 'MIYAMOTO',
  宮坂: 'MIYASAKA', 水野: 'MIZUNO', 水島: 'MIZUSHIMA', 水谷: 'MIZUTANI', 望月: 'MOCHIZUKI',
  森本: 'MORIMOTO', 森野: 'MORINO', 森信: 'MORINOBU', 森岡: 'MORIOKA', 森下: 'MORISHITA',
  森田: 'MORITA', 向井: 'MUKAI', 村井: 'MURAI', 村上: 'MURAKAMI', 村田: 'MURATA',
  武蔵: 'MUSASHI', 長岡: 'NAGAOKA', 長瀬: 'NAGASE', 長島: 'NAGASHIMA', 中島: 'NAKAJIMA',
  中西: 'NAKANISHI', 中田: 'NAKATA', 中山: 'NAKAYAMA', 中里: 'NAKAZATO', 成田: 'NARITA',
  鳴海: 'NARUMI', 夏目: 'NATSUME', 根本: 'NEMOTO', 新座: 'NIIZA', 西川: 'NISHIKAWA',
  西野: 'NISHINO', 西尾: 'NISHIO', 西岡: 'NISHIOKA', 西山: 'NISHIYAMA', 西沢: 'NISHIZAWA',
  新田: 'NITTA', 丹羽: 'NIWA', 野上: 'NOGAMI', 大林: 'OBAYASHI', 小田: 'ODA',
  大原: 'OHARA', 大石: 'OISHI', 岡崎: 'OKAZAKI', 大熊: 'OKUMA', 奥村: 'OKUMURA',
  奥山: 'OKUYAMA', 小野寺: 'ONODERA', 尾道: 'ONOMICHI', 大崎: 'OSAKI', 大沢: 'OSAWA',
  太田: 'OTA', 大塚: 'OTSUKA', 大浦: 'OURA', 尾崎: 'OZAKI', 六甲: 'ROKKO',
  斎藤: 'SAITO', 坂井: 'SAKAI', 酒井: 'SAKAI', 榊原: 'SAKAKIBARA', 坂本: 'SAKAMOTO',
  佐倉: 'SAKURA', 桜庭: 'SAKURABA', 真田: 'SANADA', 三条: 'SANJO', 笹川: 'SASAGAWA',
  佐々木: 'SASAKI', 佐藤: 'SATO', 沢村: 'SAWAMURA', 瀬川: 'SEGAWA', 関口: 'SEKIGUCHI',
  世良: 'SERA', 瀬戸: 'SETO', 柴田: 'SHIBATA', 島崎: 'SHIMAZAKI', 篠田: 'SHINODA',
  潮見: 'SHIOMI', 塩谷: 'SHIOTANI', 白井: 'SHIRAI', 白石: 'SHIRAISHI', 白川: 'SHIRAKAWA',
  庄司: 'SHOJI', 菅原: 'SUGAWARA', 杉本: 'SUGIMOTO', 須磨: 'SUMA', 住吉: 'SUMIYOSHI',
  鈴木: 'SUZUKI', 橘: 'TACHIBANA', 立花: 'TACHIBANA', 多田: 'TADA', 田島: 'TAJIMA',
  高橋: 'TAKAHASHI', 高倉: 'TAKAKURA', 高峰: 'TAKAMINE', 高宮: 'TAKAMIYA', 高梨: 'TAKANASHI',
  鷹野: 'TAKANO', 高島: 'TAKASHIMA', 高柳: 'TAKAYANAGI', 武田: 'TAKEDA', 竹田: 'TAKEDA',
  滝川: 'TAKIGAWA', 滝口: 'TAKIGUCHI', 滝沢: 'TAKIZAWA', 谷口: 'TANIGUCHI', 立石: 'TATEISHI',
  館山: 'TATEYAMA', 辰巳: 'TATSUMI', 寺田: 'TERADA', 寺町: 'TERAMACHI', 寺本: 'TERAMOTO',
  鳥羽: 'TOBA', 富永: 'TOMINAGA', 富田: 'TOMITA', 遠山: 'TOYAMA', 辻: 'TSUJI',
  辻本: 'TSUJIMOTO', 塚本: 'TSUKAMOTO', 月岡: 'TSUKIOKA', 築山: 'TSUKIYAMA', 鶴田: 'TSURUTA',
  内田: 'UCHIDA', 内山: 'UCHIYAMA', 上田: 'UEDA', 植木: 'UEKI', 植村: 'UEMURA',
  海野: 'UMINO', 浦田: 'URATA', 内海: 'UTSUMI', 渡部: 'WATANABE', 渡辺: 'WATANABE',
  八木: 'YAGI', 矢島: 'YAJIMA', 山岸: 'YAMAGISHI', 山本: 'YAMAMOTO', 八坂: 'YASAKA',
  安田: 'YASUDA', 安井: 'YASUI', 横田: 'YOKOTA', 米田: 'YONEDA', 吉井: 'YOSHII',
  吉川: 'YOSHIKAWA', 吉村: 'YOSHIMURA', 吉野: 'YOSHINO', 吉沢: 'YOSHIZAWA', 雪村: 'YUKIMURA',
};
export function shirtName(fullName: string) {
  const surname = fullName.split(' ')[0];
  return surnames[surname] ?? surname;
}
const clubs = clubBranding.map(({ code }) => code);

// The shirt wraps around the top half of this atlas. Leave a white
// swatch for the other surfaces, which use per-vertex colours.
function lettering(team: number, jersey: number, name: string) {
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

function body(b: KitBuilder, team: number, batting: boolean, receiving: boolean) {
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
  if (b.distant) {
    // Keep eyes visible during a close play even on the lighter infield rig.
    for (const side of [-1, 1])
      b.shape(
        head,
        ink,
        [
          [-0.027, 0],
          [0, 0.016, 0.016],
          [0.026, 0],
        ],
        6,
        [side * 0.051, -0.038, 0.133],
        [0, side * 0.425, side * 0.25],
      );
  }
  if (receiving) {
    catcherGear(b, shirt, head, blue);
    return { shirt, head, hips };
  }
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
// The mask, padded bib and knee guards are skinned into the same draw call.
function catcherGear(b: KitBuilder, shirt: T.Bone, head: T.Bone, teamColor: number) {
  const navy = 0x162847,
    piping = 0x31466a,
    steel = 0x8b99ab;
  b.shape(
    shirt,
    ink,
    [
      [-0.008, 0],
      [0, 0.138, 0.066, 0, 0.124],
      [0.09, 0.167, 0.081, 0, 0.113],
      [0.337, 0.227, 0.128, 0, 0.082],
      [0.44, 0.242, 0.125, 0, 0.054],
      [0.492, 0.164, 0.093, 0, 0.056],
      [0.51, 0],
    ],
    16,
  );
  for (let i = 0; i < 5; i++) {
    b.rounded(
      shirt,
      i % 2 ? 0x1e3459 : navy,
      [0, 0.055 + i * 0.08, 0.177],
      [0.149 + i * 0.015, 0.047, 0.047],
    );
  }
  for (const side of [-1, 1]) {
    b.rounded(
      shirt,
      navy,
      [side * 0.184, 0.452, 0.038],
      [0.106, 0.065, 0.154],
      [0, 0, -side * 0.39],
    );
    b.rounded(
      shirt,
      teamColor,
      [side * 0.159, 0.461, 0.104],
      [0.066, 0.023, 0.087],
      [0, 0, -side * 0.39],
    );
    b.rounded(head, navy, [side * 0.139, -0.039, 0], [0.052, 0.098, 0.117]);
    b.rounded(head, teamColor, [side * 0.179, -0.037, 0], [0.011, 0.053, 0.058]);
  }
  b.shape(
    head,
    navy,
    [
      [-0.006, 0.174, 0.201],
      [0.124, 0.162, 0.181],
      [0.195, 0.116, 0.125],
      [0.226, 0],
    ],
    20,
    [0, 0, -0.012],
  );
  b.rounded(head, piping, [0, 0.01, 0.087], [0.192, 0.026, 0.14]);
  b.rounded(head, ink, [0, -0.166, 0.114], [0.115, 0.052, 0.087]);
  b.rounded(head, navy, [0, -0.238, 0.127], [0.078, 0.067, 0.036]);
  // Three bent crossbars leave a clear eye opening above the cheek pads.
  const bar = (a: P, z: P) => {
    const start = v(...a),
      end = v(...z),
      axis = end.clone().sub(start);
    const rot = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(up, axis.clone().normalize()),
    );
    b.shape(
      head,
      steel,
      [
        [-0.006, 0.008],
        [axis.length() + 0.006, 0.008],
      ],
      6,
      a,
      [rot.x, rot.y, rot.z],
    );
  };
  for (const y of [0.008, -0.091, -0.151]) {
    bar([-0.108, y, 0.213], [0.108, y, 0.213]);
    for (const s of [-1, 1]) bar([s * 0.108, y, 0.213], [s * 0.164, y, 0.062]);
  }
  for (const s of [-1, 1]) {
    bar([s * 0.117, 0.027, 0.178], [s * 0.102, -0.174, 0.207]);
    bar([s * 0.043, -0.091, 0.212], [s * 0.043, -0.174, 0.202]);
  }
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

// Local extrema stop, but a hand driving through the release or a bat
// sweeping through contact keeps its velocity. Harmonic tangents prevent
// overshoot at foot plants, even on a nonuniform animation timeline.
type Key = [time: number, ...P];
function track(p: number, keys: Key[]) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < p) i++;
  const a = keys[i - 1],
    b = keys[i],
    span = b[0] - a[0];
  const u = (p - a[0]) / span,
    v1 = 1 - u;
  const slope = (a: Key, b: Key, d: number) => (b[d] - a[d]) / (b[0] - a[0]);
  const tangent = (x: number, y: number) => (x * y <= 0 ? 0 : (2 * x * y) / (x + y));
  const coordinate = (d: number) => {
    const delta = slope(a, b, d);
    const left = i === 1 ? 0 : tangent(slope(keys[i - 2], a, d), delta);
    const right = i === keys.length - 1 ? 0 : tangent(delta, slope(b, keys[i + 1], d));
    return a[d] + (b[d] - a[d]) * (3 - 2 * u) * u * u + span * u * v1 * (v1 * left - u * right);
  };
  return v(coordinate(1), coordinate(2), coordinate(3));
}

// Model space at pitch progress .7, used by the ball after it leaves the hand.
export const pitchRelease = [-0.43, 1.81, 0.99] as const;

const stepCycle: Key[] = [
  // fore-aft position, ankle height, toe pitch
  [0, 0.29, 0.092, 0],
  [0.13, -0.1, 0.092, 0],
  [0.22, -0.39, 0.17, 0.47],
  [0.34, -0.585, 0.389, 1.09],
  [0.47, -0.44, 0.58, 1.38],
  [0.62, -0.086, 0.508, 0.84],
  [0.76, 0.25, 0.378, 0.38],
  [0.91, 0.418, 0.191, 0.035],
  [1, 0.29, 0.092, 0],
];

export class Athlete extends T.Group {
  private skin: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
  private body: ReturnType<typeof body>;
  private limbs: ReturnType<typeof limb>[];
  readonly bat?: T.Bone;
  readonly throwHand: T.Bone;
  private readonly cadence: number;
  constructor(
    teamId: number,
    player: Player | number,
    private role: Role,
    atlas?: T.CanvasTexture,
  ) {
    super();
    const jersey = typeof player === 'number' ? player : player.number;
    atlas ??= lettering(
      teamId,
      jersey,
      typeof player === 'number' ? clubs[teamId] : shirtName(player.name),
    );
    const b = new KitBuilder(role === 'fielder' || role === 'runner'),
      o = role === 'runner' || role === 'batter';
    this.body = body(b, teamId, o, role === 'catcher');
    this.limbs = [limb(b, teamId, -1, o), limb(b, teamId, 1, o)];
    if (role === 'catcher') {
      this.limbs[1].hand.scale.setScalar(1.14);
      for (const { shin } of this.limbs) {
        b.shape(shin, ink, [
          [-0.22, 0],
          [-0.125, 0.117],
          [0.17, 0.113],
          [0.4, 0.093],
          [0.83, 0.069],
          [0.85, 0],
        ]);
        b.shape(shin, 0x32496b, [
          [0.19, 0.116],
          [0.236, 0.112],
          [0.242, 0.093],
        ]);
        b.shape(shin, kit[teamId], [
          [0.68, 0.082],
          [0.716, 0.079],
        ]);
      }
    }
    this.throwHand = this.limbs[0].hand;
    this.cadence = ((teamId * 13 + jersey * 7) % 19) / 19;
    if (role === 'batter') this.bat = makeBat(b);
    this.skin = b.build(atlas);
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
    const bob = Math.sin(time * 3 + this.cadence * 2 * pi);
    const sprint = action === 'run';
    const sliding = action === 'slide';
    const catcher = action === 'catch';
    const throwing = action === 'throw';
    const pitching = action === 'pitch' || (this.role === 'pitcher' && action === 'idle');
    const batting = !!this.bat && !sprint && !sliding;
    const hands = [v(), v()],
      feet = [v(), v()];
    const shoeYaws = [0, 0],
      shoePitch = [0, 0];
    const elbows = [v(-0.42, -0.73, -1), v(0.42, -0.73, -1)];
    const knees = [v(-0.22, 0, 1), v(0.22, 0, 1)];
    const hip = v(0, 0.95, 0);
    let yaw = 0,
      hipYaw = 0,
      headYaw = 0,
      bend = 0.16,
      tilt = 0,
      gaze = 0.1;
    let glove = 0;
    if (this.bat) this.bat.scale.setScalar(batting ? 1 : 0.0001);
    if (this.role === 'catcher' && (action === 'idle' || catcher)) {
      const reach = catcher ? mix(p, 0.03, 0.6) * (1 - mix(p, 0.66, 1)) : 0;
      const sideways = T.MathUtils.clamp(targetX, -0.38, 0.38) * reach;
      const lift = (T.MathUtils.clamp(targetHeight, 0.36, 1.35) - 0.844) * reach;
      const rise = Math.max(lift, 0) * 0.62;
      hip.set(0.32 * sideways, 0.427 + 0.009 * bob + rise, -0.051);
      bend = 0.35 - 0.35 * lift;
      tilt = -sideways * 0.65;
      headYaw = 0.23 * sideways;
      gaze = -0.05 - 0.35 * lift;
      for (let i = 0; i < 2; i++) {
        const sign = i * 2 - 1;
        feet[i].set(sign * 0.294, 0.092, 0.091);
        shoeYaws[i] = sign * 0.49;
        knees[i].set(sign * 0.8, 0.2, 1);
      }
      // Hide the throwing hand behind the right leg.
      hands[0].set(-0.185, 0.378 + rise, -0.131);
      elbows[0].set(-1, 0, -0.25);
      hands[1].set(
        0.057 + sideways,
        0.844 + lift + 0.014 * bob,
        0.619 - 0.13 * Math.abs(lift) - 0.068 * Math.abs(sideways),
      );
      elbows[1].set(0.42, -1, -0.1);
      glove = -0.061 - 0.71 * lift;
    } else if (batting && this.bat) {
      const s = action === 'swing' ? p : 0;
      const ready = action === 'swing' ? 1 : action === 'ready' ? p : 0;
      const load = mix(ready, 0.04, 0.77),
        stride = mix(ready, 0.67, 1);
      // The front leg lands before the pelvis opens. The shoulders trail
      // the hips, then the wrists turn the barrel through the strike zone.
      const plant = mix(s, 0, 0.19),
        shift = mix(s, 0.015, 0.52);
      const pelvis = mix(s, 0.045, 0.57),
        turn = mix(s, 0.16, 0.68),
        finish = mix(s, 0.54, 0.97);
      const drop = T.MathUtils.clamp(0.99 - targetHeight, -0.6, 0.72);
      const reach = T.MathUtils.clamp(targetX, -0.54, 0.54);
      const extension = mix(s, 0.16, 0.46) * (1 - mix(s, 0.53, 0.84));
      const hold = 1 - load;
      hip.set(
        0.005 - 0.048 * load + 0.049 * shift + extension * reach * 0.37,
        0.844 +
          0.008 * bob * hold -
          0.026 * load -
          0.022 * plant +
          0.054 * shift -
          0.13 * Math.max(0, drop) * extension,
        0.024 + 0.146 * load - 0.059 * stride - 0.258 * shift - 0.031 * finish,
      );
      hipYaw = 2.08 - 0.57 * load + 1.52 * pelvis + 0.15 * finish;
      yaw = 3.03 - 1.45 * load + 1.59 * turn + 0.49 * finish;
      headYaw = 2.05 + 0.31 * load - 0.58 * extension + 0.83 * turn;
      bend =
        0.102 + 0.115 * load - 0.132 * turn + extension * (drop * 0.4 + 0.92 * Math.max(0, reach));
      tilt =
        -0.059 +
        0.121 * load -
        0.252 * turn -
        0.126 * extension * drop +
        extension * Math.max(0, reach) * 0.52;
      gaze = 0.097 + extension * (0.28 + drop * 0.63) - 0.095 * finish;
      const heel = mix(s, 0.19, 0.59);
      // Rotate the trail shoe about its toe instead of its ankle.
      shoePitch[0] = 0.65 * heel;
      shoeYaws[0] = 1.14 + 1.17 * heel;
      feet[0].set(
        -0.043 - 0.196 * Math.sin(shoeYaws[0]) * Math.cos(shoePitch[0]),
        0.092 + 0.096 * heel,
        0.372 - 0.196 * Math.cos(shoeYaws[0]) * Math.cos(shoePitch[0]),
      );
      const kick = load * (1 - plant);
      feet[1].set(
        0.24 - 0.138 * kick + 0.045 * reach * plant,
        0.092 + 0.204 * kick - 0.09 * stride * (1 - plant),
        -0.34 + 0.25 * load - 0.226 * stride - 0.142 * plant,
      );
      shoePitch[1] = kick * 0.52;
      shoeYaws[1] = 1.93 - 0.32 * kick + 0.77 * plant;
      knees[0].set(1, 0, 0.22).lerp(v(0.58, 0, -1), heel);
      knees[1].set(1, 0, -0.41).lerp(v(0.54, 0, -1), plant);
      const grip = track(s, [
        [0, -0.295 + 0.477 * load, 1.485 + 0.013 * bob * hold + 0.018 * load, 0.032 + 0.33 * load],
        [0.21, 0.305, 1.42, 0.344],
        [0.32, 0.42, 1.288, 0.235],
        [0.415, 0.46, 1.13, 0.047],
        [0.5, 0.409, 1.056, -0.175],
        [0.57, 0.298, 1.126, -0.407],
        [0.7, -0.047, 1.343, -0.556],
        [0.88, -0.34, 1.601, -0.355],
        [1, -0.359, 1.544, -0.23],
      ]);
      // As the toe comes up, keep the hands behind the helmet.
      grip.z += 0.16 * Math.sin(load * pi) * (1 - plant);
      grip.y -= extension * drop * 0.635;
      grip.x += extension * reach * (reach > 0 ? 0.78 : 0.61);
      const axis = track(s, [
        [
          0,
          -0.446 + 0.091 * load + 0.046 * bob * hold,
          0.89 + 0.02 * load,
          0.21 + 0.17 * load - 0.08 * bob * hold,
        ],
        [0.18, -0.182, 0.718, 0.763],
        [0.31, 0.084, 0.296, 0.932],
        [0.416, 0.629, 0.015, 0.745],
        [0.5, 0.97 + reach - grip.x, targetHeight - grip.y, 0.175],
        [0.576, 0.603, 0.027, -0.817],
        [0.69, -0.312, 0.462, -0.817],
        [0.842, -0.766, 0.512, 0.412],
        [1, -0.27, 0.334, 0.905],
      ]).normalize();
      this.bat.position.copy(grip);
      this.bat.quaternion.setFromUnitVectors(up, axis);
      hands[0].copy(grip).addScaledVector(axis, 0.047);
      hands[1].copy(grip).addScaledVector(axis, -0.047);
      elbows[0]
        .set(0.12, -0.36, -1)
        .lerp(v(-0.55, -0.42, 1), load)
        .lerp(v(-0.6, -1, 0.18), turn);
      elbows[1]
        .set(-1, -0.34, 0.46)
        .lerp(v(0.07, -0.88, -1), load)
        .lerp(v(-0.5, -0.46, -1), turn);
    } else if (sprint) {
      // Opposite arms and legs advance together. Plant, toe-off, heel
      // recovery and knee drive occupy different fractions of a stride.
      const phase = (time * (2.33 + 0.12 * this.cadence) + this.cadence) % 1;
      const rotation = Math.cos((phase + 0.073) * 2 * pi);
      hip.y = 0.881 - 0.043 * Math.cos((phase - 0.065) * 4 * pi);
      hip.x = 0.024 * rotation;
      yaw = -0.335 * rotation;
      hipYaw = 0.212 * rotation;
      bend = 0.284 - 0.04 * Math.sin(4 * pi * phase);
      tilt = 0.065 * rotation;
      headYaw = 0.065 * rotation;
      gaze = 0.026;
      for (let i = 0; i < 2; i++) {
        const sign = i * 2 - 1;
        const step = (phase + 0.5 * i) % 1;
        const foot = track(step, stepCycle);
        feet[i].set(sign * 0.109, foot.y, foot.x);
        shoePitch[i] = foot.z;
        const drive = -Math.cos((step + 0.071) * 2 * pi);
        hands[i].set(sign * (0.238 - 0.08 * drive), 1.117 + 0.303 * drive, 0.265 + 0.374 * drive);
        elbows[i].set(sign * 0.31, -1, -1);
      }
      glove = 0.9;
    } else if (sliding) {
      // A figure-four slide puts the lead foot at the actor origin to keep
      // the visual arrival at the bag in sync with the simulated tag.
      const sit = mix(p, 0, 0.59),
        settle = mix(p, 0.5, 1);
      hip.set(0.086 * sit, 0.866 - 0.71 * sit + 0.041 * Math.sin(pi * settle), -0.787 * sit);
      yaw = 0.36 * sit;
      hipYaw = 0.31 * sit;
      bend = 0.26 - 1.09 * sit + 0.32 * settle;
      tilt = -0.18 * sit;
      gaze = 0.14 + 0.21 * sit;
      feet[0].set(
        -0.1 + 0.1 * sit,
        0.145 + 0.216 * Math.sin(pi * mix(p, 0, 0.64)),
        0.235 * (1 - sit),
      );
      feet[1].set(0.105 + 0.312 * sit, 0.137 + 0.068 * (1 - sit), -0.384 - 0.171 * sit);
      knees[0].set(-0.19, 1, 0.33);
      knees[1].set(1, 1, 0.37);
      shoePitch[0] = -0.93 * sit;
      shoePitch[1] = 0.43 - 0.79 * sit;
      shoeYaws[1] = -0.86 * sit;
      hands[0].set(-0.241 - 0.344 * sit, 1.074 - 0.49 * sit + 0.17 * settle, 0.094 - 0.821 * sit);
      hands[1].set(0.259 + 0.313 * sit, 1.35 - 1.23 * sit, 0.519 - 1.579 * sit);
      elbows[0].set(-0.26, -0.64, -1);
      elbows[1].set(0.61, -0.13, -1);
    } else if (pitching) {
      const t = action === 'pitch' ? p : 0;
      const gather = mix(t, 0.064, 0.32),
        rock = mix(t, 0, 0.14) * (1 - mix(t, 0.17, 0.31));
      const drive = mix(t, 0.335, 0.67),
        open = mix(t, 0.444, 0.692),
        unwind = mix(t, 0.54, 0.755);
      const release = mix(t, 0.63, 0.816),
        follow = mix(t, 0.72, 0.932),
        recover = mix(t, 0.858, 1);
      const rest = 1 - gather;
      hip.set(
        -0.046 * rock - 0.145 * gather + 0.143 * drive - 0.066 * follow,
        0.936 +
          0.008 * bob * rest +
          0.044 * gather -
          0.172 * drive +
          0.035 * release +
          0.041 * recover,
        -0.074 * rock - 0.045 * gather + 0.566 * drive + 0.442 * release + 0.185 * follow,
      );
      hipYaw = -1.26 * gather + 1.59 * open + 0.238 * follow - 0.425 * recover;
      yaw = -1.38 * gather + 2.08 * unwind + 0.275 * follow - 0.673 * recover;
      bend = 0.09 - 0.132 * gather + 0.167 * open + 0.887 * release - 0.587 * recover;
      tilt = 0.12 * gather - 0.334 * unwind + 0.19 * recover;
      headYaw = -0.21 * gather + 0.181 * drive + 0.089 * follow;
      gaze = 0.095 - 0.146 * gather + 0.172 * release;
      feet[0] = track(t, [
        [0, -0.176, 0.092, -0.076],
        [0.4, -0.176, 0.092, -0.076],
        [0.591, -0.163, 0.149, -0.126],
        [0.674, -0.127, 0.272, -0.087],
        [0.759, -0.149, 0.483, 0.061],
        [0.835, -0.409, 0.708, 0.313],
        [0.922, -0.603, 0.401, 0.938],
        [1, -0.374, 0.092, 1.43],
      ]);
      feet[1] = track(t, [
        [0, 0.18, 0.092, 0.008],
        [0.135, 0.191, 0.092, -0.027],
        [0.255, -0.015, 0.518, 0.135],
        [0.336, -0.171, 0.727, 0.239],
        [0.429, -0.103, 0.526, 0.474],
        [0.54, 0.071, 0.233, 0.897],
        [0.614, 0.134, 0.092, 1.125],
        [1, 0.134, 0.092, 1.125],
      ]);
      shoePitch[0] = 1.21 * mix(t, 0.55, 0.794) * (1 - mix(t, 0.87, 1));
      shoePitch[1] = 0.641 * gather * (1 - mix(t, 0.388, 0.59));
      shoeYaws[0] = -0.23 - 1.08 * gather + 0.963 * release;
      shoeYaws[1] = -1.26 * gather + 1.41 * drive;
      knees[0].set(-0.94, 0.09, 1).lerp(v(0.82, -0.4, 0.68), follow);
      knees[1].set(-0.76, 0.21, 1).lerp(v(0.2, 0, 1), drive);
      hands[0] = track(t, [
        [0, -0.053, 1.28 + 0.01 * bob, 0.3],
        [0.16, -0.141, 1.398, 0.214],
        [0.331, -0.387, 1.487, 0.047],
        [0.438, -0.488, 1.058, -0.143],
        [0.533, -0.46, 0.991, -0.331],
        [0.611, -0.452, 1.466, -0.061],
        [0.641, -0.451, 1.595, 0.149],
        [0.674, -0.487, 1.751, 0.548],
        [0.7, ...pitchRelease],
        [0.739, -0.247, 1.205, 1.636],
        [0.804, 0.157, 0.636, 1.582],
        [0.885, 0.425, 0.568, 1.405],
        [1, 0.084, 0.849, 1.244],
      ]);
      hands[1] = track(t, [
        [0, 0.04, 1.31 + 0.01 * bob, 0.386],
        [0.16, -0.065, 1.414, 0.298],
        [0.331, -0.314, 1.522, 0.129],
        [0.458, -0.245, 1.292, 0.514],
        [0.561, -0.14, 1.353, 1.1],
        [0.619, 0.077, 1.305, 1.208],
        [0.699, 0.289, 1.127, 1.004],
        [0.84, 0.375, 0.971, 1.181],
        [1, 0.299, 0.901, 1.531],
      ]);
      glove = -0.9 * mix(t, 0.38, 0.56) + 1.84 * mix(t, 0.58, 0.732);
      elbows[0]
        .lerp(v(-0.96, 0.41, 0.46), mix(t, 0.375, 0.55))
        .lerp(v(-1, 0.13, 1.15), mix(t, 0.536, 0.66))
        .lerp(v(-0.85, 0.62, -0.06), release);
      elbows[1].set(0.61, -1, -0.01).lerp(v(0.24, -0.63, -1), unwind);
    } else if (throwing) {
      // A fielder uses a short shuffle and a compact arm action.
      const load = mix(p, 0, 0.27),
        drive = mix(p, 0.235, 0.58),
        finish = mix(p, 0.52, 0.853),
        recover = mix(p, 0.712, 1);
      hip.set(
        -0.109 * load + 0.137 * drive,
        0.781 + 0.068 * load - 0.046 * finish,
        0.217 * drive + 0.107 * finish,
      );
      hipYaw = -0.65 * load + 1.02 * drive - 0.31 * recover;
      yaw = -0.996 * load + 1.73 * drive - 0.636 * recover;
      bend = 0.31 - 0.208 * load + 0.56 * finish - 0.328 * recover;
      tilt = -0.19 * drive + 0.193 * recover;
      feet[0].set(-0.273, 0.092 + 0.18 * Math.sin(pi * finish), -0.125 + 0.276 * finish);
      feet[1].set(0.24 - 0.084 * drive, 0.092 + 0.109 * Math.sin(pi * load), 0.034 + 0.542 * load);
      hands[0] = track(p, [
        [0, -0.063, 1.041, 0.362],
        [0.15, -0.39, 1.085, -0.067],
        [0.272, -0.591, 1.436, -0.272],
        [0.375, -0.571, 1.752, 0.084],
        [0.48, -0.32, 1.563, 0.78],
        [0.64, 0.17, 0.837, 0.906],
        [0.778, 0.32, 0.63, 0.731],
        [1, -0.173, 0.844, 0.645],
      ]);
      hands[1] = track(p, [
        [0, 0.061, 1.027, 0.427],
        [0.266, 0.065, 1.173, 0.81],
        [0.478, 0.276, 1.082, 0.58],
        [1, 0.243, 0.789, 0.824],
      ]);
      elbows[0].lerp(v(-1, 0.34, 0.296), load).lerp(v(-1, 0.76, -0.43), drive);
      glove = 0.51 * drive;
    } else {
      const extend = catcher ? mix(p, 0, 0.6) * (1 - mix(p, 0.63, 1)) : 0;
      const high = T.MathUtils.clamp((targetHeight - 0.7) / 1.15, 0, 1);
      const low = T.MathUtils.clamp((0.89 - targetHeight) / 0.71, 0, 1);
      const gather = catcher ? mix(p, 0.65, 1) : 0;
      bend = 0.41 + (0.567 * low - 0.502 * high) * extend - 0.21 * gather;
      feet[0].set(-0.32 - 0.085 * extend, 0.092, -0.092 * extend);
      feet[1].set(0.32 + 0.074 * low * extend, 0.092, 0.098 * extend);
      hip.y = 0.833 + 0.012 * bob + (0.136 * high - 0.259 * low) * extend;
      hip.z = -0.03 * low * extend;
      tilt = -0.165 * high * extend;
      gaze = 0.163 + extend * (0.695 * low - 0.811 * high);
      hands[0].set(
        -0.256 + 0.158 * extend + 0.199 * gather,
        0.813 + (0.46 * high - 0.382 * low) * extend + 0.256 * gather,
        0.455 + (0.179 - 0.11 * high) * extend - 0.071 * gather,
      );
      hands[1].set(
        0.176 + (0.144 * high - 0.142 * low) * extend - 0.099 * gather,
        0.733 + (T.MathUtils.clamp(targetHeight, 0.16, 2.016) - 0.733) * extend + 0.339 * gather,
        0.628 - (0.392 * high + 0.075 * low) * extend - 0.201 * gather,
      );
      glove = extend * (low * 2.672 - high * 0.444);
    }
    hips.position.copy(hip);
    hips.rotation.y = hipYaw;
    shirt.position.copy(hip);
    shirt.rotation.set(bend, yaw, tilt, 'YXZ');
    head.position.copy(v(0, 0.665, 0).applyQuaternion(shirt.quaternion)).add(hip);
    head.rotation.set(gaze, headYaw, tilt * 0.42, 'YXZ');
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
      if (batting && this.bat) hand.quaternion.copy(this.bat.quaternion);
      else hand.rotation.set(i === 1 ? glove : 0, 0, 0);
      shoe.position.copy(feet[i]);
      shoe.rotation.set(shoePitch[i], shoeYaws[i], 0, 'YXZ');
      chain(thigh, shin, socket, feet[i], knees[i], 0.425);
      chain(upper, fore, shoulder, hands[i], elbows[i], 0.313);
    }
  }
}
