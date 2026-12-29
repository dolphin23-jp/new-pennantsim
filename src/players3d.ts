import { lettering, lookOf } from './kitArt';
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

// A shared roughness strip follows the atlas bands. Smooth helmet shells
// catch the stadium lights, while cotton and leather scatter them.
const kitFinish = new T.DataTexture(
  new Uint8Array([174, 98, 98, 98, 98, 204, 204, 204, 204].flatMap((x) => [x, x, x, 255])),
  1,
  9,
);
kitFinish.needsUpdate = true;

// Each ring is in its own joint's local space. Rigid weights let all
// moving pieces share one indexed mesh, material, and draw call.
class KitBuilder {
  constructor(
    readonly distant: boolean,
    readonly look: ReturnType<typeof lookOf>,
  ) {}
  private seams: number[][] = [];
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
      rgb = new T.Color(color === skin ? this.look.skin : color === hair ? this.look.hair : color);
    const [first, last] = [rings[0][0], rings[rings.length - 1][0]];
    for (let r = 0; r < rings.length; r++) {
      const [y, x, z = x, cx = 0, cz = 0] = rings[r];
      const start = this.pos.length / 3;
      this.seams.push(
        !x && !z ? Array.from({ length: n + 1 }, (_, i) => start + i) : [start, start + n],
      );
      for (let k = 0; k <= n; k++) {
        const t = (k / n - 0.25) * 2 * pi,
          point = v(cx + Math.sin(t) * x, y, cz + Math.cos(t) * z).applyQuaternion(q);
        const i = this.pos.length / 3;
        this.pos.push(point.x + pos[0], point.y + pos[1], point.z + pos[2]);
        this.joints.push(joint, 0, 0, 0);
        this.weights.push(1, 0, 0, 0);
        // Colour in linear light. Subtle occlusion under the visor and
        // along the hairline stays legible on devices without shadow maps.
        let light = 1;
        if (color === skin && rings.length >= 7 && first < 0 && last < 0.2)
          light = 1 - 0.34 * mix(y, -0.074, 0.008) - 0.16 * mix(-y, 0.092, 0.153);
        this.col.push(rgb.r * light, rgb.g * light, rgb.b * light);
        const fraction = (y - first) / (last - first);
        if (label) {
          const band = label === 'shirt' ? 128 : 0;
          this.uv.push(k / n, (32 + band + 1 + 125 * fraction) / 288);
        } else this.uv.push(0.5, 0.05);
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
    // A ring must duplicate its UV seam, and the poles are split across
    // triangles. Average the coincident normals to remove lighting cracks.
    const normals = geo.getAttribute('normal'),
      sum = v(),
      tmp = v();
    for (const seam of this.seams) {
      sum.set(0, 0, 0);
      for (const i of seam) sum.add(tmp.fromBufferAttribute(normals, i));
      if (!sum.lengthSq()) continue;
      sum.normalize();
      for (const i of seam) normals.setXYZ(i, sum.x, sum.y, sum.z);
    }
    const m = new T.SkinnedMesh(
      geo,
      new T.MeshStandardMaterial({
        vertexColors: true,
        map: atlas,
        roughness: 1,
        roughnessMap: kitFinish,
      }),
    );
    m.add(...this.bones);
    m.bind(new T.Skeleton(this.bones));
    m.castShadow = true;
    m.receiveShadow = !this.distant;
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
      [-0.06, 0.18, 0.144],
      [0.026, 0.176, 0.134],
      [0.064, 0.164, 0.126],
      [0.084, 0],
    ],
    16,
  );
  b.shape(
    hips,
    ink,
    [
      [0.015, 0.174, 0.132],
      [0.02, 0.182, 0.141],
      [0.065, 0.18, 0.137],
      [0.069, 0.172, 0.129],
    ],
    16,
  );
  if (!b.distant) {
    for (const a of [-2.55, -1.1, -0.58, 0.58, 1.1, 2.55, pi]) {
      b.shape(
        hips,
        white,
        [
          [0.01, 0.011, 0.002],
          [0.02, 0.012, 0.009],
          [0.069, 0.012, 0.008],
          [0.078, 0.011, 0],
        ],
        6,
        [0.179 * Math.sin(a), 0, 0.137 * Math.cos(a)],
        [0, a, 0],
      );
    }
    // Raised metal rim around the belt clasp, separate from the tucked shirt.
    b.shape(
      hips,
      0xbac9d1,
      [
        [0.019, 0.036, 0.009],
        [0.064, 0.036, 0.009],
      ],
      8,
      [0, 0, 0.141],
    );
    b.shape(
      hips,
      ink,
      [
        [0.027, 0.026, 0.005],
        [0.056, 0.026, 0.005],
      ],
      8,
      [0, 0, 0.148],
    );
  }
  // The hem of the shirt gathers above the belt. Keep the number area
  // nearly flat so the atlas bends only slightly around the shoulder blades.
  b.shape(
    shirt,
    0xffffff,
    [
      [0.05, 0.158, 0.113],
      [0.078, 0.184, 0.14],
      [0.097, 0.181, 0.136],
      [0.111, 0.184, 0.14],
      [0.137, 0.176, 0.139],
      [0.238, 0.191, 0.148],
      [0.325, 0.22, 0.157],
      [0.414, 0.236, 0.146],
      [0.459, 0.208, 0.13],
      [0.486, 0.142, 0.105],
      [0.495, 0.105, 0.086],
      [0.502, 0],
    ],
    24,
    [0, 0, 0],
    [0, 0, 0],
    'shirt',
  );
  b.shape(shirt, dark, [
    [0.48, 0.122, 0.107],
    [0.51, 0.101, 0.095],
    [0.524, 0.092],
    [0.525, 0],
  ]);
  b.shape(shirt, blue, [
    [0.482, 0.129, 0.11],
    [0.495, 0.119, 0.105],
  ]);
  b.shape(shirt, skin, [
    [0.509, 0.083],
    [0.645, 0.087],
  ]);
  // The jaw, temples and bridge share the same head-local frame. The
  // skull stays separate from the neck so the gaze can follow a pitch.
  const jaw = b.look.jaw;
  const eyes = b.distant ? undefined : b.bone();
  b.shape(
    head,
    skin,
    [
      [-0.16, 0, 0.004, 0, 0.081],
      [-0.15, 0.046 * jaw, 0.049, 0, 0.074],
      [-0.128, 0.082 * jaw, 0.088, 0, 0.047],
      [-0.085, 0.117 * jaw, 0.126, 0, 0.018],
      [-0.06, 0.126, 0.146, 0, 0.002],
      [-0.029, 0.132, 0.145, 0, 0.001],
      [0.014, 0.133, 0.15],
      [0.086, 0.126, 0.134],
      [0.148, 0],
    ],
    24,
  );
  b.shape(
    head,
    hair,
    [
      [-0.15, 0, 0.009, 0, -0.087],
      [-0.132, 0.073, 0.062, 0, -0.09],
      [-0.075, 0.131, 0.105, 0, -0.068],
      [0.009, 0.14, 0.129, 0, -0.046],
      [0.047, 0.131, 0.135, 0, -0.041],
      [0.08, 0],
    ],
    20,
  );
  for (const side of [-1, 1]) {
    b.rounded(head, hair, [side * 0.115, -0.017, -0.009], [0.026, 0.079, 0.067], [0.24, 0, 0]);
    b.rounded(head, skin, [side * 0.132, -0.055, 0.002], [0.023, 0.038, 0.026]);
    b.rounded(head, 0xc47250, [side * 0.149, -0.054, 0.004], [0.008, 0.022, 0.014]);
    if (eyes) {
      const angle = side * 0.398;
      b.rounded(
        head,
        hair,
        [side * 0.059, -0.015, 0.135],
        [0.042, 0.008, 0.009],
        [0, angle, side * b.look.brow],
      );
      // Sclera, upper eyelid, iris and a small catchlight. All four
      // close together in a blink, with the brow anchored to the face.
      b.rounded(
        eyes,
        white,
        [side * 0.056, 0, 0.138],
        [0.035, 0.016, 0.009],
        [0, angle, 0.14 * side],
        12,
      );
      b.rounded(
        eyes,
        hair,
        [side * 0.057, 0.012, 0.141],
        [0.036, 0.0045, 0.006],
        [0, angle, side * 0.145],
      );
      b.rounded(
        eyes,
        0x542f27,
        [side * 0.052, 0, 0.148],
        [0.016, 0.0165, 0.005],
        [0, angle, 0],
        12,
      );
      b.rounded(eyes, ink, [side * 0.051, 0.003, 0.151], [0.011, 0.013, 0.004], [0, angle, 0]);
      b.rounded(
        eyes,
        0xffffff,
        [side * 0.051 - 0.004, 0.008, 0.155],
        [0.0037, 0.0037, 0.0037],
        [0, 0, 0],
        6,
      );
      if (b.look.paint)
        b.rounded(
          head,
          0x382e34,
          [side * 0.065, -0.072, 0.128],
          [0.029, 0.0055, 0.0055],
          [0, side * 0.55, side * 0.03],
          8,
        );
    } else {
      b.shape(
        head,
        ink,
        [
          [-0.016, 0],
          [0, 0.015, 0.008],
          [0.018, 0],
        ],
        6,
        [side * 0.052, -0.043, 0.137],
        [0, side * 0.44, 0],
      );
    }
  }
  b.shape(
    head,
    skin,
    [
      [-0.083, 0, 0, 0, 0.148],
      [-0.079, 0.015, 0.011, 0, 0.147],
      [-0.07, 0.013, 0.016, 0, 0.149],
      [-0.058, 0.01, 0.012, 0, 0.144],
      [-0.031, 0, 0, 0, 0.142],
    ],
    10,
  );
  b.rounded(head, 0x823e36, [0, -0.104, 0.141], [0.028, 0.0037, 0.006]);
  b.rounded(head, 0xc36752, [0, -0.11, 0.138], [0.018, 0.0034, 0.004]);
  if (receiving) {
    catcherGear(b, shirt, head, blue);
    return { shirt, head, hips, eyes };
  }
  const radius = batting ? 0.166 : 0.153;
  b.shape(
    head,
    0xffffff,
    [
      [0.003, radius, 0.195],
      [0.055, radius, 0.192],
      [0.104, radius * 0.972, 0.18],
      [0.146, radius * 0.85, 0.155],
      [0.178, radius * 0.652, 0.129],
      [0.201, radius * 0.39, 0.082],
      [0.21, 0],
    ],
    32,
    [0, 0, -0.011],
    [0, 0, 0],
    'cap',
  );
  b.shape(
    head,
    dark,
    [
      [-0.012, radius - 0.006, 0.192],
      [0, radius + 0.001, 0.197],
      [0.006, radius + 0.001, 0.196],
    ],
    28,
    [0, 0, -0.011],
  );
  // Slightly arched bill with a contrasting dark underside and stitched edge.
  const bill: P = [0, 0.013, 0.161];
  for (const [color, d] of [
    [dark, -0.006],
    [blue, 0.002],
  ] as const) {
    b.shape(
      head,
      color,
      [
        [-0.01, 0],
        [-0.009, 0.129, 0.126],
        [-0.004, 0.151, 0.14],
        [0.004, 0.151, 0.14],
        [0.008, 0.132, 0.123],
        [0.012, 0],
      ],
      24,
      [bill[0], bill[1] + d, bill[2]],
      [0.152, 0, 0],
    );
  }
  if (!batting) b.rounded(head, blue, [0, 0.208, -0.014], [0.016, 0.009, 0.016]);
  if (batting) {
    b.shape(
      head,
      blue,
      [
        [-0.094, 0.053, 0.024, 0, -0.14],
        [-0.079, 0.107, 0.058, 0, -0.117],
        [-0.052, 0.144, 0.104, 0, -0.077],
        [0.004, 0.162, 0.148, 0, -0.038],
        [0.04, 0],
      ],
      24,
    );
    for (const side of [-1, 1]) {
      // Recessed ear cover with a raised rim and an inset sound port.
      b.shape(
        head,
        blue,
        [
          [-0.012, 0.058, 0.069],
          [0, 0.067, 0.081],
          [0.018, 0.062, 0.073],
          [0.024, 0.051, 0.061],
          [0.029, 0],
        ],
        18,
        [side * 0.146, -0.04, 0.013],
        [0, 0, (-side * pi) / 2],
      );
      b.rounded(head, dark, [side * 0.175, -0.05, 0.013], [0.005, 0.023, 0.023], [0, 0, 0], 14);
      b.rounded(head, ink, [side * 0.179, -0.05, 0.013], [0.004, 0.015, 0.015], [0, 0, 0], 14);
    }
    if (!b.distant) {
      // The cheek guard covers the side facing the mound.
      b.rounded(
        head,
        dark,
        [0.141, -0.108, 0.078],
        [0.021, 0.036, 0.109],
        [0.53, -0.285, 0.012],
        14,
      );
      b.rounded(
        head,
        blue,
        [0.154, -0.099, 0.083],
        [0.016, 0.029, 0.114],
        [0.53, -0.28, 0.012],
        14,
      );
      b.rounded(head, ink, [0.175, -0.074, 0.045], [0.006, 0.009, 0.009]);
    }
  }
  return { shirt, head, hips, eyes };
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
  for (const s of [-1, 1]) {
    b.rounded(
      shirt,
      piping,
      [s * 0.129, 0.249, 0.196],
      [0.016, 0.166, 0.02],
      [0, 0, -s * 0.198],
      7,
    );
    b.rounded(
      shirt,
      teamColor,
      [s * 0.095, 0.382, 0.211],
      [0.044, 0.009, 0.016],
      [0, 0, s * 0.188],
      6,
    );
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
  if (b.distant) {
    b.shape(upper, white, [
      [-0.26, 0],
      [-0.1, 0.1],
      [0.58, 0.095],
      [0.62, 0],
    ]);
    b.shape(upper, blue, [
      [0.415, 0.099],
      [0.538, 0.098],
    ]);
    b.shape(upper, dark, [
      [0.59, 0.076],
      [1.06, 0.065],
      [1.19, 0],
    ]);
    b.shape(fore, dark, [
      [-0.16, 0],
      [0.06, 0.072],
      [1, 0.05],
    ]);
    b.shape(fore, blue, [
      [0.656, 0.06],
      [0.876, 0.055],
    ]);
  } else {
    b.shape(upper, white, [
      [-0.269, 0],
      [-0.219, 0.067],
      [-0.113, 0.095],
      [0.046, 0.106],
      [0.236, 0.098],
      [0.41, 0.091],
      [0.58, 0.091],
      [0.617, 0.094],
      [0.622, 0],
    ]);
    b.shape(upper, blue, [
      [0.439, 0.093],
      [0.527, 0.093],
    ]);
    b.shape(upper, dark, [
      [0.561, 0.094],
      [0.601, 0.095],
    ]);
    b.shape(upper, dark, [
      [0.595, 0.076],
      [0.705, 0.081],
      [0.91, 0.067],
      [1.085, 0.062],
      [1.176, 0.045],
      [1.211, 0],
    ]);
    b.shape(fore, dark, [
      [-0.174, 0],
      [-0.11, 0.06],
      [0.09, 0.07],
      [0.271, 0.071],
      [0.652, 0.052],
      [0.887, 0.046],
      [0.91, 0],
    ]);
    b.shape(fore, blue, [
      [0.646, 0.054],
      [0.677, 0.057],
      [0.893, 0.052],
    ]);
    b.shape(fore, white, [
      [0.702, 0.057],
      [0.744, 0.057],
    ]);
    b.shape(fore, offense ? white : skin, [
      [0.84, 0.046],
      [1.01, 0.047],
    ]);
  }
  if (offense || side < 0) {
    // The fingers wrap around the bat's local Y axis. The top and bottom
    // hands face opposite ways, even when the wrists roll over.
    const pad = offense ? white : skin;
    // The throwing hand bone locates the ball centre at release. Keep
    // the palm behind that point so the white ball stays visible.
    b.rounded(hand, pad, [0, 0, offense ? 0 : -0.032], [0.055, 0.061, offense ? 0.056 : 0.037]);
    if (!b.distant) {
      b.rounded(
        hand,
        pad,
        [-side * 0.037, 0.012, 0.03],
        [0.027, 0.038, 0.025],
        [0, 0, -side * 0.6],
        7,
      );
      if (offense) {
        b.rounded(hand, blue, [side * 0.045, 0, 0], [0.019, 0.048, 0.043], [0, 0, 0], 8);
        b.rounded(hand, dark, [-side * 0.034, 0, -0.01], [0.026, 0.048, 0.038], [0, 0, 0], 6);
      }
      for (let i = 0; i < 4; i++)
        b.rounded(
          hand,
          pad,
          [-side * 0.039, i * 0.022 - 0.033, -0.014],
          [0.025, 0.012, 0.037],
          [0, 0, 0],
          6,
        );
    }
  } else {
    gloveLeather(b, hand);
  }

  if (b.distant) {
    b.shape(thigh, white, [
      [-0.23, 0],
      [0.04, 0.117, 0.13],
      [0.87, 0.093],
      [1.06, 0.081],
      [1.16, 0],
    ]);
    b.shape(shin, white, [
      [-0.13, 0],
      [0.06, 0.093],
      [0.31, 0.078],
      [0.35, 0],
    ]);
  } else {
    const pants: Ring[] = [
      [-0.23, 0],
      [-0.14, 0.103, 0.125],
      [0.04, 0.116, 0.128],
      [0.33, 0.113, 0.117],
      [0.68, 0.091, 0.098],
      [0.768, 0.087, 0.094],
      [0.803, 0.092, 0.096],
      [0.861, 0.084, 0.092],
      [0.905, 0.089, 0.096],
      [0.977, 0.084, 0.091],
      [1.064, 0.078],
      [1.137, 0.055],
      [1.17, 0],
    ];
    b.shape(thigh, white, pants);
    // Trace the actual taper and folds of the pants with a lateral seam.
    b.shape(
      thigh,
      blue,
      pants.slice(1, -3).map(([y, r]) => [y, 0.005, 0.011, side * r]),
      6,
    );
    b.shape(shin, white, [
      [-0.165, 0],
      [-0.092, 0.072],
      [0.01, 0.078],
      [0.105, 0.088],
      [0.174, 0.076],
      [0.206, 0.081],
      [0.252, 0.074],
      [0.296, 0.079],
      [0.336, 0.07],
      [0.35, 0],
    ]);
  }
  b.shape(shin, dark, [
    [0.29, 0.071],
    [0.466, 0.073],
    [0.565, 0.069],
    [0.84, 0.049],
    [1.04, 0.046],
  ]);
  b.shape(shin, blue, [
    [0.36, 0.075],
    [0.552, 0.072],
  ]);
  b.shape(shin, white, [
    [0.387, 0.076],
    [0.436, 0.076],
  ]);
  b.shape(shin, white, [
    [0.478, 0.075],
    [0.509, 0.075],
  ]);
  // The stud tips touch the ground at the rig's planted ankle height.
  b.shape(shoe, ink, [
    [b.distant ? -0.092 : -0.079, 0],
    [-0.077, 0.073, 0.157, 0, 0.051],
    [-0.06, 0.078, 0.161, 0, 0.052],
  ]);
  b.shape(shoe, white, [
    [-0.06, 0.078, 0.161, 0, 0.052],
    [-0.047, 0.078, 0.162, 0, 0.052],
  ]);
  b.shape(shoe, blue, [
    [-0.047, 0.078, 0.162, 0, 0.052],
    [-0.023, 0.078, 0.158, 0, 0.052],
    [-0.005, 0.076, 0.149, 0, 0.051],
    [0.009, 0.071, 0.112, 0, 0.018],
    [0.041, 0.063, 0.083, 0, -0.002],
    [0.055, 0.057, 0.07, 0, -0.006],
    [0.057, 0],
  ]);
  if (!b.distant) {
    for (const s of [-1, 1]) {
      for (const z of [-0.05, 0.105, 0.158])
        b.shape(
          shoe,
          0x363f58,
          [
            [-0.092, 0],
            [-0.092, 0.01],
            [-0.075, 0.014],
          ],
          5,
          [s * 0.035, 0, z],
        );
      b.rounded(shoe, white, [s * 0.071, -0.022, 0.047], [0.009, 0.012, 0.065], [0.234, 0, 0], 6);
    }
    b.rounded(shoe, dark, [0, 0.019, 0.093], [0.041, 0.012, 0.056], [0.49, 0, 0], 8);
    for (let i = 0; i < 3; i++)
      b.rounded(
        shoe,
        white,
        [0, 0.046 - i * 0.012, 0.064 + i * 0.022],
        [0.036, 0.005, 0.007],
        [0, 0, 0],
        6,
      );
    b.shape(
      shoe,
      dark,
      [
        [-0.045, 0.045, 0.018, 0, -0.096],
        [0.004, 0.039, 0.016, 0, -0.089],
        [0.049, 0.029, 0.013, 0, -0.067],
      ],
      8,
    );
  }
  return { upper, fore, hand, thigh, shin, shoe };
}

// Turn the profile toward the incoming ball. The lip curls back inwards
// to form a recessed pocket between the padded thumb and finger stalls.
function gloveLeather(b: KitBuilder, hand: T.Bone) {
  const leather = 0xa54d23,
    binding = 0x562619,
    lace = 0xe29b51;
  const front: P = [pi / 2, 0, 0];
  b.shape(
    hand,
    leather,
    [
      [-0.084, 0],
      [-0.067, 0.099, 0.107],
      [-0.016, 0.126, 0.131],
      [0.032, 0.123, 0.129],
      [0.061, 0.114, 0.104, -0.006, -0.004],
      [0.069, 0.101, 0.092, -0.011, -0.006],
      [0.068, 0.086, 0.073, -0.008, -0.009],
    ],
    14,
    [0, 0, 0],
    front,
  );
  b.shape(
    hand,
    binding,
    [
      [0.068, 0.086, 0.073, -0.008, -0.009],
      [0.053, 0.067, 0.052, -0.004],
      [0.046, 0.049, 0.039],
      [0.045, 0],
    ],
    14,
    [0, 0, 0],
    front,
  );
  b.rounded(hand, 0x893e21, [-0.112, 0.025, 0.046], [0.042, 0.102, 0.048], [0.26, 0, 0.3], 8);
  for (let i = 0; i < 4; i++) {
    const x = i * 0.043 - 0.016;
    const length = 0.084 - 0.01 * i;
    b.rounded(
      hand,
      i % 2 ? 0x8c3c1a : 0x9a471f,
      [x, 0.117, 0.017],
      [0.03, length, 0.049],
      [0.48, 0, -x * 3],
      8,
    );
    if (!b.distant)
      b.rounded(
        hand,
        lace,
        [x * 1.12, 0.101 + length * 0.54, 0.076],
        [0.019, 0.006, 0.006],
        [0, 0, -x * 3],
        6,
      );
  }
  if (b.distant) return;
  // A curved leather welt follows the heel instead of closing the pocket.
  for (let i = 0; i < 6; i++) {
    const a = -0.56 + i * 0.448;
    b.rounded(
      hand,
      i % 2 ? 0xcd8951 : lace,
      [0.1 * Math.cos(a) - 0.006, -0.093 * Math.sin(a), 0.067],
      [0.006, 0.018, 0.008],
      [0, 0, -a - 0.49],
      5,
    );
  }
  // Open web bridging the thumb and index finger.
  for (let i = 0; i < 3; i++)
    b.rounded(
      hand,
      binding,
      [-0.073, 0.078 + 0.03 * i, 0.046],
      [0.065, 0.011, 0.018],
      [0, 0, 0.48],
      6,
    );
  b.rounded(hand, lace, [-0.082, 0.108, 0.061], [0.009, 0.052, 0.008], [0, 0, 0.48], 6);
  b.rounded(hand, binding, [0, -0.108, 0.044], [0.087, 0.026, 0.031], [0, 0, 0], 8);
}

function makeBat(b: KitBuilder) {
  const bat = b.bone();
  // Separate adjoining rings avoid shimmering where the tape and wood meet.
  const maple = 0xffc171;
  b.shape(bat, 0x78442a, [
    [-0.114, 0],
    [-0.113, 0.026],
    [-0.109, 0.029],
    [-0.1, 0.029],
    [-0.091, 0.017],
  ]);
  b.shape(bat, ink, [
    [-0.091, 0.017],
    [0.13, 0.016],
    [0.166, 0.018],
  ]);
  b.shape(bat, 0x9c6339, [
    [0.166, 0.018],
    [0.18, 0.017],
  ]);
  b.shape(bat, maple, [
    [0.18, 0.017],
    [0.236, 0.018],
    [0.365, 0.023],
    [0.472, 0.031],
  ]);
  b.shape(bat, 0x683920, [
    [0.472, 0.031],
    [0.48, 0.0316],
  ]);
  b.shape(bat, maple, [
    [0.48, 0.0316],
    [0.495, 0.0326],
  ]);
  b.shape(bat, 0x683920, [
    [0.495, 0.0326],
    [0.531, 0.035],
  ]);
  b.shape(bat, maple, [
    [0.531, 0.035],
    [0.581, 0.037],
    [0.775, 0.037],
    [0.792, 0.036],
    [0.799, 0.033],
    [0.8, 0.024],
  ]);
  b.shape(bat, 0xba7d46, [
    [0.8, 0.024],
    [0.786, 0.018],
    [0.78, 0],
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

// Ankle Z, height and toe pitch. The extra key on either side keeps the
// stance velocity continuous across the wrap. During stance the ankle
// travels back 3.2 m per cycle, cancelling the runner's forward motion.
const stepCycle: Key[] = [
  [-0.054, 0.387, 0.143, -0.076],
  [0, 0.25, 0.092, 0],
  [0.073, 0.0164, 0.092, 0],
  [0.136, -0.1852, 0.096, 0.018],
  [0.206, -0.4092, 0.192, 0.52],
  [0.31, -0.595, 0.369, 1.16],
  [0.44, -0.503, 0.617, 1.36],
  [0.605, -0.097, 0.526, 0.89],
  [0.757, 0.294, 0.393, 0.27],
  [0.865, 0.458, 0.233, -0.018],
  [0.946, 0.387, 0.143, -0.076],
  [1, 0.25, 0.092, 0],
  [1.073, 0.0164, 0.092, 0],
];

export class Athlete extends T.Group {
  private skin: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
  private body: ReturnType<typeof body>;
  private limbs: ReturnType<typeof limb>[];
  readonly bat?: T.Bone;
  readonly throwHand: T.Bone;
  readonly shoes: readonly T.Bone[];
  private readonly cadence: number;
  private readonly physique: ReturnType<typeof lookOf>;
  constructor(
    teamId: number,
    player: Player | number,
    private role: Role,
    atlas?: T.CanvasTexture,
  ) {
    super();
    const jersey = typeof player === 'number' ? player : player.number;
    this.physique = lookOf(player);
    const distant = role === 'fielder' || role === 'runner';
    const helmet = role === 'runner' || role === 'batter';
    atlas ??= lettering(
      teamId,
      jersey,
      typeof player === 'number' ? clubs[teamId] : shirtName(player.name),
      kit[teamId],
      shade[teamId],
      distant,
      helmet,
    );
    const b = new KitBuilder(distant, this.physique),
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
    this.shoes = this.limbs.map((l) => l.shoe);
    this.throwHand = this.limbs[0].hand;
    this.cadence = ((teamId * 13 + jersey * 7) % 19) / 19;
    if (role === 'batter') this.bat = makeBat(b);
    this.skin = b.build(atlas);
    this.add(this.skin);
    const { head, eyes, hips, shirt } = this.body;
    if (eyes) {
      head.add(eyes);
      eyes.position.y = -0.044;
    }
    const width = this.physique.width;
    head.scale.set(0.892, 0.924, 0.89);
    shirt.scale.set(width, 1, 1 + (width - 1) * 0.82);
    hips.scale.set(1 + (width - 1) * 0.74, 1, 1 + (width - 1) * 0.67);
    for (const { upper, fore, thigh, shin } of this.limbs) {
      upper.scale.x = upper.scale.z = width;
      fore.scale.x = fore.scale.z = 1 + (width - 1) * 0.82;
      thigh.scale.x = thigh.scale.z = 1 + (width - 1) * 0.7;
      shin.scale.x = shin.scale.z = 1 + (width - 1) * 0.42;
    }
    this.pose(0, 'idle', 0);
  }
  dispose() {
    this.skin.geometry.dispose();
    this.skin.material.map?.dispose();
    this.skin.material.dispose();
    this.skin.skeleton.dispose();
  }
  pose(
    time: number,
    action: Action,
    progress: number,
    targetHeight = 0.93,
    targetX = 0,
    moundScale = 0,
    { reset = 0, ready: prepared = 1 } = {},
  ) {
    const p = T.MathUtils.clamp(progress, 0, 1);
    const { shirt, head, hips } = this.body;
    if (this.body.eyes) {
      const t = (time + this.physique.phase * 3.7) % 4.31;
      this.body.eyes.scale.y =
        1 - 0.91 * (action === 'idle' ? 1 - mix(Math.abs(t - 2.7), 0.01, 0.092) : 0);
    }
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
    let glove = 0,
      gloveRoll = 0;
    if (this.bat) this.bat.scale.setScalar(batting ? 1 : 0.0001);
    if (this.role === 'catcher' && (action === 'idle' || catcher)) {
      // Read the ball with the head first. Shift behind it, present the
      // pocket, then absorb the catch towards the chest without moving the feet.
      const hold = 1 - mix(reset, 0.64, 0.98);
      const follow = catcher ? mix(p, 0.015, 0.49) * hold : 0;
      const reach = catcher ? mix(p, 0.09, 0.59) * hold : 0;
      const give = catcher ? mix(p, 0.6, 0.76) * hold : 0;
      const gather = catcher ? mix(p, 0.72, 1) * hold : 0;
      const side = T.MathUtils.clamp(targetX, -0.46, 0.46);
      const lift = T.MathUtils.clamp(targetHeight, 0.24, 1.55) - 0.84;
      const low = mix(-lift, 0.13, 0.64);
      const shift = follow * (1 - gather * 0.77);
      const rise = Math.max(lift, 0) * 0.595 * shift;
      const sway = 0.012 * bob * (1 - reach);
      hip.set(
        0.41 * side * shift,
        0.437 + sway + rise - 0.069 * low * shift + 0.106 * gather,
        -0.052,
      );
      bend = 0.33 - 0.37 * lift * shift - 0.1 * gather;
      tilt = -side * 0.57 * shift;
      headYaw = 0.51 * side * shift;
      gaze = -0.045 - 0.58 * lift * shift + 0.13 * give;
      for (let i = 0; i < 2; i++) {
        const sign = i * 2 - 1;
        feet[i].set(sign * 0.306, 0.092, 0.082 - 0.043 * sign);
        shoeYaws[i] = sign * 0.51;
        knees[i].set(sign * 0.78 + side * shift, 0.15, 1);
      }
      // Keep the bare hand protected until the ball is secured.
      hands[0].set(-0.194 + 0.18 * side * shift, 0.386 + rise, -0.154);
      hands[0].lerp(v(-0.064, 0.901, 0.384), gather);
      elbows[0].set(-1, 0, -0.25).lerp(v(-0.62, -1, -0.28), gather);
      hands[1]
        .set(
          0.061 * (1 - reach) + side * reach,
          0.84 + lift * reach + sway,
          0.56 + 0.094 * reach - 0.126 * give - 0.108 * Math.abs(lift) * reach,
        )
        .lerp(v(0.039, 0.916, 0.435), gather);
      elbows[1].set(0.42, -1, -0.1);
      glove = (-0.061 - 0.59 * lift * reach - 0.91 * low * reach) * (1 - gather);
      gloveRoll = -2.51 * low * reach * (1 - gather);
    } else if (batting && this.bat) {
      const s = action === 'swing' ? p : 0;
      // Regrip after the follow-through. Keep the hands together as the
      // barrel comes around the front of the body, clear of the helmet.
      const back = action === 'swing' ? mix(reset, 0.39, 1) : 0;
      const held = 1 - back;
      const ready =
        action === 'swing'
          ? prepared + (1 - prepared) * mix(s, 0, 0.15)
          : action === 'ready'
            ? p
            : 0;
      // Each hitter repeats the same stance, from a compact toe tap to a
      // high kick. Bring every style through the same timed contact point.
      const style = this.cadence * 2 - 1;
      const rhythm = Math.sin(5.8 * time + 2 * pi * this.cadence);
      const load = mix(ready, 0.025, 0.77) * held;
      const stride = mix(ready, 0.62, 1) * held;
      const hold = 1 - load;
      const plant = mix(s, 0, 0.15) * held;
      const shift = mix(s, 0.02, 0.47) * held;
      const pelvis = mix(s, 0.075, 0.56) * held;
      const turn = mix(s, 0.15, 0.675) * held;
      const finish = mix(s, 0.53, 0.93) * held;
      const drop = T.MathUtils.clamp(0.99 - targetHeight, -0.6, 0.72);
      const reach = T.MathUtils.clamp(targetX, -0.54, 0.54);
      const extension = mix(s, 0.11, 0.455) * (1 - mix(s, 0.53, 0.84));
      const low = Math.max(0, drop);
      const outside = Math.max(0, reach);
      hip.set(
        0.002 - 0.038 * load + 0.052 * shift + extension * reach * 0.31,
        0.841 +
          (0.011 * bob + 0.029 * style) * hold -
          0.029 * load -
          0.016 * plant +
          0.047 * shift -
          0.145 * low * extension,
        0.012 + 0.126 * load - 0.086 * stride - 0.166 * shift - 0.016 * finish,
      );
      hipYaw = 1.56 + (0.422 + 0.154 * style) * hold + 1.41 * pelvis + 0.21 * finish;
      yaw = 1.44 + (0.555 + 0.149 * style + 0.035 * bob) * hold + 1.735 * turn + 0.49 * finish;
      bend =
        0.215 - 0.065 * style * hold - 0.162 * turn + extension * (0.27 * drop + 0.56 * outside);
      tilt =
        -0.025 +
        0.087 * load +
        0.122 * turn -
        0.235 * finish +
        extension * (0.32 * drop + 0.66 * reach);
      // Keep both eyes towards the pitcher, track down to the plate,
      // then follow the batted ball after the barrel has passed.
      headYaw =
        2.947 +
        0.026 * bob * hold -
        0.135 * load +
        0.085 * stride -
        (1.095 + 0.31 * reach) * extension +
        0.19 * finish;
      gaze =
        0.061 + 0.067 * stride + extension * (0.335 + 0.56 * drop - 0.14 * reach) - 0.156 * finish;

      // Keep the ball of the rear foot on the dirt during the heel turn.
      const heel = mix(s, 0.148, 0.57) * held;
      shoePitch[0] = 0.76 * heel;
      shoeYaws[0] = 1.37 + 1.08 * heel;
      const pivot = 0.21 * Math.cos(shoePitch[0]) - 0.077 * Math.sin(shoePitch[0]);
      feet[0].set(
        0.069 - pivot * Math.sin(shoeYaws[0]),
        Math.max(
          0.092 * Math.cos(shoePitch[0]) + 0.168 * Math.sin(shoePitch[0]),
          0.077 * Math.cos(shoePitch[0]) + 0.21 * Math.sin(shoePitch[0]),
        ),
        0.321 - pivot * Math.cos(shoeYaws[0]),
      );
      const kick =
        load * (1 - mix(s, 0, 0.15)) * (action === 'ready' ? 1 - mix(reset, 0, 0.21) : 1);
      feet[1].set(
        0.091 + 0.091 * style * hold - 0.11 * kick,
        0.092 +
          0.058 * Math.sin(pi * back) +
          kick * (0.185 + 0.108 * style - (0.103 + 0.085 * style) * stride),
        -0.321 + (0.166 + 0.089 * style) * kick * (1 - stride) - 0.083 * stride - 0.066 * plant,
      );
      shoePitch[1] = kick * (0.49 + 0.207 * style - 0.125 * stride);
      shoeYaws[1] = 1.87 - 0.47 * kick + 0.703 * plant;
      knees[0].set(1, 0, 0.23).lerp(v(0.58, 0, -1), heel);
      knees[1].set(1, 0, -0.38).lerp(v(0.53, 0, -1), plant);
      // The hands stay beside the back shoulder throughout the gather.
      // Lead with the knob, let the wrists unhinge, then wrap behind
      // the lead shoulder, keeping the barrel clear of the helmet.
      const grip = track(s + back, [
        [
          0,
          0.261 + (0.046 - 0.023 * style) * hold,
          1.473 + (0.013 * bob + 0.056 * style - 0.032) * hold,
          0.426 - (0.163 + 0.02 * rhythm) * hold,
        ],
        [0.19, 0.295, 1.386, 0.328],
        [0.32, 0.392, 1.242, 0.18],
        [0.412, 0.436, 1.121, 0.018],
        [0.5, 0.404, 1.056, -0.175],
        [0.57, 0.302, 1.113, -0.409],
        [0.7, -0.039, 1.352, -0.553],
        [0.88, -0.332, 1.543, -0.361],
        [1, -0.368, 1.494, -0.247],
        [1.24, -0.16, 1.41, -0.52],
        [1.48, 0.322, 1.205, -0.377],
        [1.74, 0.441, 1.298, 0.044],
        [2, 0.307 - 0.023 * style, 1.441 + 0.013 * bob + 0.056 * style, 0.263 - 0.02 * rhythm],
      ]);
      if (!back) grip.z += 0.059 * Math.sin(load * pi);
      grip.y -= extension * drop * (drop > 0 ? 0.622 : 0.347 + 0.168 * mix(s, 0.345, 0.488));
      grip.x += extension * reach * (reach > 0 ? 0.776 : 0.532);
      const axis = track(s + back, [
        [
          0,
          -0.362 - (0.085 + 0.135 * style + 0.07 * rhythm) * hold,
          0.921 - 0.045 * hold,
          0.329 + (0.158 * style - 0.122 * rhythm) * hold,
        ],
        [0.18, -0.184, 0.728, 0.755],
        [0.31, 0.084, 0.306, 0.93],
        [0.416, 0.625, 0.005 - 0.324 * drop, 0.745],
        [0.5, 0.97 + reach - grip.x, targetHeight - grip.y, 0.175],
        [0.576, 0.601, 0.054 - 0.306 * drop, -0.815],
        [0.69, -0.312, 0.462, -0.817],
        [0.842, -0.766, 0.512, 0.412],
        [1, -0.27, 0.334, 0.905],
        [1.24, -0.68, 0.722, 0.16],
        [1.48, 0.282, 0.889, -0.346],
        [1.74, 0.139, 0.975, 0.24],
        [2, -0.447 - 0.135 * style - 0.07 * rhythm, 0.876, 0.329 + 0.158 * style - 0.122 * rhythm],
      ]).normalize();
      this.bat.position.copy(grip);
      this.bat.quaternion.setFromUnitVectors(up, axis);
      hands[0].copy(grip).addScaledVector(axis, 0.047);
      hands[1].copy(grip).addScaledVector(axis, -0.047);
      elbows[0]
        .set(-0.37, -0.56 + 0.16 * style * hold, 1)
        .lerp(v(-0.52, -1, 0.34), mix(s, 0.1, 0.42) * held)
        .lerp(v(0.14, -1, -0.68), finish);
      elbows[1]
        .set(1.44, -0.49, -0.52)
        .lerp(v(-0.29, -0.48, -1), turn)
        .lerp(v(-0.79, -0.44, -0.18), finish);
    } else if (sprint || sliding || this.role === 'runner') {
      const stand = sliding ? mix(progress, 1, 2) : sprint ? 0 : 1;
      // Lead off the bag in a split stance, hands clear of the knees.
      if (stand > 0) {
        hip.set(0.032 * bob, 0.78 + 0.012 * bob, -0.072);
        bend = 0.481;
        tilt = -0.045 * bob;
        yaw = 0.19;
        headYaw = 0.3;
        gaze = 0.038;
        feet[0].set(-0.339, 0.092, 0.128);
        feet[1].set(0.343, 0.092, -0.124);
        shoeYaws[1] = 0.319;
        hands[0].set(-0.412, 0.7 + 0.02 * bob, 0.384);
        hands[1].set(0.429, 0.718 - 0.02 * bob, 0.204);
      } else {
        // Live and recorded plays both use the distance travelled as the
        // stride clock. The arms drive opposite the legs, a little after the hip.
        const phase = (time * (7 / 3.2) + this.cadence) % 1;
        const rotation = Math.cos((phase + 0.093) * 2 * pi);
        const compression = Math.cos((phase - 0.076) * 4 * pi);
        const drive = Math.cos((phase + 0.052) * 2 * pi);
        hip.y = 0.878 - 0.048 * compression;
        hip.x = -0.027 * rotation;
        yaw = -0.285 * drive;
        hipYaw = 0.208 * rotation;
        bend = 0.276 - 0.036 * Math.sin(4 * pi * phase);
        tilt = 0.064 * rotation;
        headYaw = -0.046 * drive;
        gaze = 0.049 + 0.022 * compression;
        for (let i = 0; i < 2; i++) {
          const sign = i * 2 - 1;
          const step = (phase + 0.5 * i) % 1;
          const foot = track(step, stepCycle);
          feet[i].set(sign * 0.105 + 0.052 * rotation, foot.y, foot.x);
          shoePitch[i] = foot.z;
          shoeYaws[i] = sign * (0.042 + 0.11 * Math.sin(2 * pi * step));
          const stroke = sign * drive;
          hands[i].set(
            sign * (0.251 - 0.091 * stroke),
            hip.y + 0.189 + 0.29 * stroke + 0.143 * stroke * stroke,
            0.245 + 0.377 * stroke,
          );
          elbows[i].set(sign * 0.34, -1, -0.78 + 0.52 * stroke);
        }
        glove = 0.75 + 0.56 * drive;
      }
      if (sliding) {
        // Blend out of the actual last running step. The rear foot folds
        // under the extended leg, with the lead heel on the bag at arrival.
        const drop = mix(p, 0, 0.58) * (1 - stand);
        const tuck = mix(p, 0, 0.435) * (1 - stand);
        const settle = mix(p, 0.49, 1);
        const arch = Math.sin(pi * settle);
        hip.lerp(v(0.085, 0.144 + 0.024 * arch, -0.796), drop);
        hipYaw += (0.154 - hipYaw) * drop;
        yaw += (0.297 - yaw) * drop;
        bend += (-0.906 + 0.362 * settle - bend) * drop;
        tilt += (-0.161 - tilt) * drop;
        headYaw *= 1 - drop;
        gaze += (0.29 + 0.098 * settle - gaze) * drop;
        feet[0].lerp(v(0, 0.14 + 0.22 * (1 - drop) * (1 - settle), 0), tuck);
        feet[1].lerp(v(-0.021, 0.141 + 0.063 * (1 - drop), -0.52), tuck);
        knees[0].lerp(v(-0.19, 1, 0.33), tuck);
        knees[1].lerp(v(1, 0.61, 0.37), tuck);
        shoePitch[0] += (-1.12 - shoePitch[0]) * tuck;
        shoePitch[1] += (-0.37 - shoePitch[1]) * tuck;
        shoeYaws[0] *= 1 - tuck;
        shoeYaws[1] += (-1.12 - shoeYaws[1]) * tuck;
        hands[0].lerp(v(-0.55, 0.547 + 0.193 * settle, -0.735), tuck);
        hands[1].lerp(v(0.584, 0.118 + 0.41 * (1 - drop), -1.025), tuck);
        elbows[0].lerp(v(-0.26, -0.64, -1), tuck);
        elbows[1].lerp(v(0.61, -0.13, -1), tuck);
      }
    } else if (pitching) {
      const t = action === 'pitch' ? p : 0;
      const back = mix(reset, 0.08, 1);
      const held = 1 - back;
      // A compact delivery and a high set share the same plant and release.
      // Vary the gather, shoulder coil and leg lift before the drive.
      const style = this.cadence * 2 - 1;
      const gather = mix(t, 0.045, 0.302 + 0.024 * style) * held;
      const rock = mix(t, 0, 0.135) * (1 - mix(t, 0.145, 0.303));
      const drive = mix(t, 0.303, 0.652) * held;
      const open = mix(t, 0.44, 0.687) * held;
      const unwind = mix(t, 0.551, 0.759) * held;
      const release = mix(t, 0.635, 0.818) * held;
      const follow = mix(t, 0.724, 0.932) * held;
      const recover = mix(t, 0.861, 1) * held;
      const coil = gather * (1 - drive);
      hip.set(
        -0.055 * rock - 0.145 * gather + 0.074 * drive + 0.041 * follow,
        0.927 +
          0.009 * bob * (1 - gather) +
          0.039 * gather -
          0.189 * drive +
          0.079 * release +
          0.026 * recover +
          0.042 * mix(t, 0.633, 0.695) * (1 - mix(t, 0.709, 0.775)),
        -0.085 * rock - 0.031 * gather + 0.611 * drive + 0.356 * release + 0.171 * follow,
      );
      hipYaw =
        -1.28 * gather - 0.14 * style * coil + 1.53 * open + 0.218 * follow - 0.278 * recover;
      yaw =
        -1.431 * gather - 0.098 * style * coil + 2.036 * unwind + 0.092 * follow - 0.399 * recover;
      bend = 0.09 - 0.138 * gather + 0.169 * open + 0.917 * release - 0.645 * recover;
      tilt = 0.079 * gather - 0.275 * unwind + 0.116 * recover;
      headYaw = -0.135 * gather + 0.127 * drive + 0.035 * follow;
      gaze = 0.052 - 0.046 * gather + 0.067 * release + 0.061 * follow;
      // Roll the pivot heel over the cleat, then swing the drag leg clear
      // of the mound as the planted leg braces the rotation.
      feet[0] = track(t, [
        [0, -0.176, 0.092, -0.076],
        [0.42, -0.176, 0.092, -0.076],
        [0.56, -0.19, 0.156, -0.05],
        [0.64, -0.21, 0.222, 0.008],
        [0.7, -0.233, 0.274, 0.054],
        [0.754, -0.28, 0.471, 0.154],
        [0.827, -0.437, 0.782, 0.413],
        [0.923, -0.542, 0.425, 0.883],
        [1, -0.358, 0.092, 1.386],
      ]);
      feet[1] = track(t, [
        [0, 0.18, 0.092, 0.008],
        [0.116, 0.18, 0.092, 0.008],
        [0.243, -0.019, 0.492 + 0.085 * style, 0.124],
        [0.321 + 0.015 * style, -0.171, 0.716 + 0.127 * style, 0.213],
        [0.425, -0.082, 0.501 + 0.075 * style, 0.496],
        [0.53, 0.041, 0.234, 0.845],
        [0.612, 0.073, 0.092, 1.087],
        [1, 0.073, 0.092, 1.087],
      ]);
      shoePitch[0] =
        0.324 * mix(t, 0.452, 0.562) + 0.64 * mix(t, 0.562, 0.69) - 0.964 * mix(t, 0.864, 1);
      shoePitch[1] = (0.732 + 0.094 * style) * mix(t, 0.143, 0.33) * (1 - mix(t, 0.397, 0.575));
      shoeYaws[0] = -0.285 - 1.077 * gather + 1.147 * mix(t, 0.532, 0.81) * held;
      shoeYaws[1] = -1.226 * gather + 1.341 * mix(t, 0.432, 0.599) * held;
      knees[0].set(-0.704, 0.09, 1).lerp(v(0.49, -0.45, 0.94), mix(t, 0.612, 0.823) * held);
      knees[1]
        .set(0.1, 0, 1)
        .lerp(v(-0.94, 0.18, 0.54), gather)
        .lerp(v(-0.04, 0, 1), drive);
      // Step off with the trailing foot first, then return the stride
      // foot to the rubber, with no change to the pitch input window.
      if (reset > 0) {
        const trail = mix(reset, 0, 0.66),
          lead = mix(reset, 0.34, 1);
        feet[0].lerp(v(-0.176, 0.092, -0.076), trail);
        feet[0].y += 0.168 * Math.sin(pi * trail);
        feet[1].lerp(v(0.18, 0.092, 0.008), lead);
        feet[1].y += 0.132 * Math.sin(pi * lead);
        hip.y -= 0.075 * Math.sin(pi * back);
      }
      // Show the ball behind the bent elbow before whipping the hand
      // through the same point from which the simulated pitch takes over.
      const throwingSet: P = [-0.076, 1.223 + 0.011 * bob + 0.084 * style, 0.316];
      const gloveSet: P = [0.021, 1.259 + 0.011 * bob + 0.084 * style, 0.403];
      hands[0] = track(t + back, [
        [0, ...throwingSet],
        [0.166, -0.157, 1.356 + 0.112 * style, 0.236],
        [0.313, -0.408, 1.393 + 0.114 * style, 0.051],
        [0.432, -0.479, 1.039, -0.181],
        [0.509, -0.461, 0.946, -0.316],
        [0.591, -0.478, 1.264, -0.135],
        [0.628, -0.514, 1.565, 0.093],
        [0.663, -0.528, 1.729, 0.399],
        [0.7, ...pitchRelease],
        [0.721, -0.344, 1.641, 1.406],
        [0.746, -0.206, 1.284, 1.701],
        [0.794, 0.099, 0.731, 1.582],
        [0.877, 0.373, 0.581, 1.378],
        [1, 0.093, 0.834, 1.267],
        [1.48, -0.288, 0.827, 0.787],
        [2, ...throwingSet],
      ]);
      hands[1] = track(t + back, [
        [0, ...gloveSet],
        [0.166, -0.074, 1.378 + 0.112 * style, 0.322],
        [0.313, -0.344, 1.445 + 0.114 * style, 0.142],
        [0.454, -0.245, 1.318, 0.526],
        [0.554, -0.141, 1.335, 1.095],
        [0.605, 0.021, 1.302, 1.174],
        [0.7, 0.207, 1.089, 0.964],
        [0.827, 0.329, 0.963, 1.118],
        [1, 0.271, 0.893, 1.473],
        [1.48, 0.288, 0.869, 0.864],
        [2, ...gloveSet],
      ]);
      glove = (-0.96 * mix(t, 0.38, 0.56) + 1.91 * mix(t, 0.584, 0.751)) * held;
      elbows[0]
        .lerp(v(-0.88, 0.67, -0.84), mix(t, 0.319, 0.47))
        .lerp(v(-0.98, 0.41, 0.51), mix(t, 0.467, 0.54))
        .lerp(v(-1, 0.035, 1.085), mix(t, 0.515, 0.626))
        .lerp(v(-0.915, 0.48, -0.103), mix(t, 0.635, 0.798))
        .lerp(v(-0.42, -0.73, -1), back);
      elbows[1].set(0.59, -1, -0.1).lerp(v(0.28, -0.64, -1), unwind);
    } else if (throwing) {
      // A compact crow hop. The front cleat plants before the upper body
      // unwinds, then the back foot comes through to brake the rotation.
      const load = mix(p, 0, 0.27);
      const step = mix(p, 0.029, 0.387);
      const open = mix(p, 0.177, 0.478);
      const whip = mix(p, 0.291, 0.607);
      const finish = mix(p, 0.473, 0.79);
      const recover = mix(p, 0.722, 1);
      hip.set(
        -0.094 * load + 0.131 * open,
        0.795 + 0.05 * load - 0.076 * open + 0.054 * recover,
        0.179 * open + 0.186 * finish,
      );
      hipYaw = -0.689 * load + 1.078 * open - 0.31 * recover;
      yaw = -1.05 * load + 1.852 * whip - 0.706 * recover;
      bend = 0.239 - 0.154 * load + 0.219 * whip + 0.431 * finish - 0.382 * recover;
      tilt = -0.207 * whip + 0.167 * recover;
      headYaw = -0.102 * load + 0.173 * whip;
      gaze = 0.061 - 0.134 * load + 0.19 * finish;
      feet[0].set(-0.273, 0.092 + 0.306 * Math.sin(pi * finish), -0.125 + 0.493 * finish);
      feet[1].set(0.24 - 0.09 * step, 0.092 + 0.126 * Math.sin(pi * step), 0.034 + 0.513 * step);
      shoePitch[0] = 0.915 * Math.sin(pi * finish);
      shoePitch[1] = 0.37 * Math.sin(pi * step);
      shoeYaws[0] = -0.24 - 0.75 * load + 0.826 * finish;
      shoeYaws[1] = 0.27 - 0.68 * load + 0.62 * step;
      knees[0].set(-0.47, 0, 1).lerp(v(0.27, 0, 1), finish);
      hands[0] = track(p, [
        [0, -0.063, 1.041, 0.362],
        [0.154, -0.36, 1.124, -0.083],
        [0.276, -0.563, 1.466, -0.275],
        [0.389, -0.52, 1.759, 0.113],
        [0.48, -0.32, 1.56, 0.78],
        [0.58, 0.014, 1.002, 0.932],
        [0.741, 0.35, 0.606, 0.848],
        [1, -0.173, 0.844, 0.716],
      ]);
      hands[1] = track(p, [
        [0, 0.061, 1.027, 0.427],
        [0.266, 0.065, 1.173, 0.794],
        [0.478, 0.276, 1.082, 0.58],
        [0.72, 0.354, 0.991, 0.405],
        [1, 0.243, 0.789, 0.824],
      ]);
      elbows[0].lerp(v(-1, 0.34, 0.296), load).lerp(v(-1, 0.76, -0.43), whip);
      glove = -0.55 * load + 1.06 * open;
    } else {
      // Lower the centre of mass before the scoop; taking the ball into
      // the body ends in exactly the same two-handed set as the throw.
      const extend = catcher ? mix(p, 0.108, 0.585) : 0;
      const brace = catcher ? mix(p, 0, 0.5) : 0;
      const high = mix(targetHeight, 0.84, 1.95);
      const low = mix(0.94 - targetHeight, 0.1, 0.77);
      const gather = catcher ? mix(p, 0.622, 1) : 0;
      const give = catcher ? mix(p, 0.6, 0.78) : 0;
      const reach = brace * (1 - gather);
      const weight = 0.013 * bob * (1 - brace);
      bend = 0.414 + (0.572 * low - 0.508 * high) * reach - 0.175 * gather;
      hip.set(
        -0.047 * low * reach + weight,
        0.826 + weight + (0.126 * high - 0.262 * low) * reach - 0.031 * gather,
        -0.047 * low * reach,
      );
      yaw = (0.098 * high - 0.148 * low) * reach;
      headYaw = 0.13 * high * reach;
      tilt = -0.151 * high * reach;
      gaze = 0.15 + reach * (0.754 * low - 0.86 * high) - 0.089 * gather;
      const plant = catcher ? mix(p, 0.03, 0.357) : 0;
      feet[0].set(-0.273, 0.092, -0.125);
      feet[1].set(
        0.326 + 0.103 * low * plant - 0.121 * high * plant,
        0.092 + 0.066 * Math.sin(pi * plant),
        0.034 + 0.12 * plant,
      );
      feet[1].lerp(v(0.24, 0.092, 0.034), gather);
      feet[1].y += 0.071 * Math.sin(pi * gather);
      shoeYaws[0] = -0.24;
      shoeYaws[1] = 0.27;
      hands[0]
        .set(
          -0.286 + (0.231 * low + 0.096 * high) * extend,
          0.824 + (0.485 * high - 0.427 * low) * extend,
          0.403 + (0.213 - 0.121 * high) * extend,
        )
        .lerp(v(-0.063, 1.041, 0.362), gather);
      hands[1]
        .set(
          0.165 + (0.121 * high - 0.161 * low) * extend,
          0.694 + (T.MathUtils.clamp(targetHeight, 0.16, 1.98) - 0.694) * extend,
          0.592 + (0.071 - 0.461 * high - 0.076 * low) * extend - 0.145 * give,
        )
        .lerp(v(0.061, 1.027, 0.427), gather);
      glove = extend * (1 - gather) * (-0.52 * low - 0.398 * high);
      gloveRoll = -2.83 * low * extend * (1 - gather);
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
      const shoulder = v(sign * 0.202 * shirt.scale.x, 0.407, 0)
        .applyQuaternion(shirt.quaternion)
        .add(hip);
      const socket = v(sign * 0.096 * hips.scale.x, -0.035, 0)
        .applyQuaternion(hips.quaternion)
        .add(hip);
      hand.position.copy(hands[i]);
      if (batting && this.bat) hand.quaternion.copy(this.bat.quaternion);
      else hand.rotation.set(i === 1 ? glove : 0, 0, i === 1 ? gloveRoll : 0);
      // Plant on the level rubber, then on the mound slope as the stride
      // extends. The pitch-release point is independent of ground height.
      if (moundScale > 0) {
        const radius = Math.hypot(feet[i].x, feet[i].z) * moundScale;
        const slope = mix(radius, 0.8, 1);
        feet[i].y -= (Math.max(0, radius - 0.88) * (0.25 / 1.9)) / moundScale;
        shoePitch[i] += 0.115 * slope;
      }
      shoe.position.copy(feet[i]);
      shoe.rotation.set(shoePitch[i], shoeYaws[i], 0, 'YXZ');
      chain(thigh, shin, socket, feet[i], knees[i], 0.425);
      // A two-point IK solver alone leaves the leg free to spin about
      // its length. Project the belt axis to keep the trouser piping lateral.
      const lateral = v(1, 0, 0).applyQuaternion(hips.quaternion);
      const down = up.clone().applyQuaternion(thigh.quaternion);
      const front = v().crossVectors(lateral, down);
      if (front.lengthSq() > 0.001) {
        front.normalize();
        lateral.crossVectors(down, front);
        thigh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(lateral, down, front));
      }
      chain(upper, fore, shoulder, hands[i], elbows[i], 0.313);
    }
  }
}
