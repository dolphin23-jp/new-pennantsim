import { started, type Player, type Season, type Team } from './engine';

export const focusLabels = {
  balance: '総合',
  contact: 'ミート',
  power: 'パワー',
  speed: '走力',
  control: '制球',
  velocity: '球速',
};
export type Focus = keyof typeof focusLabels;
export interface Profile {
  id: string;
  age: number;
  ceiling: number;
  /** Annual contract in 万円. */
  salary: number;
  focus: Focus;
}

declare module './engine' {
  interface Player {
    pro?: Profile;
  }
  interface Team {
    reserves?: Player[];
    /** Cover jersey -> regular jersey. A batting order change can move either slot. */
    cover?: Record<number, number>;
  }
}

const bound = (n: number, min = 0, max = 99) => Math.max(min, Math.min(max, Math.round(n)));
export const isPitcher = (p: Player) => p.position === '投手';
export function overall(p: Player) {
  return bound(
    isPitcher(p)
      ? 0.55 * p.control + 0.45 * (75 + 2 * (p.velocity - 150))
      : 0.45 * p.contact + 0.35 * p.power + 0.2 * p.speed,
  );
}

export function training(p: Player): Focus[] {
  return isPitcher(p)
    ? ['balance', 'control', 'velocity']
    : ['balance', 'contact', 'power', 'speed'];
}
export function setFocus(p: Player, focus: Focus) {
  if (!p.pro || !training(p).includes(focus)) return false;
  p.pro.focus = focus;
  return true;
}

export function salary(p: Player) {
  const production = isPitcher(p) ? p.k * 1.4 + p.outs * 0.35 : p.hr * 8 + p.rbi + p.hits * 0.7;
  const value = 500 + 3 * Math.max(0, overall(p) - 55) ** 2 + production;
  return bound(value / 10, 50, 400) * 10;
}

