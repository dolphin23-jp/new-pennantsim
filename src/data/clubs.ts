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
  {
    city: '神戸',
    nickname: 'アンカーズ',
    code: 'ANC',
    color: '#1764A7',
    batters: [
      '須磨 晃平',
      '秋山 暖',
      '中西 琢磨',
      '堂島 和也',
      '海老原 淳平',
      '西沢 剛志',
      '辰巳 昇',
      '湊 徹',
      '築山 航太',
    ],
    pitchers: [
      ['明石 健吾', 18, 151, 84],
      ['小田 悠真', 16, 154, 74],
      ['寺本 司', 28, 147, 79],
    ],
  },
  {
    city: '広島',
    nickname: 'クリムゾンズ',
    code: 'CRF',
    color: '#BB204B',
    batters: [
      '木場 隆二',
      '川崎 裕矢',
      '赤松 譲',
      '大林 虎太郎',
      '中山 和弥',
      '向井 隼斗',
      '八木 篤',
      '安芸 智',
      '世良 哲平',
    ],
    pitchers: [
      ['尾崎 直希', 11, 157, 72],
      ['金田 勇樹', 20, 150, 81],
      ['立石 弦', 29, 144, 85],
    ],
  },
  {
    city: '京都',
    nickname: 'ミヤビ',
    code: 'MYB',
    color: '#AD518D',
    batters: [
      '鷹野 蓮斗',
      '八坂 敬',
      '三条 彰人',
      '桐山 洋介',
      '今出 龍馬',
      '古沢 奏太',
      '天城 翔',
      '森本 雅人',
      '丹羽 優樹',
    ],
    pitchers: [
      ['北山 周', 17, 148, 91],
      ['鴨川 翔太', 14, 154, 72],
      ['高宮 順', 22, 151, 72],
    ],
  },
  {
    city: '仙台',
    nickname: 'グリフィンズ',
    code: 'GRF',
    color: '#17854B',
    batters: [
      '泉 悠人',
      '庄司 匠',
      '三沢 陽向',
      '大熊 祐輔',
      '畠山 健人',
      '桜庭 優',
      '青葉 康平',
      '小野寺 公',
      '藤村 拓',
    ],
    pitchers: [
      ['平泉 快', 18, 154, 82],
      ['鳴海 聡太', 19, 146, 83],
      ['白川 葵', 31, 153, 68],
    ],
  },
  {
    city: '千葉',
    nickname: 'ウェイブス',
    code: 'WAV',
    color: '#0089AA',
    batters: [
      '潮見 翔',
      '石崎 慎',
      '黒川 圭吾',
      '海野 浩太郎',
      '高島 誠司',
      '宮坂 健',
      '小森 正人',
      '佐倉 裕太',
      '坂本 翔平',
    ],
    pitchers: [
      ['成田 海里', 16, 152, 80],
      ['高梨 隼人', 13, 143, 92],
      ['片瀬 大樹', 24, 155, 71],
    ],
  },
  {
    city: '埼玉',
    nickname: 'レイダーズ',
    code: 'RDS',
    color: '#3E52AB',
    batters: [
      '武蔵 走',
      '内山 蓮',
      '秋津 英雄',
      '黒田 獅朗',
      '荒川 修平',
      '平井 智紀',
      '飯島 将吾',
      '岩槻 透',
      '相沢 涼太',
    ],
    pitchers: [
      ['風間 玲央', 11, 156, 76],
      ['朝霞 希', 21, 149, 79],
      ['小松 宏樹', 30, 152, 72],
    ],
  },
];

// Uniform and portrait art are always indexed by clubId, regardless of ownership.
export const clubBranding = clubs.map(({ code, color }) => ({ code, color }));

// Saves from the original six-club league use their live index for both purposes.
export const uniformId = (team: Team) => team.clubId ?? team.id;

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

function createClub({ city, nickname, code, color, batters, pitchers }: Club, id: number): Team {
  return {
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
  };
}

/** Six original clubs, in the order expected by existing saves. */
export function makeTeams(): Team[] {
  return clubs.slice(0, 6).map(createClub);
}

/** All roster attributes are computed before moving the owner to slot zero. */
export function makeLeagueTeams(owner = 0): Team[] {
  if (!Number.isInteger(owner) || owner < 0 || owner >= clubs.length) {
    throw new RangeError('球団番号が正しくありません');
  }
  const teams = clubs.map(createClub);
  const [chosen] = teams.splice(owner, 1);
  teams.unshift(chosen);
  return teams.map((team, id) => ({
    ...team,
    id,
    clubId: team.id,
    league: [0, 1, 4, 6, 7, 8].includes(team.id) ? 0 : 1,
  }));
}
