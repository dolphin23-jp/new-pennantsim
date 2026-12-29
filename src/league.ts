import { standings, type Fixture, type Season, type Team } from './engine';

/** The pennant race counts every regular-season game, including interleague.
 * Legacy teams have no league field and still share a single table. */
export function leagueTable(s: Season, league: number = s.teams[0].league ?? 0): Team[] {
  return standings(s).filter((t) => t.league === undefined || t.league === league);
}

/** The interleague championship uses only its own games and run differentials. */
export function interleagueTable(s: Season): Team[] {
  const teams = s.teams.map((t) => ({ ...t, wins: 0, losses: 0, draws: 0 }));
  const schedule = s.schedule.map((day) => day.filter((f) => f.interleague));
  for (const day of schedule) {
    for (const { away, home, runs } of day) {
      if (!runs) continue;
      const margin = runs[0] - runs[1];
      teams[away][margin > 0 ? 'wins' : margin < 0 ? 'losses' : 'draws']++;
      teams[home][margin < 0 ? 'wins' : margin > 0 ? 'losses' : 'draws']++;
    }
  }
  return standings({ ...s, teams, schedule });
}

// Each row gives the Central clubs at home for one interleague series.
// With Pacific opponents rotating one slot backwards each round, both
// leagues get three home series, and no trip exceeds two series even
// across the transitions to/from the regular league schedule.
const interleagueHosts = [
  [2, 3, 4],
  [0, 1, 2],
  [4, 5],
  [0, 1, 3],
  [2, 3, 5],
  [0, 1, 4, 5],
];

function calendarDay(opening: number, series: number, game: number) {
  // Fri–Sun / Tue–Thu. Leave a full week free in July.
  const offset = Math.floor(series / 2) * 7 + (series % 2 ? 4 : 0) + (series >= 33 ? 7 : 0);
  const date = new Date(opening + (offset + game) * 86400000);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日(${'日月火水木金土'[date.getUTCDay()]})`;
}

/** One fixture per club on every game day. Pair clubs by their permanent
 * identities before moving the owner's match to slot zero for the engine. */
export function leagueSchedule(teams: Team[], year: number): Fixture[][] {
  const leagues = [0, 1].map((league) =>
    teams
      .filter((t) => t.league === league)
      .sort((a, b) => a.clubId! - b.clubId!)
      .map((t) => t.id),
  );
  const opening = new Date(Date.UTC(year, 2, 26));
  opening.setUTCDate(26 + ((5 - opening.getUTCDay() + 7) % 7));
  const days: Fixture[][] = [];
  const reverse = year % 2 !== 0;
  // Nine five-round rotations plus six interleague rounds. Rotations 5
  // and 7 have two games per opponent. They shorten the same host's
  // five series to 13 games in total, leaving the other four at 12.
  for (let series = 0; series < 51; series++) {
    const interleague = series >= 19 && series < 25;
    const r = series >= 25 ? series - 6 : series;
    const short = !interleague && [4, 6].includes(Math.floor(r / 5));
    const pairs: [number, number][] = [];
    if (interleague) {
      const k = series - 19;
      for (let i = 0; i < 6; i++) {
        const c = leagues[0][i],
          p = leagues[1][(i - k + 6) % 6];
        pairs.push(interleagueHosts[k].includes(i) ? [p, c] : [c, p]);
      }
    } else {
      for (const [index, league] of leagues.entries()) {
        // Keep one club fixed and rotate the other five around it.
        const ring = (delta: number) => league[1 + ((r + delta + 5) % 5)];
        for (let slot = 0; slot < 3; slot++) {
          const a = slot === 0 ? league[0] : ring(-slot),
            b = ring(slot);
          // Swap two venues at the fixed club to give each team two
          // or three home series even in the odd final rotation.
          const flipAnchor = slot === 0 && (r % 5 === 2 || r % 5 === 3);
          const hostA = ((r + index) % 2 === 1) !== flipAnchor;
          pairs.push(hostA ? [b, a] : [a, b]);
        }
      }
    }
    const owner = pairs.findIndex((pair) => pair.includes(0));
    [pairs[0], pairs[owner]] = [pairs[owner], pairs[0]];
    for (let i = 0; i < (short ? 2 : 3); i++) {
      const date = calendarDay(opening.getTime(), series, i + (short && series % 2 === 0 ? 1 : 0));
      days.push(
        pairs.map(([a, b]) => ({
          away: reverse ? b : a,
          home: reverse ? a : b,
          date,
          runs: null,
          interleague,
        })),
      );
    }
  }
  return days;
}
