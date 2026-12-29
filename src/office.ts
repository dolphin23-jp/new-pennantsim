import { startPostseason, type Postseason, type Series } from './postseason';
import { newLeague, interleagueTable } from './pennant';
import { openMarket, applyMarket, finances, type Market } from './market';
import { snapshot, honors, batterAverage, pitcherEra } from './ledger';
// All financial figures are in 万円. The owner ledger is separate from
// the match RNG, so opening a management screen cannot reroll a game.
import { started, type Season, type Team } from './engine';
import { advance, recordGame, nextYear, yearResults, type GameReport, finished } from './pennant';

export const projects = {
  contact: { title: '打撃コーチ', desc: '全打者のミート', cost: 7000, icon: 'Crosshair' },
  power: { title: '筋力トレーニング', desc: '全打者のパワー', cost: 7500, icon: 'Zap' },
  control: { title: '投手コーチ', desc: '全投手の制球', cost: 8500, icon: 'CircleDot' },
  seats: { title: 'スタンド増設', desc: 'ホームの観客数', cost: 11500, icon: 'Armchair' },
} as const;
export type Project = keyof typeof projects;
export type YearBook = {
  year: number;
  standings: ReturnType<typeof yearResults>;
  funds: number;
  spectators: number;
  roster?: ReturnType<typeof snapshot>;
  awards?: string[];
  moves?: Market['moves'];
  winter?: ReturnType<typeof finances>;
  champion?: number;
  playoff?: Series[];
  exchange?: number;
  star: string;
  ace: string;
};
export const tickets = [
  { name: 'ファン感謝', price: 155 },
  { name: '標準', price: 180 },
  { name: 'プレミアム', price: 235 },
];
export const sponsors = [
  { name: '地元商店街', unit: '人', goal: 1600000, amount: 4800, desc: '主催試合の観客動員' },
  { name: 'スポーツ用品会社', unit: '本', goal: 140, amount: 6500, desc: 'チーム本塁打' },
  { name: '地元放送局', unit: '勝', goal: 76, amount: 8500, desc: 'レギュラーシーズン勝利数' },
];
export function progress(o: Office, t: Team, i: number) {
  return [
    o.spectators,
    [...t.batters, ...(t.reserves ?? [])].reduce((n, p) => n + p.hr, 0),
    t.wins,
  ][i];
}
export function chooseSponsor(o: Office, s: Season, i: number) {
  if (
    o.partner !== undefined ||
    started(s) ||
    s.day >= 10 ||
    s.schedule.length < 140 ||
    !sponsors[i]
  )
    return false;
  o.partner = i;
  return true;
}
export function setPrice(o: Office, s: Season, i: number) {
  if (started(s) || s.game.over || !tickets[i]) return false;
  o.ticket = i;
  return true;
}
export function estimate(o: Office, t: Team, weekend: boolean, price = o.ticket ?? 1) {
  const rate = (t.wins + 2) / (t.wins + t.losses + 4);
  const base = 16800 + Math.round(8500 * rate) + (weekend ? 4400 : 0);
  const demand = [1.2, 1, 0.66 + 0.16 * rate + (weekend ? 0.08 : 0)][price];
  const spectators = Math.min(30000, Math.round(base * demand)) + o.levels.seats * 3000;
  return { spectators, income: 65 + Math.round((spectators * tickets[price].price) / 10000) };
}
export interface Office {
  post?: Postseason;
  plan?: Market;
  partner?: number;
  ticket?: number;
  reward?: number;
  year: number;
  funds: number;
  levels: Record<Project, number>;
  spectators: number;
  income: number;
  expenses: number;
  bonus: number;
  lastReceipt: number;
  accounted: number;
  books: YearBook[];
}
export function openOffice(year = 2026): Office {
  return {
    year,
    funds: 30000,
    levels: { contact: 0, power: 0, control: 0, seats: 0 },
    spectators: 0,
    income: 0,
    expenses: 0,
    bonus: 0,
    lastReceipt: 0,
    accounted: 0,
    books: [],
  };
}
export function price(o: Office, key: Project) {
  return projects[key].cost + o.levels[key] * 3500;
}
export function fund(o: Office, s: Season, key: Project) {
  if (
    !Object.hasOwn(projects, key) ||
    o.levels[key] >= 3 ||
    started(s) ||
    s.game.over ||
    price(o, key) > o.funds
  )
    return false;
  const amount = price(o, key);
  o.funds -= amount;
  o.expenses += amount;
  o.levels[key]++;
  if (key !== 'seats') s.buffs[key] += 2;
  return true;
}
export function grant(rank: number) {
  return [18000, 12000, 9000, 6000, 4500, 3500][rank - 1] ?? 0;
}
export function account(o: Office, s: Season, report: GameReport) {
  if (o.accounted > report.day) return;
  const t = s.teams[0];
  const { spectators: homeCrowd, income } =
    report.home === 0
      ? estimate(o, t, /\([土日]\)$/.test(report.date))
      : { spectators: 0, income: 65 };
  o.spectators += homeCrowd;
  // A guaranteed distribution from the league plus a share of gate receipts.

  report.gate = { income, spectators: homeCrowd };
  o.income += income;
  o.funds += income;
  o.lastReceipt = income;
  o.accounted = report.day + 1;
  if (finished(s)) {
    if (s.schedule.length === 143) o.post ??= startPostseason(s, o.year);
    o.bonus = grant(report.rank);
    o.funds += o.bonus;
    if (o.partner !== undefined) {
      const target = sponsors[o.partner];
      o.reward = progress(o, t, o.partner) >= target.goal ? target.amount : 0;
      o.funds += o.reward;
    }
  }
}
export function completeGame(o: Office, s: Season) {
  if (s.postseason || !s.game.over) return;
  const report = recordGame(s);
  if (report) account(o, s, report);
  if (finished(s) && s.schedule.length === 143) o.post ??= startPostseason(s, o.year);
}
export function skip(o: Office, s: Season, count: number) {
  if (!Number.isInteger(count) || count < 1 || finished(s)) return [];
  completeGame(o, s);
  return advance(s, count, (season, report) => account(o, season, report));
}
export const average = batterAverage,
  era = pitcherEra;
