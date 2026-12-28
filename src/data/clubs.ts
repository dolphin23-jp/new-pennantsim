import type { Player, Team } from '../engine';

// Lineup order, not defensive position, determines who bats next. Jerseys also
// identify runners, so each must be unique within its club.
const jerseys = [7, 6, 9, 25, 5, 3, 44, 2, 4];
const positions = [
  '中堅手',
  '遊撃手',
  '右翼手',
  '一塁手',
  '三塁手',
  '左翼手',
  '指名打者',
  '捕手',
  '二塁手',
];
const ratings = [
  [82, 66, 91],
  [76, 54, 83],
  [83, 77, 72],
  [71, 92, 49],
  [73, 80, 60],
  [66, 72, 67],
  [61, 79, 50],
  [66, 55, 52],
  [70, 52, 78],
];

interface Club {
  city: string;
  nickname: string;
  code: string;
  color: string;
  batters: string[];
  /** Name, jersey, velocity, control. */
  pitchers: [string, number, number, number][];
}

const clubs: Club[] = [
  {
    city: '横浜',
    nickname: 'スカイブルーズ',
    code: 'SKY',
    color: '#008CFA',
    batters: [
      '蒼井 翔太',
      '風間 陸',
      '朝倉 悠斗',
      '黒瀬 大和',
      '森下 隼人',
      '南 光輝',
      '遠山 翼',
      '水野 健太',
      '神谷 瞬',
    ],
    pitchers: [
      ['氷室 颯', 11, 152, 78],
      ['久保 拓海', 21, 145, 87],
      ['三浦 陽', 15, 157, 62],
    ],
  },
  {
    city: '東京',
    nickname: 'ファルコンズ',
    code: 'FAL',
    color: '#EF354D',
    batters: [
      '望月 要',
      '江藤 優',
      '一ノ瀬 駿',
      '高峰 剛',
      '赤木 圭介',
      '広崎 太一',
      '今村 誠',
      '木戸 守',
      '沢村 光',
    ],
    pitchers: [
      ['神崎 蓮', 18, 155, 84],
      ['安西 一真', 17, 148, 73],
      ['柴田 渉', 14, 150, 71],
    ],
  },
  {
    city: '大阪',
    nickname: 'ブレイヴス',
    code: 'BRV',
    color: '#F8841A',
    batters: [
      '九条 明',
      '白石 聡',
      '日野 貴弘',
      '大浦 直人',
      '岸本 健',
      '藤崎 真人',
      '伊原 啓太',
      '鳥羽 悠',
      '西野 暁',
    ],
    pitchers: [
      ['甲斐 剛史', 19, 156, 72],
      ['夏目 海', 13, 142, 93],
      ['井田 崇', 24, 152, 72],
    ],
  },
  {
    city: '札幌',
    nickname: 'ノースベアーズ',
    code: 'NBS',
    color: '#7158DB',
    batters: [
      '星川 祐希',
      '神田 武',
      '白井 新',
      '岡崎 慎吾',
      '相原 有志',
      '松岡 誠太',
      '藤井 浩介',
      '北島 政樹',
      '丸山 優斗',
    ],
    pitchers: [
      ['雪村 怜', 16, 149, 85],
      ['小早川 淳', 23, 146, 82],
      ['今井 涼', 12, 153, 72],
    ],
  },
  {
    city: '名古屋',
    nickname: 'ライナーズ',
    code: 'LNR',
    color: '#008F83',
    batters: [
      '篠田 翔平',
      '早川 旭',
      '東 陽一',
      '藤森 郷',
      '高柳 健介',
      '長島 和真',
      '村井 秀太',
      '桑田 卓',
      '内海 陸斗',
    ],
    pitchers: [
      ['辻本 遥', 10, 151, 80],
      ['月岡 透', 29, 155, 66],
      ['新井 優一', 20, 148, 78],
    ],
  },
  {
    city: '福岡',
    nickname: 'サンダース',
    code: 'THD',
    color: '#C3920D',
    batters: [
      '橘 晴人',
      '森信 司',
      '川口 悠真',
      '高倉 剣',
      '樋口 隼',
      '上田 良太',
      '立花 涼介',
      '稲葉 大地',
      '青野 渚',
    ],
    pitchers: [
      ['大石 浩太', 18, 153, 78],
      ['真田 海斗', 32, 151, 74],
      ['瀬川 潤', 26, 146, 81],
    ],
  },
];

const player = (name: string, number: number, position: string): Player => ({
  name,
  number,
  position,
  contact: 0,
  power: 0,
  speed: 0,
  control: 0,
  velocity: 0,
  ab: 0,
  hits: 0,
  hr: 0,
  rbi: 0,
  outs: 0,
  k: 0,
  er: 0,
  pitches: 0,
});

export function makeTeams(): Team[] {
  return clubs.map(({ city, nickname, code, color, batters, pitchers }, id) => ({
    id,
    city,
    name: city + nickname,
    code,
    color,
    logo: code[0],
    wins: 0,
    losses: 0,
    draws: 0,
    starter: 0,
    batters: batters.map((name, i) => {
      // Slightly different combinations of contact, power and speed per club.
      const [contact, power, speed] = ratings[i];
      const offset = id === 0 ? 0 : ((i * 5 + id * 3) % 13) - 6;
      return {
        ...player(name, jerseys[i], positions[i]),
        contact: contact + offset,
        power: power - offset,
        speed: speed + offset,
      };
    }),
    pitchers: pitchers.map(([name, number, velocity, control]) => ({
      ...player(name, number, '投手'),
      velocity,
      control,
    })),
  }));
}
