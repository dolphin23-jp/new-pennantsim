import { leagueTable } from './pennant';
import { grow, isPitcher, overall, prepareClubs, salary } from './academy';
import { allPlayers as roster, payroll } from './ledger';
import { standings, type Player, type Season, type Team } from './engine';

export type Move = {
  team: number;
  kind: '引退' | '契約満了' | '1巡目' | '2巡目' | 'FA' | '見送り';
  out?: string;
  in?: string;
  fee: number;
};
/** Detached, JSON-safe next-year roster. The final game, standings and all
 * statistics in the source season remain unchanged even during the draft. */
export type Market = {
  year: number;
  round: 1 | 2 | 3;
  order: number[];
  teams: Team[];
  draft: Player[];
  fa: Player[];
  moves: Move[];
  funds: number;
  bonus: number;
};

const id = (p: Player) => p.pro!.id;
const pay = (p: Player) => p.pro!.salary;
const limit = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max));

// The sponsor pays annual wages only. Unused coverage can't pay signing bonuses.
function budget(funds: number, payroll: number, bonus: number) {
  const subsidy = Math.min(30000, payroll);
  const cost = payroll - subsidy + bonus;
  return { payroll, subsidy, bonus, cost, remaining: funds - cost };
}
export function finances(m: Market) {
  return budget(m.funds, payroll(m.teams[0]), m.bonus);
}
export function signingFee(p: Player) {
  const rookie = p.number === 0 && id(p).startsWith('draft:');
  return rookie ? 1000 + Math.max(0, p.pro!.ceiling - 75) * 150 : Math.round(pay(p) * 0.12) * 10;
}

const surnames =
  '安達 石崎 太田 小林 鈴木 佐藤 田島 多田 新田 根本 野上 森田 大沢 吉沢 鶴田 塚本 泉 川村 浜田 三上 渡部 鎌田 竹田 片山 矢島 堂本 早坂 岩田 丸山 横田 奥村 藤本 植木 伊東 岡崎 斎藤 滝沢 渡辺 酒井 笹川 木下 池田 後藤 柏木 工藤 伊藤 内田 吉野 富永 島崎 熊谷 塩谷'.split(
    ' ',
  );
const given =
  '真司 翼 俊一 明 諒 大地 浩平 篤志 隼斗 駿太 海翔 大樹 健斗 直人 陽介 誠也 拓郎 浩二 歩 和也 広樹 理人 和真 颯太 航 蓮 勇太 諒介 朝陽 翔 生真 優志 翔平 晃 樹 大貴 優斗 崇史 雄大 佑斗 岳 夏樹 亮太 誠 成海 翔真 颯人 涼太 智也 千尋'.split(
    ' ',
  );
const positions = [
  '捕手',
  '一塁手',
  '二塁手',
  '三塁手',
  '遊撃手',
  '左翼手',
  '中堅手',
  '右翼手',
  '指名打者',
];

function playerPool(m: Market, seed: number) {
  // Separate generator, stable across reloads and independent of in-game rolls.
  let state = (seed ^ Math.imul(m.year, 0x9e3779b9)) >>> 0;
  const random = (lo: number, hi: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return lo + Math.floor((state / 2 ** 32) * (hi - lo + 1));
  };
  const used = new Set(m.teams.flatMap(roster).map((p) => p.name));
  let serial = 0;
  const create = (kind: 'draft' | 'fa' | 'farm', position: string): Player => {
    let n = random(0, surnames.length * given.length - 1);
    let name: string;
    do {
      name = surnames[n % surnames.length] + ' ' + given[Math.floor(n / surnames.length)];
      n = (n + 1) % (given.length * surnames.length);
    } while (used.has(name));
    used.add(name);
    const pitcher = position === '投手';
    const rookie = kind === 'draft',
      farm = kind === 'farm';
    const age = rookie
      ? [18, 18, 22, 22, 24][random(0, 4)]
      : farm
        ? random(19, 24)
        : random(27, 34);
    const grade = farm ? random(49, 58) : rookie ? random(56, 68) + age - 18 : random(69, 82);
    const style = random(-13, 13);
    const p: Player = {
      name,
      number: 0,
      position,
      contact: pitcher ? 0 : grade - style,
      power: pitcher ? 0 : grade + style,
      speed: pitcher ? 0 : limit(grade + random(-14, 16), 38, 97),
      control: pitcher ? grade - style : 0,
      velocity: pitcher ? limit(150 + Math.round((grade + style - 75) / 2), 133, 159) : 0,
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
      pro: {
        id: kind + ':' + m.year + ':' + serial++,
        age,
        ceiling: 99,
        salary: 500,
        focus: 'balance',
      },
    };
    const upside = rookie
      ? random(9, 18) + Math.max(0, 22 - age)
      : farm
        ? random(8, 14)
        : random(0, 4);
    p.pro!.ceiling = Math.min(97, overall(p) + upside);
    p.pro!.salary = farm ? 500 : rookie ? limit(salary(p), 500, 1100) : salary(p);
    return p;
  };
  return { create, random };
}