// Independent of the match RNG. Reloading or opening a profile cannot reroll growth.
function luck(id: string) {
  let n = 0;
  for (const ch of id) n = (Math.imul(n, 31) + ch.charCodeAt(0)) | 0;
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function profile(p: Player, id: string, age: number): Profile {
  return {
    id,
    age,
    salary: salary(p),
    focus: 'balance',
    ceiling: bound(overall(p) + Math.max(0, 29 - age) * 1.4 + 2 + luck(id) * 6),
  };
}
const names = [
  '宮本 直哉,安藤 圭,大崎 誠,稲垣 迅,西川 雅也,相田 侑,吉沢 理人,石原 良,真鍋 聡,山本 蓮司',
  '益田 昌,福島 隆,村上 孝太,井口 晃,平山 愛斗,滝川 亮,前川 新太,赤松 誠也,小林 光,横田 潤',
  '米田 和樹,天野 祥,河本 圭太,水島 直人,長岡 渉,深谷 尚樹,森野 達也,木下 透,内田 政人,梶原 駿',
  '松田 真,中里 望,大原 奏,榊原 宏,荒井 仁,富田 航,佐々木 大地,牧田 新,花田 昌吾,滝口 大',
  '坂井 勇,谷口 大和,橋本 将,北村 剛,山岸 光太,小宮 颯太,岩田 剛志,西山 優平,島崎 修,岸本 碧',
  '本田 翔,長谷 謙,神山 正幸,片岡 翼,武田 直,中田 林太郎,葛西 純,西岡 涼,柏木 新也,石井 聡',
  '藤原 勇人,六甲 晴,瀬戸 祥太,藤川 和,有馬 俊,宮川 光一,植村 陸,森岡 隆,住吉 充,兵頭 直',
  '宮島 武志,高橋 直紀,三原 京,大塚 創,吉川 聡,西尾 祐介,寺田 翼,尾道 亮,小林 侑太,福田 堅',
  '辻 雅也,新田 衛,藤岡 芳樹,富永 巧,浅井 洋輔,中島 健,久我 悠,寺町 瞬,桂 誠,水谷 勝',
  '佐藤 翔太,奥山 譲,菅原 隆之,泉田 廉,熊谷 碧,石川 俊太,遠藤 力,斎藤 徹,片平 智,半田 隼',
  '市原 祐,松戸 和真,古谷 勇,浦田 颯人,長谷川 拓,村田 亮介,杉本 一,館山 潤,安田 健太,加藤 宏',
  '星野 慶,新座 旭,吉村 裕太,関口 晃,北原 聖,吉井 翔,長瀬 京介,宮原 勇樹,安井 隼人,越野 蓮太',
];
const bats = [
  [62, 54, 58],
  [69, 53, 77],
  [57, 73, 61],
  [66, 57, 86],
];
const arms = [
  [147, 72],
  [150, 66],
  [144, 76],
  [149, 72],
  [153, 73],
  [155, 76],
];
const clearStats = () => ({
  ab: 0,
  hits: 0,
  hr: 0,
  rbi: 0,
  outs: 0,
  k: 0,
  er: 0,
  pitches: 0,
  fatigue: 0,
  injury: 0,
});

/** Also upgrades in-progress 140-game saves. Append only, preserving identities,
 * pitcher indices, baserunners, live counts and training already in the save. */
export function prepareClubs(s: Season, year: number, legacy = false) {
  if (s.schedule.length < 140 && !legacy) return;
  for (const t of s.teams) {
    const bench = (t.reserves ??= []);
    const clubId = t.clubId ?? t.id;
    const namesForTeam = names[clubId].split(',');
    for (let i = bench.length; i < bats.length; i++) {
      const [contact, power, speed] = bats[i];
      const offset = ((5 * i + 3 * clubId) % 9) - 4;
      bench.push({
        ...clearStats(),
        name: namesForTeam[i],
        number: 51 + i,
        position: ['捕手', '二塁手', '一塁手', '中堅手'][i],
        contact: contact + offset,
        power: power - offset,
        speed: speed + offset,
        control: 0,
        velocity: 0,
      });
    }
    for (let i = t.pitchers.length - 3; i < arms.length; i++) {
      const [velocity, control] = arms[i];
      const offset = ((3 * i + 2 * clubId) % 5) - 2;
      t.pitchers.push({
        ...clearStats(),
        name: namesForTeam[4 + i],
        number: 61 + i,
        position: '投手',
        velocity: velocity + offset,
        control: control - 2 * offset,
        contact: 0,
        power: 0,
        speed: 0,
      });
    }
    for (const p of [...t.batters, ...bench, ...t.pitchers]) {
      if (p.pro) continue;
      const id = year + '-' + t.code + '-' + p.number;
      const age =
        p.number === 7
          ? 22
          : Math.floor(luck(id + ':age') * (bench.includes(p) ? 8 : 14)) +
            (bench.includes(p) ? 19 : 21);
      p.pro = profile(p, id, age);
      p.fatigue ??= 0;
      p.injury ??= 0;
    }
  }
}

/** Preserve the field position assigned to each lineup slot, including catcher. */
function exchange(team: Team, i: number, j: number) {
  const bench = team.reserves!;
  const current = team.batters[i],
    replacement = bench[j];
  [current.position, replacement.position] = [replacement.position, current.position];
  [team.batters[i], bench[j]] = [replacement, current];
}
export function promote(s: Season, activeIndex: number, reserveIndex: number): boolean {
  const team = s.teams[0],
    active = team.batters[activeIndex],
    sub = team.reserves?.[reserveIndex];
  if (started(s) || s.game.over || !active || !sub || sub.injury) return false;
  // Manual choices supersede pending returns involving these two players.
  if (team.cover) {
    for (const [key, value] of Object.entries(team.cover)) {
      if (Number(key) === active.number || value === sub.number) delete team.cover[Number(key)];
    }
  }
  exchange(team, activeIndex, reserveIndex);
  return true;
}

function restore(t: Team) {
  const resting = new Set<number>();
  for (const [key, value] of Object.entries(t.cover ?? {})) {
    const i = t.batters.findIndex((b) => b.number === Number(key));
    const j = t.reserves!.findIndex((b) => b.number === value);
    if (i < 0 || j < 0) continue;
    resting.add(value);
    exchange(t, i, j);
  }
  delete t.cover;
  return resting;
}

/** Process the actual lineup once after a game, then select the next lineup.
 * Bench players rest; a Monday off adds recovery to both groups. */
export function conditionDay(s: Season): string[] {
  const events: string[] = [];
  if (!s.game.over || s.schedule.length < 140) return events;
  const travel = s.schedule[s.day][0].date.endsWith('(日)') ? 13 : 0;
  const last = s.day === s.schedule.length - 1;
  for (const t of s.teams) {
    const bench = t.reserves;
    if (!bench?.length) continue;
    const announce = (msg: string) => {
      if (!t.id) events.push(msg);
    };
    for (const p of bench) {
      p.fatigue = bound((p.fatigue ?? 0) - 26 - travel, 0, 100);
      if (p.injury) {
        p.injury--;
        if (!p.injury) announce(p.name + ' が故障から復帰');
      }
    }
    let available = bench.filter((p) => !p.injury).length;
    for (const p of t.batters) {
      const key = [s.seed, s.day, p.pro!.id].join(':');
      const load =
        3 + Math.floor(3 * luck(key)) + Number(p.position === '捕手') + Number(p.pro!.age >= 32);
      const tired = bound((p.fatigue ?? 0) + load, 0, 100);
      p.fatigue = Math.max(0, tired - travel);
      const risk = 0.0013 * (1 + Math.max(0, tired - 50) / 25);
      if (last || !available || luck(key + ':injury') >= risk) continue;
      const severity = luck(key + ':severity');
      const absence = severity < 0.75 ? [2, 5] : severity < 0.97 ? [8, 11] : [22, 18];
      p.injury = absence[0] + Math.floor(luck(key + ':absence') * absence[1]);
      available--;
      announce(p.name + ' が負傷、全治' + p.injury + '試合');
    }

    if (last) restore(t);
    else selectLineup(t, announce);
  }
  return events;
}

/** Rebuild the lineup for the next regular or postseason game. */
export function selectLineup(t: Team, announce: (msg: string) => void = () => {}) {
  const bench = t.reserves;
  if (!bench?.length) return;
  // First restore the owner's preferred nine. Rebuild temporary assignments
  // with injuries taking priority, so overlapping injuries cannot strand a club.
  const resting = restore(t);
  const lineup = t.batters
    .map((p, i) => ({ p, i }))
    .sort(
      (a, b) => (b.p.injury ?? 0) - (a.p.injury ?? 0) || (b.p.fatigue ?? 0) - (a.p.fatigue ?? 0),
    );
  const candidates = bench.filter((p) => !p.injury);
  for (const { p, i } of lineup) {
    if (!p.injury && p.fatigue! < (resting.has(p.number) ? 35 : 76)) continue;
    // Prefer a familiar position unless another healthy player has a clear edge.
    const fit = (b: Player) =>
      overall(b) + (p.position === b.position ? 10 : 0) - (b.fatigue ?? 0) * 0.4;
    candidates.sort((a, b) => fit(b) - fit(a));
    const sub = candidates.shift();
    if (!sub) break;
    const cover = (t.cover ??= {});
    cover[sub.number] = p.number;
    exchange(t, i, bench.indexOf(sub));
    if (!resting.has(p.number))
      announce((p.injury ? '代役' : '休養') + '　' + p.name + ' → ' + sub.name);
  }
}

/** New object with no remaining season totals, injuries, fatigue or pitching decisions. */
export function grow(p: Player): Player {
  const pro = p.pro ?? profile(p, p.name + '-' + p.number, 26);
  const next: Player = {
    ...clearStats(),
    name: p.name,
    number: p.number,
    position: p.position,
    speed: p.speed,
    power: p.power,
    contact: p.contact,
    velocity: p.velocity,
    control: p.control,
    pro: { ...pro, age: pro.age + 1, salary: salary(p) },
  };
  const pitch = isPitcher(p);
  const age = pro.age;
  const playingTime = Math.min(1, pitch ? p.outs / 210 : p.ab / 400);
  const peak = 27 + Math.floor(luck(pro.id + ':peak') * 4);
  const pace =
    age < peak - 3
      ? 2.2 + playingTime
      : age < peak
        ? 1 + playingTime
        : age < peak + 2
          ? 0
          : -Math.min(6, 1 + 0.65 * (age - peak - 2));
  const gap = Math.max(0, pro.ceiling - overall(p));
  // Live milestones remain useful during the season. Near peak age they
  // count toward, rather than on top of, the annual development budget.
  const milestones = {
    contact: Math.floor(p.hits / 42),
    power: Math.floor(p.hr / 14),
    control: Math.floor(p.k / 70),
    velocity: 0,
    speed: 0,
  };
  for (const stat of training(p)) {
    if (stat === 'balance') continue;
    const focus = pro.focus === 'balance' ? 0 : pro.focus === stat ? (pace > 0 ? 2 : 1) : -1;
    const noise = luck(pro.id + ':' + age + ':' + stat) - 0.5;
    const gain = Math.min(gap, pace + focus + noise) - milestones[stat] * (age >= peak ? 1 : 0.5);
    next[stat] =
      stat === 'velocity' ? bound(p.velocity + gain / 2, 130, 166) : bound(p[stat] + gain, 32);
  }
  return next;
}
