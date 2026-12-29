import assert from 'node:assert/strict';
import test from 'node:test';
import { auto, createSeason, nextGame, pitch, standings, swap, type Season } from '../src/engine';
import {
  advance,
  advanceThrough,
  finished,
  newPennant,
  nextYear,
  recordGame,
  reportAt,
  reports,
  yearResults,
} from '../src/pennant';

test('各チームが本拠地と敵地で70戦ずつ。毎週月曜は休み、同一カードは連日開催', () => {
  const s = newPennant(2026, 1);
  assert.equal(s.schedule.length, 140);
  assert.equal(s.schedule[0][0].date, '4月7日(火)');
  assert.equal(s.schedule[139][0].date, '9月16日(水)');
  assert.equal(s.schedule[0][0].home, 1);
  assert.equal(s.schedule[15][0].away, 1);
  const fixtures = new Set<string>();
  const parks = s.teams.map(() => s.teams.map(() => 0));
  const road = s.teams.map(() => 0);
  for (const [i, day] of s.schedule.entries()) {
    const date = day[0].date;
    fixtures.add(date);
    assert.ok(date.endsWith('(' + '火水木金土日'[i % 6] + ')'));
    assert.equal(new Set(day.flatMap((f) => [f.home, f.away])).size, 6);
    assert.ok(day[0].home === 0 || day[0].away === 0);
    for (const [slot, f] of day.entries()) {
      assert.equal(f.date, date);
      if (i % (i < 120 ? 3 : 2) !== 0) {
        const previous = s.schedule[i - 1][slot];
        assert.equal(f.home, previous.home);
        assert.equal(f.away, previous.away);
      }
      road[f.home] = 0;
      assert.ok(++road[f.away] <= 6);
      parks[f.home][f.away]++;
    }
  }
  assert.equal(fixtures.size, 140);
  for (const [home, opponents] of parks.entries()) {
    opponents.forEach((count, away) => assert.equal(count, home === away ? 0 : 14));
  }
});

test('手動打席から連戦へ切り替えても試合結果、順位、試合後処理と乱数が単独実行と一致', () => {
  const s = newPennant(2027, 777);
  pitch(s, { aim: 0, timing: 0, strike: true });
  assert.equal(recordGame(s), undefined);
  const copy: Season = JSON.parse(JSON.stringify(s));
  const days: number[] = [];
  const batch = advanceThrough(s, 8, (season, report) => {
    assert.ok(season.game.over);
    assert.equal(season.day, report.day);
    days.push(report.day);
    season.buffs.control++;
  });
  assert.deepEqual(days, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(s.day, 9);
  assert.equal(s.game.pitches, 0);
  assert.equal(advanceThrough(s, 8).length, 0);
  assert.equal(advance(s, 0).length, 0);
  for (const expected of batch) {
    const before = standings(copy).findIndex((team) => team.id === 0) + 1;
    auto(copy, 'game');
    const report = recordGame(copy)!;
    assert.deepEqual(report, expected);
    assert.equal(report.beforeRank, before);
    assert.deepEqual(report.lines, copy.game.lines);
    assert.equal(recordGame(copy), undefined);
    copy.buffs.control++;
    nextGame(copy);
  }
  assert.deepEqual(s, copy);
  assert.deepEqual(batch, reports(s));
  assert.equal(advance(s, 3).length, 3);
  assert.equal(s.day, 12);
});

test('旧10試合セーブの結果を二重計上せず、残り試合を完了して翌年へ進める', () => {
  const s = createSeason(38);
  for (let i = 0; i < 4; i++) {
    auto(s, 'game');
    nextGame(s);
  }
  const before = standings(s).findIndex((t) => t.id === 0) + 1;
  auto(s, 'game');
  const manual = recordGame(s)!;
  assert.equal(manual.day, 4);
  assert.equal(manual.beforeRank, before);
  assert.equal(advanceThrough(s, 4).length, 0);
  assert.equal(advance(s)[0].day, 5);
  assert.equal(nextYear(s, 2027), s);
  assert.equal(advance(s, 99).length, 4);
  assert.ok(finished(s));
  assert.equal(s.teams[0].wins + s.teams[0].losses + s.teams[0].draws, 10);
  assert.equal(reportAt(s, 3), undefined);
  assert.equal(reportAt(s, 4), manual);
  const next = nextYear(s, 2027);
  assert.equal(next.schedule.length, 140);
  assert.equal(next.schedule[0][0].date, '4月6日(火)');
});

test('10年連続で順位と得失点が一致し、打順と成長を引き継ぎながら個人成績をリセット', () => {
  let s = newPennant(2026, 3030);
  swap(s, 0, 3);
  const lineup = s.teams[0].batters.map((p) => p.number);
  for (let year = 2026; year < 2036; year++) {
    s.buffs.contact = 2;
    const list = advance(s, 140);
    assert.ok(finished(s));
    assert.equal(list.length, 140);
    assert.equal(advance(s, 1).length, 0);
    assert.equal(s.day, 139);
    assert.equal(reportAt(s, s.day), list[139]);
    assert.ok(s.schedule.flat().every((f) => f.runs));
    const table = yearResults(s);
    const me = table.find((row) => row.team === 0)!;
    assert.equal(list[139].rank, me.rank);
    assert.equal(list.filter((r) => r.result === '勝').length, me.wins);
    assert.equal(list.filter((r) => r.result === '敗').length, me.losses);
    for (const [i, game] of list.entries()) {
      if (i) assert.equal(game.beforeRank, list[i - 1].rank);
      assert.deepEqual(
        game.lines.map((line) => line.reduce((n, runs) => n + runs)),
        game.runs,
      );
    }
    for (const team of table) {
      assert.equal(team.wins + team.draws + team.losses, 140);
      assert.equal(
        team.runsAllowed,
        s.teams[team.team].pitchers.reduce((n, p) => n + p.er, 0),
      );
    }
    assert.equal(
      table.reduce((n, t) => n + t.runsAllowed - t.runsScored, 0),
      0,
    );
    const fresh = nextYear(s, year + 1);
    assert.deepEqual(
      fresh.teams[0].batters.map((p) => p.number),
      lineup,
    );
    assert.equal(fresh.buffs.contact, 0);
    assert.equal(fresh.day, 0);
    assert.equal(reports(fresh).length, 0);
    assert.equal(reports(s).length, 140);
    assert.ok(fresh.teams[0].batters.find((p) => p.number === 7)!.contact > 82);
    for (const team of fresh.teams) {
      assert.equal(team.wins + team.losses + team.draws, 0);
      assert.ok(team.batters.every((p) => p.ab + p.hits + p.hr + p.rbi === 0));
      assert.ok(team.pitchers.every((p) => p.pitches + p.k + p.er + p.outs === 0));
      assert.ok(team.batters.some((p) => p.contact < 90 && p.power < 90));
      assert.ok(team.pitchers.some((p) => p.control < 90));
    }
    s = fresh;
  }
});
