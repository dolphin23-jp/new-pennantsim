import { prepareClubs, conditionDay, grow } from './academy';
import { makeLeagueTeams } from './data/clubs';
import { leagueSchedule, leagueTable } from './league';
export { leagueTable, interleagueTable } from './league';
import {
  auto,
  createSeason,
  nextGame,
  type Fixture,
  type Game,
  type Score,
  type Season,
} from './engine';

/** Compact final box score. Like Game, tuples are in visitor / home order. */
export interface GameReport {
  day: number;
  date: string;
  home: number;
  away: number;
  runs: Score;
  hits: Score;
  lines: Game['lines'];
  result: '勝' | '敗' | '分';
  gate?: { income: number; spectators: number };
  notices?: string[];
  beforeRank: number;
  rank: number;
}

export interface YearResult {
  team: number;
  rank: number;
  wins: number;
  losses: number;
  draws: number;
  runsScored: number;
  runsAllowed: number;
}

type OwnerFixture = Fixture & { report?: GameReport };
type AfterGame = (s: Season, report: GameReport) => void;

function schedule(year: number): Fixture[][] {
  const days: Fixture[][] = [];
  const date = new Date(Date.UTC(year, 3, 1));
  // Opening Tuesday in April. Mondays are always travel days.
  date.setUTCDate(1 + ((2 - date.getUTCDay() + 7) % 7));
  // Five double round robins. Each club visits each park for four
  // three-game series and one two-game series, for 14 games per venue.
  for (let cycle = 0; cycle < 5; cycle++) {
    for (let round = 0; round < 10; round++) {
      // The field rotates around club 0. Shift opponents two slots and
      // switch venues each cycle so no club travels for more than six games.
      const rotate = (offset: number) => 1 + ((round + 2 * cycle + offset + 5) % 5);
      const reverse = (round + cycle) % 2 === 1;
      const length = cycle === 4 ? 2 : 3;
      for (let i = 0; i < length; i++) {
        const weekday = '日月火水木金土'[date.getUTCDay()];
        const label = `${date.getUTCMonth() + 1}月${date.getUTCDate()}日(${weekday})`;
        days.push(
          [0, 1, 2].map((slot) => {
            const a = slot === 0 ? 0 : rotate(-slot);
            const b = rotate(slot);
            return { away: reverse ? b : a, home: reverse ? a : b, date: label, runs: null };
          }),
        );
        date.setUTCDate(date.getUTCDate() + (date.getUTCDay() === 0 ? 2 : 1));
      }
    }
  }
  return days;
}

export function newLeague(owner = 0, year = 2026, seed?: number): Season {
  const s = createSeason(seed);
  s.teams = makeLeagueTeams(owner);
  s.schedule = leagueSchedule(s.teams, year);
  prepareClubs(s, year);
  return s;
}

/** Retained for existing six-club saves. */
export function newPennant(year = 2026, seed?: number): Season {
  const s = createSeason(seed);
  s.schedule = schedule(year);
  prepareClubs(s, year);
  return s;
}

export function finished(s: Season) {
  return s.day === s.schedule.length - 1 && s.game.over;
}

export function reportAt(s: Season, day: number) {
  const fixture: OwnerFixture | undefined = s.schedule[day]?.[0];
  return fixture?.report;
}

export function reports(s: Season): GameReport[] {
  return s.schedule.flatMap(([fixture]: OwnerFixture[]) => fixture.report ?? []);
}

export function yearResults(s: Season): YearResult[] {
  const runsScored = s.teams.map(() => 0);
  const runsAllowed = s.teams.map(() => 0);
  for (const games of s.schedule) {
    for (const { away, home, runs } of games) {
      if (!runs) continue;
      runsScored[away] += runs[0];
      runsScored[home] += runs[1];
      runsAllowed[away] += runs[1];
      runsAllowed[home] += runs[0];
    }
  }
  const tables =
    s.teams[0].league === undefined ? [leagueTable(s)] : [leagueTable(s, 0), leagueTable(s, 1)];
  return tables.flatMap((table) =>
    table.map(({ id, wins, losses, draws }, i) => ({
      team: id,
      rank: i + 1,
      wins,
      losses,
      draws,
      runsScored: runsScored[id],
      runsAllowed: runsAllowed[id],
    })),
  );
}

