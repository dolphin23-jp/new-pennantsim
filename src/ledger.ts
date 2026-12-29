import type { Team, Player, Season } from './engine';
import { overall } from './academy';

export function allPlayers(t: Team) {
  return [...t.batters, ...(t.reserves ?? []), ...t.pitchers];
}
export const innings = (outs: number) => Math.floor(outs / 3) + '.' + (outs % 3);
export function payroll(t: Team) {
  return allPlayers(t).reduce((a, p) => a + (p.pro?.salary ?? 0), 0);
}
export const batterAverage = (p: Player) =>
  p.ab ? (p.hits / p.ab).toFixed(3).replace(/^0/, '') : '—';
export const pitcherEra = (p: Player) => (p.outs ? ((p.er * 27) / p.outs).toFixed(2) : '—');
export const awards = [
  {
    title: '首位打者',
    arm: false,
    metric: '打率',
    value: (p: Player, n: number) =>
      p.ab && (p.pa ?? p.ab) >= Math.round(n * 3.1) ? p.hits / p.ab : undefined,
    show: batterAverage,
  },
  {
    title: '本塁打王',
    arm: false,
    metric: '本塁打',
    value: (p: Player) => p.hr || undefined,
    show: (p: Player) => p.hr + '本',
  },
  {
    title: '打点王',
    arm: false,
    metric: '打点',
    value: (p: Player) => p.rbi || undefined,
    show: (p: Player) => p.rbi + '点',
  },
  {
    title: '盗塁王',
    arm: false,
    metric: '盗塁',
    value: (p: Player) => p.sb || undefined,
    show: (p: Player) => p.sb + '個',
  },
  {
    title: '最優秀防御率',
    arm: true,
    metric: '防御率',
    value: (p: Player, n: number) => (p.outs && p.outs >= 3 * n ? -p.er / p.outs : undefined),
    show: pitcherEra,
  },
  {
    title: '最多勝',
    arm: true,
    metric: '勝利',
    value: (p: Player) => p.wins || undefined,
    show: (p: Player) => p.wins + '勝',
  },
  {
    title: '最多奪三振',
    arm: true,
    metric: '奪三振',
    value: (p: Player) => p.k || undefined,
    show: (p: Player) => p.k + '個',
  },
  {
    title: '最多セーブ',
    arm: true,
    metric: 'セーブ',
    value: (p: Player) => p.saves || undefined,
    show: (p: Player) => p.saves + 'S',
  },
];
export function board(s: Season, index: number, league: number | undefined = s.teams[0].league) {
  const a = awards[index];
  return s.teams
    .filter((t) => t.league === league)
    .flatMap((t) =>
      (a.arm ? t.pitchers : [...t.batters, ...(t.reserves ?? [])]).flatMap((p) => {
        const val = a.value(p, t.wins + t.losses + t.draws);
        return val === undefined ? [] : [{ t, p, val }];
      }),
    )
    .sort((a, b) => b.val - a.val);
}
export function honors(s: Season) {
  return (s.teams.length === 12 ? [0, 1] : [undefined]).flatMap((league) =>
    awards.flatMap((a, i) => {
      const players = board(s, i, league);
      return players.length
        ? [
            (league === undefined ? '' : league ? 'パ　' : 'セ　') +
              a.title +
              '　' +
              players
                .filter((r) => r.val === players[0].val)
                .map(({ t, p }) => p.name + '（' + t.city + '）')
                .join('・') +
              '　' +
              a.show(players[0].p),
          ]
        : [];
    }),
  );
}
// Keep just one compact line per signed player per year, separate from daily saves.
export function snapshot(t: Team) {
  return allPlayers(t).map((p) => ({
    id: p.pro!.id,
    name: p.name,
    age: p.pro!.age,
    salary: p.pro!.salary,
    rating: overall(p),
    line: p.velocity
      ? innings(p.outs) + '回　' + (p.wins ?? 0) + '勝 ' + (p.saves ?? 0) + 'S　防 ' + pitcherEra(p)
      : batterAverage(p) + '　' + p.hr + '本 ' + p.rbi + '点 ' + (p.sb ?? 0) + '盗塁',
  }));
}