function replace(
  m: Market,
  t: Team,
  old: Player,
  incoming: Player,
  kind: Move['kind'],
  fee: number,
) {
  const group = [t.batters, t.reserves!, t.pitchers].find((players) => players.includes(old))!;
  const position = group === t.batters ? old.position : incoming.position;
  group[group.indexOf(old)] = { ...incoming, number: old.number, position };
  m.moves.push({ team: t.id, kind, out: old.name, in: incoming.name, fee });
  if (t.id === 0) m.bonus += fee;
}

// Prefer replacing a declining veteran over cutting a young prospect with
// room to grow. Preserve a regular's spot unless the recruit can start there.
function retention(p: Player) {
  const { age, ceiling } = p.pro!;
  const skill = overall(p);
  return (
    skill +
    Math.max(0, ceiling - skill) * limit((30 - age) / 15, 0, 0.5) -
    Math.max(age - 30, 0) * 1.2
  );
}
function options(m: Market, t: Team, candidate: Player) {
  const newNames = new Set(
    m.moves
      .filter((move) => move.team === t.id && ['1巡目', '2巡目', 'FA'].includes(move.kind))
      .map((move) => move.in),
  );
  const cost = (p: Player) => {
    const gap = overall(p) - overall(candidate);
    const keepStarter = t.batters.includes(p) ? Math.max(0, gap) * 1.2 : 0;
    const fit = p.position === candidate.position ? 2 : 0;
    return retention(p) + keepStarter - fit;
  };
  return roster(t)
    .filter((p) => isPitcher(p) === isPitcher(candidate) && !newNames.has(p.name))
    .sort((a, b) => cost(a) - cost(b));
}
export function targets(m: Market, candidate: Player): Player[] {
  return options(m, m.teams[0], candidate);
}

function choice(m: Market, candidateId: string, outId: string) {
  const p = (m.round === 3 ? m.fa : m.draft).find((player) => id(player) === candidateId);
  if (!p) return;
  const out = targets(m, p).find((player) => id(player) === outId);
  if (!out) return;
  const fee = signingFee(p);
  const account = budget(m.funds, payroll(m.teams[0]) + pay(p) - pay(out), m.bonus + fee);
  return { p, out, account };
}
export function projected(m: Market, candidateId: string, outId: string) {
  return choice(m, candidateId, outId)?.account;
}

function hire(m: Market, t: Team, p: Player, out: Player) {
  const draft = m.round !== 3;
  const pool = draft ? m.draft : m.fa;
  pool.splice(pool.indexOf(p), 1);
  replace(m, t, out, p, draft ? (m.round === 1 ? '1巡目' : '2巡目') : 'FA', signingFee(p));
  // Veteran non-tenders from other clubs join the open market for one winter.
  if (draft && t.id !== 0 && out.pro!.age >= 25 && overall(out) >= 62) m.fa.push(out);
}

// One entry per turn, including passes. The cursor can be reconstructed from
// the transaction log without keeping a mutable turn pointer in the save.
function nextPick(m: Market) {
  return m.moves.filter((x) => x.kind === '1巡目' || x.kind === '2巡目' || x.kind === '見送り')
    .length;
}

// Recent standings affect CPU clubs' renewals and veteran recruitment, but a
// last-place team can rebuild from its earlier picks on a smaller payroll.
function cap(m: Market, team: number) {
  return team === 0
    ? 30000 + m.funds
    : 55500 + Math.round((7000 * m.order.indexOf(team)) / (m.order.length - 1));
}