function ownerRank(s: Season) {
  return leagueTable(s).findIndex((t) => t.id === 0) + 1;
}

// Older saves contain final scores but no recorded rank. Rewind the
// standings by one game day for the first new report on such a save.
function previousRank(s: Season) {
  if (s.day === 0 && s.teams[0].league === undefined) return 1;
  const last = reportAt(s, s.day - 1);
  if (last) return last.rank;
  const teams = s.teams.map((team) => ({ ...team }));
  for (const { away, home, runs } of s.schedule[s.day]) {
    if (!runs) continue;
    teams[away][runs[0] > runs[1] ? 'wins' : runs[0] < runs[1] ? 'losses' : 'draws']--;
    teams[home][runs[1] > runs[0] ? 'wins' : runs[1] < runs[0] ? 'losses' : 'draws']--;
  }
  return ownerRank({ ...s, teams, schedule: s.schedule.slice(0, s.day) });
}

/** Capture once, after all games are settled and before nextGame. */
export function recordGame(s: Season): GameReport | undefined {
  const f: OwnerFixture = s.schedule[s.day][0];
  if (!s.game.over || !f.runs || f.report) return;
  const margin = (f.runs[0] - f.runs[1]) * (f.away === 0 ? 1 : -1);
  const report: GameReport = {
    day: s.day,
    date: f.date,
    home: f.home,
    away: f.away,
    runs: [...f.runs],
    hits: [...s.game.hits],
    lines: [[...s.game.lines[0]], [...s.game.lines[1]]],
    result: margin > 0 ? '勝' : margin < 0 ? '敗' : '分',
    beforeRank: previousRank(s),
    rank: ownerRank(s),
  };
  if (s.teams[0].reserves) {
    const notices = conditionDay(s);
    if (notices.length) report.notices = notices;
  }
  f.report = report;
  return report;
}

/** Complete count more games, continuing any partial at-bat.
 * Stop at the next first pitch or keep the final box score at year's end. */
export function advance(s: Season, count = 1, afterGame?: AfterGame): GameReport[] {
  const results: GameReport[] = [];
  const total = Math.floor(count);
  while (results.length < total && !finished(s)) {
    if (s.game.over) {
      recordGame(s);
      nextGame(s);
    }
    auto(s, 'game');
    const report = recordGame(s);
    if (!report) throw new Error('試合結果を記録できませんでした。');
    results.push(report);
    afterGame?.(s, report);
    nextGame(s);
  }
  return results;
}

/** day is the zero-based index of the last fixture to complete, inclusive. */
export function advanceThrough(s: Season, day: number, afterGame?: AfterGame) {
  return advance(s, day - s.day + (s.game.over ? 0 : 1), afterGame);
}

/** New schedule and cleared records. The winter market can replace the projected roster. */
export function nextYear(s: Season, year: number): Season {
  if (!finished(s)) return s;
  const owner = s.teams[0].clubId;
  const next = owner === undefined ? newPennant(year, s.seed) : newLeague(owner, year, s.seed);
  const old = structuredClone(s.teams);
  if (!old[0].reserves) prepareClubs({ ...next, teams: old }, year - 1);
  for (const team of next.teams) {
    const previous = old[team.id];
    team.batters = previous.batters.map((p) => grow(p));
    team.reserves = previous.reserves!.map((p) => grow(p));
    team.pitchers = previous.pitchers.map((p) => grow(p));
    team.hook = previous.hook ?? 'normal';
  }
  return next;
}
