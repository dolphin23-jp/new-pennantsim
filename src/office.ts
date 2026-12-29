// All financial figures are in 万円. The owner ledger is separate from
// the match RNG, so opening a management screen cannot reroll a game.
import { started, type Season, type Team, type Player } from './engine';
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
  star: string;
  ace: string;
};
export interface Office {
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
  const homeCrowd =
    report.home === 0
      ? 16800 +
        Math.round((8500 * (t.wins + 2)) / (t.wins + t.losses + 4)) +
        (/\([土日]\)$/.test(report.date) ? 4400 : 0) +
        o.levels.seats * 3000
      : 0;
  o.spectators += homeCrowd;
  // A guaranteed distribution from the league plus a share of gate receipts.
  const income = 65 + Math.round(homeCrowd * 0.018);
  report.gate = { income, spectators: homeCrowd };
  o.income += income;
  o.funds += income;
  o.lastReceipt = income;
  o.accounted = report.day + 1;
  if (finished(s)) {
    o.bonus = grant(report.rank);
    o.funds += o.bonus;
  }
}
export function completeGame(o: Office, s: Season) {
  if (!s.game.over) return;
  const report = recordGame(s);
  if (report) account(o, s, report);
}
export function skip(o: Office, s: Season, count: number) {
  if (!Number.isInteger(count) || count < 1 || finished(s)) return [];
  completeGame(o, s);
  return advance(s, count, (season, report) => account(o, season, report));
}
export function average(p: Player) {
  return p.ab ? (p.hits / p.ab).toFixed(3).replace(/^0/, '') : '—';
}
export function era(p: Player) {
  return p.outs ? ((p.er * 27) / p.outs).toFixed(2) : '—';
}
export function leaders(t: Team) {
  return {
    star: t.batters.slice().sort((a, b) => b.rbi - a.rbi || b.hr - a.hr || b.hits - a.hits)[0],
    ace: t.pitchers.slice().sort((a, b) => b.k - a.k || b.outs - a.outs)[0],
  };
}
export function offseason(o: Office, s: Season) {
  if (!finished(s)) return s;
  completeGame(o, s);
  const { star, ace } = leaders(s.teams[0]);
  const book: YearBook = {
    year: o.year,
    standings: yearResults(s),
    funds: o.funds,
    spectators: o.spectators,
    star: star.name + '　' + average(star) + '　' + star.hr + '本　' + star.rbi + '打点',
    ace: ace.name + '　防御率 ' + era(ace) + '　' + ace.k + '奪三振',
  };
  const fresh = nextYear(s, o.year + 1);
  const prev = o.levels.seats;
  const books = [book, ...o.books];
  const funds = o.funds;
  Object.assign(o, openOffice(o.year + 1), { books, funds });
  o.levels.seats = prev;
  return fresh;
}
