import assert from 'node:assert/strict';
import test from 'node:test';
import { auto, nextGame, type Season } from '../src/engine';
import {
  advance,
  finished,
  interleagueTable,
  leagueTable,
  newLeague,
  nextYear,
  recordGame,
  reports,
  yearResults,
} from '../src/pennant';

function matchups(s: Season) {
  return s.schedule.map((day) =>
    day.map(({ away, home }) => [s.teams[away].clubId, s.teams[home].clubId]).sort(),
  );
}

test('どの球団を選んでも日程は同じで、自球団の試合が各日の操作対象になる', () => {
  const expected = matchups(newLeague());
  for (let owner = 0; owner < 12; owner++) {
    const s = newLeague(owner);
    assert.equal(s.teams[0].clubId, owner);
    assert.equal(new Set(s.teams.map((t) => t.clubId)).size, 12);
    assert.ok(s.schedule.every(([f]) => f.home === 0 || f.away === 0));
    assert.deepEqual(matchups(s), expected);
    for (const league of [0, 1]) {
      const table = leagueTable(s, league);
      assert.equal(table.length, 6);
      assert.ok(table.every((t) => t.league === league));
    }
    assert.deepEqual(leagueTable(s), leagueTable(s, s.teams[0].league));
  }
});

test('同一リーグ各25戦と6月の交流戦各3戦。主催は71か72戦で毎年反転する', () => {
  const opening = newLeague();
  assert.equal(opening.schedule[0][0].date, '3月27日(金)');
  assert.equal(opening.schedule[57][0].date, '6月2日(火)');
  assert.equal(opening.schedule[74][0].date, '6月21日(日)');
  assert.equal(opening.schedule[142][0].date, '9月27日(日)');
  for (let year = 2026; year < 2034; year++) {
    const s = newLeague(8, year);
    const next = newLeague(8, year + 1);
    const parks = s.teams.map(() => s.teams.map(() => 0));
    const streaks = s.teams.map(() => 0);
    const homeIL = s.teams.map(() => 0);
    let previous = 0;
    assert.equal(s.schedule.length, 143);
    for (const [i, day] of s.schedule.entries()) {
      assert.equal(day.length, 6);
      assert.equal(new Set(day.flatMap((f) => [f.home, f.away])).size, 12);
      const date = day[0].date;
      const [, month, dom, weekday] = /^(\d+)月(\d+)日\((.)\)$/.exec(date)!;
      const stamp = Date.UTC(year, +month - 1, +dom);
      assert.ok(stamp > previous);
      previous = stamp;
      assert.equal(weekday, '日月火水木金土'[new Date(stamp).getUTCDay()]);
      assert.notEqual(weekday, '月');
      for (const [j, f] of day.entries()) {
        const { home, away, interleague } = f;
        assert.equal(f.date, date);
        assert.equal(interleague, i >= 57 && i <= 74);
        assert.equal(interleague, s.teams[home].league !== s.teams[away].league);
        if (interleague) {
          assert.equal(month, '6');
          homeIL[home]++;
        }
        assert.equal(next.schedule[i][j].home, away);
        assert.equal(next.schedule[i][j].away, home);
        parks[home][away]++;
        streaks[home] = Math.max(0, streaks[home]) + 1;
        streaks[away] = Math.min(0, streaks[away]) - 1;
        assert.ok(streaks[home] <= 6 && streaks[away] >= -6);
      }
    }
    for (const [home, opponents] of parks.entries()) {
      assert.equal(homeIL[home], 9);
      assert.ok([71, 72].includes(opponents.reduce((a, b) => a + b)));
      for (const [away, hosted] of opponents.entries()) {
        if (away === home) continue;
        const same = s.teams[home].league === s.teams[away].league;
        assert.equal(hosted + parks[away][home], same ? 25 : 3);
        assert.ok((same ? [12, 13] : [0, 3]).includes(hosted));
      }
    }
  }
});

test('交流戦は通算にも反映し、最終順位・試合レポートは所属リーグ内で確定する', () => {
  const s = newLeague(10, 2026, 872);
  const rank = () => leagueTable(s).findIndex((t) => t.id === 0) + 1;
  const before = rank();
  auto(s, 'game');
  const report = recordGame(s)!;
  assert.equal(report.beforeRank, before);
  assert.equal(report.rank, rank());
  nextGame(s);
  advance(s, 56);
  const records = () =>
    interleagueTable(s).map(({ id, wins, losses, draws }) => ({ id, wins, losses, draws }));
  assert.ok(records().every((r) => r.wins + r.losses + r.draws === 0));
  const may = structuredClone(s.teams);
  advance(s, 18);
  const june = records();
  for (const { id, wins, losses, draws } of june) {
    assert.equal(wins + losses + draws, 18);
    assert.equal(s.teams[id].wins, may[id].wins + wins);
    assert.equal(s.teams[id].losses, may[id].losses + losses);
    assert.equal(s.teams[id].draws, may[id].draws + draws);
  }
  advance(s, 100);
  assert.ok(finished(s));
  assert.deepEqual(records(), june);
  const results = yearResults(s);
  const list = reports(s);
  assert.equal(list.length, 143);
  assert.ok(list.every((r, i) => r.rank <= 6 && (!i || r.beforeRank === list[i - 1].rank)));
  assert.equal(list.at(-1)!.rank, rank());
  assert.equal(results.length, 12);
  for (const [i, row] of results.entries()) {
    assert.equal(row.rank, (i % 6) + 1);
    assert.equal(row.team, leagueTable(s, Math.floor(i / 6))[i % 6].id);
    assert.equal(row.wins + row.losses + row.draws, 143);
  }
  const next = nextYear(s, 2027);
  assert.equal(next.schedule.length, 143);
  assert.equal(next.teams[0].clubId, 10);
  assert.equal(next.teams[0].name, s.teams[0].name);
  assert.ok(next.teams.every((t) => t.wins + t.draws + t.losses === 0));
  assert.equal(reports(next).length, 0);
});
