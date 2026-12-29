import { selectLineup } from './academy';
import {
  auto,
  isAvailable,
  makeGame,
  type Fixture,
  type Game,
  type Score,
  type Season,
  type Team,
} from './engine';
import { leagueTable } from './league';
import { allPlayers } from './ledger';

interface PostGame extends Fixture {
  runs: Score;
  hits: Score;
  lines: Game['lines'];
  /** Days from the opening Saturday of the CS. */
  day: number;
}

export interface Series {
  stage: 'first' | 'final' | 'japan';
  league?: number;
  /** For Japan Series, high is the host of games 1 and 2. */
  high: number;
  low: number;
  /** [high, low] including the first-place club's CS advantage. */
  wins: Score;
  games: PostGame[];
  winner?: number;
}

export interface Postseason {
  year: number;
  leaders: [number, number];
  series: Series[];
  live?: Season;
  champion?: number;
}

/** Play the two leagues on the same calendar. Derive the cursor from the
 * completed games so a JSON round trip never loses a reference to a series. */
export function currentSeries(post: Postseason): Series | undefined {
  return post.series
    .filter((s) => s.winner === undefined)
    .sort((a, b) => a.games.length - b.games.length)[0];
}

function gameDay(series: Series) {
  const n = series.games.length;
  if (series.stage === 'first') return n;
  if (series.stage === 'final') return 4 + n;
  // Two weeks after CS opening. Travel after games 2, 5 and (if needed) 8.
  return 14 + n + Number(n >= 2) + Number(n >= 5) + Number(n >= 8);
}