function best(m: Market, t: Team) {
  const veteran = m.round === 3;
  let top: { p: Player; out: Player; score: number } | undefined;
  const current = payroll(t);
  for (const p of veteran ? m.fa : m.draft) {
    if (m.moves.some((move) => move.team === t.id && move.out === p.name)) continue;
    const fee = signingFee(p);
    for (const out of options(m, t, p)) {
      const wages = current + pay(p) - pay(out);
      if (wages > cap(m, t.id)) continue;
      if (!t.id && budget(m.funds, wages, m.bonus + fee).remaining < 0) continue;
      const gap = overall(p) - overall(out);
      const starting = !t.reserves!.includes(out);
      const impact = starting ? gap * 0.42 : 0;
      const future = retention(p) - retention(out);
      const fit = out.position === p.position && !isPitcher(p) ? 2 : 0;
      const score = future + impact + fit - (pay(p) - pay(out) + fee * 0.2) / 1500;
      if (veteran && (!starting || gap < 5 || score < 4)) continue;
      if (!top || score > top.score) top = { p, out, score };
    }
  }
  return top;
}

function advance(m: Market) {
  const count = m.order.length;
  for (let pick = nextPick(m); pick < count * 2; pick++) {
    m.round = pick < count ? 1 : 2;
    const team = m.order[pick % count];
    if (team === 0) return;
    const t = m.teams[team],
      pair = best(m, t);
    if (pair) hire(m, t, pair.p, pair.out);
    else m.moves.push({ team, kind: '見送り', fee: 0 });
  }
  m.round = 3;
  for (const team of m.order) {
    if (!team) continue;
    const t = m.teams[team],
      pair = best(m, t);
    if (pair) hire(m, t, pair.p, pair.out);
  }
  m.fa.sort((a, b) => overall(b) - overall(a));
}

export function openMarket(s: Season, year: number, funds: number): Market {
  const teams = structuredClone(s.teams);
  // Legacy ten-game saves need full rosters in the first 140-game year too.
  prepareClubs({ ...s, teams }, year, true);
  const other = leagueTable(s, 1);
  const order =
    teams.length === 12
      ? leagueTable(s, 0).flatMap((t, i) => (year % 2 ? [other[i], t] : [t, other[i]]))
      : standings(s);
  const m: Market = {
    year,
    teams,
    order: order.map((t) => t.id).reverse(),
    draft: [],
    fa: [],
    moves: [],
    funds: Math.max(0, funds),
    bonus: 0,
    round: 1,
  };
  const { create, random } = playerPool(m, s.seed);
  for (const t of teams) {
    t.batters = t.batters.map(grow);
    t.reserves = t.reserves!.map(grow);
    t.pitchers = t.pitchers.map(grow);
    t.wins = t.losses = t.draws = t.starter = 0;
    delete t.cover;
    for (const p of roster(t)) {
      const age = p.pro!.age;
      // A productive veteran may stay through age 40. Players losing a
      // regular spot in their mid-thirties have a greater chance of retiring.
      const risk = 6 * (age - 32) + limit(72 - overall(p), -6, 15);
      if (age > 40 || (age >= 33 && random(1, 100) <= risk)) {
        replace(m, t, p, create('farm', p.position), '引退', 0);
      }
    }
    // When a club cannot meet renewal costs, let expensive veterans leave
    // and promote farm players. The fallback roster costs 22 × 500 万円.
    while (payroll(t) > cap(m, t.id)) {
      const [out] = roster(t)
        .filter((p) => pay(p) > 500)
        .sort((a, b) => retention(a) - retention(b) - (pay(a) - pay(b)) / 55);
      replace(m, t, out, create('farm', out.position), '契約満了', 0);
      if (t.id !== 0) m.fa.push(out);
    }
  }
  for (let i = 0; i < teams.length * 2 + 8; i++)
    m.draft.push(create('draft', i % 2 ? '投手' : positions[(i >> 1) % positions.length]));
  m.draft.sort((a, b) => retention(b) - retention(a));
  for (let i = 0; i < teams.length * 2; i++)
    m.fa.push(create('fa', i % 2 ? '投手' : positions[random(0, 8)]));
  advance(m);
  return m;
}

export function sign(m: Market, candidateId: string, outId: string) {
  const pair = choice(m, candidateId, outId);
  if (!pair || pair.account.remaining < 0) return false;
  hire(m, m.teams[0], pair.p, pair.out);
  if (m.round === 3) m.fa = [];
  else advance(m);
  return true;
}

export function pass(m: Market) {
  if (m.round === 3) return false;
  m.moves.push({ team: 0, kind: '見送り', fee: 0 });
  advance(m);
  return true;
}

export function autoMarket(m: Market) {
  while (m.round !== 3) {
    const pair = best(m, m.teams[0]);
    if (pair && pair.score > 0) sign(m, id(pair.p), id(pair.out));
    else pass(m);
  }
}

export function applyMarket(m: Market, next: Season) {
  autoMarket(m);
  next.teams = structuredClone(m.teams);
  return finances(m).cost;
}
