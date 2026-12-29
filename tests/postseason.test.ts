import assert from 'node:assert/strict';
import test from 'node:test';
import { auto, finishPlay, manage, pitch, setStarter, type Season } from '../src/engine';
import { advance, leagueTable, newLeague } from '../src/pennant';
import {
  currentSeries,
  finishPostGame,
  simulatePost,
  startPostseason,
  type Postseason,
} from '../src/postseason';

const input = { strike: true, aim: 0.5, timing: 0.5 };

/** Pick an owner by seed and use the same standings for every owner. */
function seeded(league: number, rank: number, year = 2026) {
  const club = leagueTable(newLeague(0, year, 42), league)[rank - 1].clubId!;
  const season = newLeague(club, year, 42);
  for (const t of season.teams) {
    t.wins = 90 - t.clubId!;
    t.losses = 143 - t.wins;
  }
  return season;
}

function result(post: Postseason, winner: 'high' | 'low' | 'draw') {
  const series = currentSeries(post)!;
  const { game, schedule } = post.live!;
  const fixture = schedule[0][0];
  game.runs = winner === 'draw' ? [0, 0] : series[winner] === fixture.home ? [0, 1] : [1, 0];
  fixture.runs = game.runs;
  game.lines = [[game.runs[0]], [game.runs[1]]];
  game.over = true;
  assert.ok(finishPostGame(post));
  assert.equal(finishPostGame(post), false);
}

test('143試合の確定後、両リーグの上位3球団が出場し、成績・選手・乱数を分離する', () => {
  const season = newLeague(11, 2026, 654321);
  advance(season, 143);
  const before = structuredClone(season);
  const post = startPostseason(season, 2026);
  assert.equal(post.live!.teams.length, 12);
  assert.ok(post.live!.teams.every((t) => t.wins === 0 && t.batters.every((p) => p.ab === 0)));
  for (const league of [0, 1]) {
    const [first, second, third] = leagueTable(season, league);
    assert.equal(post.leaders[league], first.id);
    assert.equal(post.series[league].high, second.id);
    assert.equal(post.series[league].low, third.id);
  }
  simulatePost(post, 'stage');
  assert.equal(currentSeries(post)?.stage, 'final');
  for (const league of [0, 1]) {
    const final = post.series[2 + league];
    assert.equal(final.high, post.leaders[league]);
    assert.equal(final.low, post.series[league].winner);
    assert.deepEqual(final.wins, [1, 0]);
  }
  simulatePost(post, 'stage');
  assert.equal(currentSeries(post)?.stage, 'japan');
  assert.equal(post.series[4].high, post.series[2].winner);
  assert.equal(post.series[4].low, post.series[3].winner);
  simulatePost(post, 'all');
  assert.equal(post.champion, post.series[4].winner);
  assert.equal(post.live, undefined);
  assert.equal(currentSeries(post), undefined);
  for (const series of post.series) {
    assert.notEqual(series.winner, undefined);
    for (const game of series.games) {
      assert.ok(game.rotation?.every((p) => p >= 0 && p < 6));
      assert.ok(game.pitching);
      if (series.stage !== 'japan') assert.equal(game.home, series.high);
      assert.deepEqual(
        game.lines.map((line) => line.reduce((a, b) => a + b)),
        game.runs,
      );
      if (game.runs[0] === game.runs[1]) assert.equal(game.lines[1].length, 12);
    }
  }
  assert.deepEqual(season, before);
});

test('自球団まで進行し、先発変更・手動投球・采配からセーブを再開できる', () => {
  const season = seeded(1, 2);
  const neutral = startPostseason(season, 2026);
  season.buffs = { contact: 4, power: 6, control: 2 };
  const injured = season.teams[0].batters[0];
  injured.injury = 1;
  const post = startPostseason(season, 2026);
  simulatePost(neutral, 'owner');
  simulatePost(post, 'owner');
  const live = post.live!;
  assert.deepEqual(post.series[0].games, neutral.series[0].games);
  assert.deepEqual(live.buffs, season.buffs);
  assert.notEqual(live.buffs, season.buffs);
  assert.equal(live.schedule[0][0].home, 0);
  assert.equal(live.schedule[0][0].date, '10月10日(土)');
  assert.ok(live.teams[0].batters.every((p) => !p.injury));
  assert.equal(post.series[0].games.length, 1);
  assert.ok(setStarter(live, 4));
  pitch(live, input);
  assert.ok(manage(live, 'auto'));
  assert.equal(finishPostGame(post), false);
  const restored: Postseason = JSON.parse(JSON.stringify(post));
  simulatePost(restored, 'owner');
  assert.deepEqual(restored.live!.game, live.game);
  auto(live, 'game');
  assert.ok(finishPostGame(post));
  simulatePost(restored, 'game');
  assert.deepEqual(restored, post);
  assert.equal(post.series[1].games[0].rotation![1], 4);
  simulatePost(post, 'owner');
  assert.equal(post.live!.teams[0].starter, 5);
  assert.equal(post.live!.teams[0].batters[0].number, injured.number);
  assert.equal(injured.injury, 1);
  simulatePost(post, 'all');
  simulatePost(restored, 'all');
  assert.deepEqual(restored, post);
});