function gameDate(year: number, day: number) {
  const d = new Date(Date.UTC(year, 9, 8));
  d.setUTCDate(8 + (6 - d.getUTCDay()) + day);
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日(${'日月火水木金土'[d.getUTCDay()]})`;
}

function prepareTeam(post: Postseason, team: Team, series: Series, day: number) {
  const last = post.series
    .filter((s) => s.high === team.id || s.low === team.id)
    .flatMap((s) => s.games)
    .at(-1);
  // finishStaff already accounts for the overnight recovery after a game.
  const rest = last ? day - last.day - 1 : 7;
  for (const p of team.pitchers) p.fatigue = Math.max(0, (p.fatigue ?? 0) - 20 * rest);
  for (const p of [...team.batters, ...(team.reserves ?? [])]) {
    const load = !last ? 0 : team.batters.includes(p) ? 4 : -26;
    p.fatigue = Math.max(0, Math.min(100, (p.fatigue ?? 0) + load - 13 * rest));
    if (last && p.injury) p.injury--;
  }
  selectLineup(team);
  // Start a new series with the first rested starter. Within a series,
  // follow the actual starting rotation, even after a manual pitching change.
  const previous = last?.rotation?.[last.away === team.id ? 0 : 1] ?? team.starter;
  const start = series.games.length ? previous + 1 : 0;
  const size = Math.min(6, team.pitchers.length);
  const order = Array.from({ length: size }, (_, i) => (start + i) % size).filter((i) =>
    isAvailable(team.pitchers[i]),
  );
  team.starter = order.find((i) => (team.pitchers[i].fatigue ?? 0) < 50) ?? order[0] ?? 0;
}

function prepareGame(post: Postseason, source: Season, teams = source.teams) {
  const series = currentSeries(post)!;
  const day = gameDay(series);
  const japan = series.stage === 'japan';
  const number = series.games.length + 1;
  const reverse = japan && ((number >= 3 && number <= 5) || number >= 9);
  const home = reverse ? series.low : series.high;
  const away = reverse ? series.high : series.low;
  for (const id of [away, home]) prepareTeam(post, teams[id], series, day);
  post.live = {
    postseason: true,
    noDraw: japan && number >= 8,
    teams,
    seed: source.seed,
    day: 0,
    schedule: [
      [
        {
          away,
          home,
          date: gameDate(post.year, day),
          runs: null,
          round:
            (japan ? '日本シリーズ' : series.stage === 'first' ? 'CSファースト' : 'CSファイナル') +
            ' 第' +
            number +
            '戦',
        },
      ],
    ],
    game: makeGame(),
    buffs: { ...source.buffs },
  };
}

export function startPostseason(season: Season, year: number): Postseason {
  const tables = [leagueTable(season, 0), leagueTable(season, 1)];
  const post: Postseason = {
    year,
    leaders: [tables[0][0].id, tables[1][0].id],
    series: tables.map(([, second, third], league) => ({
      stage: 'first',
      league,
      high: second.id,
      low: third.id,
      wins: [0, 0],
      games: [],
    })),
  };
  // Standings and individual titles are locked. Keep abilities, roster moves,
  // injury absences and strategy, but collect the new stats independently.
  const teams = structuredClone(season.teams);
  for (const team of teams) {
    team.wins = team.losses = team.draws = 0;
    for (const p of allPlayers(team)) {
      p.ab = p.hits = p.hr = p.rbi = p.outs = p.k = p.er = p.pitches = 0;
      p.games = p.starts = p.wins = p.losses = p.saves = p.holds = p.allowedHits = p.allowedBB = 0;
      p.pa = p.bb = p.so = p.sb = p.cs = p.doubles = p.triples = 0;
    }
  }
  prepareGame(post, season, teams);
  return post;
}

function decideSeries(series: Series) {
  const [high, low] = series.wins;
  if (series.stage === 'japan') {
    if (high === 4) series.winner = series.high;
    if (low === 4) series.winner = series.low;
    return;
  }
  // A CS draw consumes a game. The higher seed advances as soon as even
  // losing every remaining game would leave the series tied.
  const left = (series.stage === 'first' ? 3 : 6) - series.games.length;
  if (high >= low + left) series.winner = series.high;
  else if (low > high + left) series.winner = series.low;
}

function advanceStage(post: Postseason, stage: Series['stage']) {
  const completed = post.series.filter((s) => s.stage === stage);
  if (stage === 'first') {
    for (const [league, high] of post.leaders.entries()) {
      post.series.push({
        stage: 'final',
        league,
        high,
        low: completed[league].winner!,
        wins: [1, 0],
        games: [],
      });
    }
  } else if (stage === 'final') {
    const host = post.year % 2;
    post.series.push({
      stage: 'japan',
      high: completed[host].winner!,
      low: completed[1 - host].winner!,
      wins: [0, 0],
      games: [],
    });
  } else {
    post.champion = completed[0].winner;
  }
}

/** Commit either a played or simulated game once, then open the next one. */
export function finishPostGame(post: Postseason): boolean {
  const live = post.live;
  const series = currentSeries(post);
  if (!live?.game.over || !series) return false;
  const fixture = live.schedule[0][0];
  if (!fixture.runs) return false;
  const [away, home] = fixture.runs;
  const { hits, lines } = live.game;
  series.games.push({
    ...fixture,
    runs: [away, home],
    hits: [...hits],
    lines: [[...lines[0]], [...lines[1]]],
    day: gameDay(series),
  });
  if (away !== home) {
    const winner = away > home ? fixture.away : fixture.home;
    series.wins[winner === series.high ? 0 : 1]++;
  }
  decideSeries(series);
  if (!currentSeries(post)) advanceStage(post, series.stage);
  if (post.champion === undefined) prepareGame(post, live);
  else delete post.live;
  return true;
}

export function simulatePost(post: Postseason, mode: 'game' | 'stage' | 'all' | 'owner') {
  const stage = currentSeries(post)?.stage;
  while (post.live) {
    const { away, home } = post.live.schedule[0][0];
    if (!post.live.game.over) {
      if (mode === 'owner' && (away === 0 || home === 0)) return;
      auto(post.live, 'game');
    }
    if (!finishPostGame(post) || mode === 'game') return;
    if (mode === 'stage' && currentSeries(post)?.stage !== stage) return;
  }
}