export function leaders(t: Team) {
  return {
    star: [...t.batters, ...(t.reserves ?? [])].sort(
      (a, b) => b.rbi - a.rbi || b.hr - a.hr || b.hits - a.hits,
    )[0],
    ace: t.pitchers.slice().sort((a, b) => b.k - a.k || b.outs - a.outs)[0],
  };
}
export function readyForMarket(o: Office, s: Season) {
  return (
    !s.postseason && finished(s) && (s.schedule.length !== 143 || o.post?.champion !== undefined)
  );
}
// Expand only at a year boundary. The old clubs keep their IDs so every
// archived season, draft move and career remains attached to the right club.
export function expandLeague(next: Season, year: number) {
  if (next.teams.length === 12) return next;
  const full = newLeague(0, year, next.seed);
  next.teams.forEach((team, i) => {
    full.teams[i] = { ...team, clubId: i, league: full.teams[i].league };
  });
  return full;
}
export function offseason(o: Office, s: Season) {
  if (!readyForMarket(o, s)) return s;
  completeGame(o, s);
  const { star, ace } = leaders(s.teams[0]);
  const plan = o.plan ?? openMarket(s, o.year, o.funds);
  const fresh = nextYear(s, o.year + 1);
  const cost = applyMarket(plan, fresh);
  const funds = o.funds - cost;
  const book: YearBook = {
    champion: o.post?.champion,
    playoff: o.post?.series,
    exchange: o.post ? interleagueTable(s)[0].id : undefined,
    roster: s.teams[0].reserves ? snapshot(s.teams[0]) : [],
    awards: honors(s),
    winter: finances(plan),
    moves: plan.moves,
    year: o.year,
    standings: yearResults(s),
    funds,
    spectators: o.spectators,
    star: star.name + '　' + average(star) + '　' + star.hr + '本　' + star.rbi + '打点',
    ace: ace.name + '　防御率 ' + era(ace) + '　' + ace.k + '奪三振',
  };

  const prev = o.levels.seats;
  const books = [book, ...o.books];
  delete o.plan;
  delete o.post;
  delete o.partner;
  delete o.reward;
  delete o.ticket;
  Object.assign(o, openOffice(o.year + 1), { books, funds });
  o.levels.seats = prev;
  return fresh;
}