test('CSの引き分けは試合数に算入し、勝ち数が並んでも上位の進出が確定する', () => {
  const post = startPostseason(seeded(0, 1), 2026);
  result(post, 'high');
  result(post, 'low');
  result(post, 'draw');
  assert.equal(post.series[0].winner, post.series[0].high);
  result(post, 'draw');
  assert.equal(post.series[1].winner, undefined);
  result(post, 'draw');
  assert.equal(post.series[1].winner, post.series[1].low);
  assert.equal(post.live!.schedule[0][0].date, '10月14日(水)');
  for (let i = 0; i < 4; i++) {
    result(post, 'draw');
    result(post, 'low');
  }
  assert.equal(post.series[3].winner, post.series[3].low);
  assert.equal(post.series[2].winner, undefined);
  result(post, 'draw');
  assert.equal(post.series[2].winner, 0);
  assert.deepEqual(post.series[2].wins, [1, 0]);
  assert.equal(currentSeries(post)!.high, 0);
});

function lastOut(s: Season, inning = 12) {
  Object.assign(s.game, {
    top: false,
    inning,
    outs: 2,
    lines: [Array(inning).fill(0), Array(inning).fill(0)],
  });
  flyOut(s);
}

function flyOut(s: Season) {
  finishPlay(s, input, {
    bases: [null, null, null],
    runs: 0,
    outs: 1,
    caught: true,
    hitBases: 0,
    label: 'フライアウト',
  });
}

test('143試合制では9回裏同点で延長、12回裏同点で引き分けが記録される', () => {
  const s = newLeague(3, 2026, 803);
  lastOut(s, 9);
  assert.equal(s.game.over, false);
  assert.equal(s.game.inning, 10);
  assert.ok(s.game.top);
  assert.ok(s.schedule[0].every((f) => f.runs === null));
  for (let i = 0; i < 18; i++) flyOut(s);
  assert.ok(s.game.over);
  assert.equal(s.game.inning, 12);
  assert.equal(s.teams[0].draws, 1);
  assert.deepEqual(s.schedule[0][0].runs, [0, 0]);
  assert.ok(s.schedule[0].every((f) => f.runs));
});

test('日本シリーズは2・3・2で開催。第7戦引き分けの翌日、第8戦は延長無制限', () => {
  const post = startPostseason(seeded(0, 1), 2026);
  while (currentSeries(post)!.stage !== 'japan') result(post, 'high');
  const series = currentSeries(post)!;
  assert.equal(series.high, 0);
  for (const winner of ['low', 'high', 'high', 'low', 'high', 'low'] as const) result(post, winner);
  lastOut(post.live!);
  assert.ok(finishPostGame(post));
  assert.deepEqual(series.wins, [3, 3]);
  assert.equal(post.live!.noDraw, true);
  lastOut(post.live!);
  assert.equal(post.live!.game.over, false);
  assert.equal(post.live!.game.inning, 13);
  const live = post.live!;
  for (let i = 0; i < 3; i++) flyOut(live);
  live.game.bases = [null, 2, 3];
  finishPlay(live, input, {
    bases: [null, 1, null],
    runs: 2,
    outs: 0,
    caught: false,
    hitBases: 2,
    label: 'サヨナラ',
  });
  assert.ok(finishPostGame(post));
  assert.deepEqual(series.games[7].runs, [0, 1]);
  assert.equal(series.games[7].lines[1].length, 13);
  assert.equal(post.champion, 0);
  assert.deepEqual(
    series.games.map((g) => g.home === 0),
    [true, true, false, false, false, true, true, true],
  );
  assert.deepEqual(
    series.games.map((g) => g.day),
    [14, 15, 17, 18, 19, 21, 22, 23],
  );
  assert.equal(post.live, undefined);
});

test('リーグ優勝球団はCSファイナルで待機し、圏外のオーナーでも日本一決定まで進める', () => {
  const leader = startPostseason(seeded(1, 1), 2026);
  simulatePost(leader, 'owner');
  assert.equal(currentSeries(leader)!.stage, 'final');
  assert.equal(leader.live!.schedule[0][0].home, 0);
  const post = startPostseason(seeded(1, 4, 2027), 2027);
  simulatePost(post, 'owner');
  assert.equal(post.series[4].high, post.series[3].winner);
  assert.notEqual(post.champion, undefined);
  assert.notEqual(post.champion, 0);
  assert.equal(post.live, undefined);
});

test('どの球団を所有しても同じ順位・乱数・戦力なら自動進行の対戦と結果は変わらない', () => {
  function games(league: number, rank: number) {
    const season = seeded(league, rank);
    const post = startPostseason(season, 2026);
    simulatePost(post, 'all');
    return post.series.flatMap((series) =>
      series.games.map(({ away, home, runs }) => [
        season.teams[away].clubId,
        season.teams[home].clubId,
        runs,
      ]),
    );
  }
  const baseline = games(0, 1);
  for (const league of [0, 1]) {
    for (let rank = 1; rank <= 6; rank++) assert.deepEqual(games(league, rank), baseline);
  }
});
