import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auto,
  createSeason,
  current,
  nextGame,
  pitch,
  setStarter,
  standings,
  swap,
  winningPercentage,
  type Season,
} from '../src/engine';

const take = { timing: 0, aim: 0, strike: true };
const swing = { timing: 1, aim: 1, strike: true, swing: true };

function walk(s: Season) {
  for (let i = 0; i < 3; i++) {
    assert.equal(pitch(s, { ...take, strike: false }).code, 'ball');
    assert.equal(s.game.balls, i + 1);
  }
  const result = pitch(s, { ...take, strike: false });
  assert.equal(result.code, 'BB');
  return result;
}

test('開幕カードとホーム・アウェイ総当たりの日程', () => {
  const s = createSeason(0);
  assert.equal(s.schedule[0][0].date, '4月4日(土)');
  assert.equal(s.schedule.length, 10);
  assert.equal(current(s).batter.name, '蒼井 翔太');
  assert.equal(current(s).pitcher.name, '神崎 蓮');
  const pairs = new Set<string>();
  for (const day of s.schedule) {
    assert.ok(day[0].away === 0 || day[0].home === 0);
    assert.equal(new Set(day.flatMap((f) => [f.home, f.away])).size, 6);
    for (const f of day) pairs.add(f.away + '/' + f.home);
  }
  assert.equal(pairs.size, 30);
});

test('先発と打順の変更はプレイ開始前のみ。次戦で再び変更可能', () => {
  const s = createSeason(1);
  assert.equal(swap(s, 0, 3), true);
  assert.equal(current(s).batter.number, 25);
  assert.equal(setStarter(s, 1), true);
  assert.equal(setStarter(s, 99), false);
  pitch(s, take);
  assert.equal(swap(s, 0, 3), false);
  assert.equal(setStarter(s, 0), false);
  nextGame(s);
  assert.equal(s.day, 0);
  auto(s, 'half');
  assert.equal(current(s).pitcher.number, 21);
  auto(s, 'game');
  nextGame(s);
  assert.equal(s.day, 1);
  assert.equal(s.teams[0].starter, 2);
  assert.equal(current(s).batting, false);
  assert.equal(swap(s, 0, 3), true);
  assert.equal(setStarter(s, 0), true);
});

test('ファウルは二ストライクで止まり、空振り・見逃し三振で打順と攻守を進める', () => {
  const s = createSeason(0);
  const { batter, pitcher } = current(s);
  for (let i = 0; i < 4; i++) {
    assert.equal(pitch(s, { ...swing, timing: 0.34, aim: 0.34 }).code, 'foul');
    assert.equal(s.game.strikes, Math.min(2, i + 1));
  }
  assert.equal(pitch(s, { ...swing, timing: 0 }).code, 'K');
  assert.equal(batter.ab, 1);
  assert.equal(current(s).order, 2);
  for (let i = 0; i < 6; i++) pitch(s, take);
  assert.equal(pitcher.k, 3);
  assert.equal(pitcher.outs, 3);
  assert.equal(pitcher.pitches, 11);
  assert.deepEqual(s.game.pitchCounts, [0, 11]);
  assert.equal(current(s).pitchCount, 0);
  assert.equal(s.game.top, false);
  assert.equal(current(s).batting, false);
  assert.equal(s.game.outs + s.game.strikes + s.game.balls, 0);
  assert.deepEqual(s.game.order, [3, 0]);
});

test('四球で走者を押し出し、満塁本塁打では打者を含めた4人を記録', () => {
  const s = createSeason(2);
  const { pitcher } = current(s);
  for (let i = 0; i < 3; i++) assert.equal(walk(s).runs, 0);
  assert.deepEqual(s.game.bases, [9, 6, 7]);
  const cleanup = current(s).batter;
  assert.equal(walk(s).runs, 1);
  assert.deepEqual(s.game.bases, [25, 9, 6]);
  assert.equal(cleanup.ab, 0);
  assert.equal(cleanup.rbi, 1);
  const { batter } = current(s);
  const power = batter.power;
  const result = pitch(s, swing);
  assert.equal(result.code, 'HR');
  assert.equal(result.runs, 4);
  assert.equal(batter.power, power + 1);
  assert.equal(batter.rbi, 4);
  assert.equal(pitcher.er, 5);
  assert.deepEqual(s.game.hits, [1, 0]);
  assert.deepEqual(s.game.lines, [[5], []]);
  assert.deepEqual(s.game.bases, [null, null, null]);
});

test('一死満塁。併殺なら無得点、犠飛なら打数に加えず1打点', () => {
  for (const [seed, code] of [
    [9, 'DP'],
    [4, 'SF'],
  ] as const) {
    const s = createSeason(seed);
    const { batter } = current(s);
    s.game.bases = [4, 2, 44];
    s.game.outs = 1;
    const result = pitch(s, { ...swing, timing: 0.6, aim: 0.6 });
    assert.equal(result.code, code);
    assert.equal(result.halfOver, code === 'DP');
    assert.equal(result.runs, code === 'DP' ? 0 : 1);
    assert.equal(batter.ab, code === 'DP' ? 1 : 0);
    assert.equal(batter.rbi, result.runs);
  }
});

test('9回表で後攻リードなら裏を省略。9回裏同点で三死なら引き分け', () => {
  for (const top of [true, false]) {
    const s = createSeason(3);
    if (!top) s.day = 1;
    Object.assign(s.game, {
      top,
      inning: 9,
      outs: 2,
      strikes: 2,
      lines: [Array(9).fill(0), Array(top ? 8 : 9).fill(0)],
    });
    if (top) {
      s.game.runs[1] = 1;
      s.game.lines[1][6] = 1;
    }
    assert.equal(pitch(s, take).over, true);
    assert.equal(top ? s.teams[0].losses : s.teams[0].draws, 1);
    assert.equal(s.game.lines[1].length, top ? 8 : 9);
  }
});

test('押し出しサヨナラ直後に終了し、再操作でも成績を二重加算しない', () => {
  const s = createSeason(3);
  s.day = 1;
  Object.assign(s.game, {
    top: false,
    inning: 9,
    bases: [4, 2, 44],
    lines: [Array(9).fill(0), Array(9).fill(0)],
  });
  assert.equal(walk(s).over, true);
  assert.equal(s.teams[0].wins, 1);
  const snapshot = structuredClone(s);
  pitch(s, take);
  auto(s, 'game');
  assert.deepEqual(s, snapshot);
});

test('投球の精度と緩急は CPU の打撃に影響する', () => {
  const defend = (quality: number) => {
    let hits = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const s = createSeason(seed * 3001);
      s.day = 1;
      for (let i = 0; i < 20 && s.game.top; i++) {
        pitch(s, {
          timing: quality,
          aim: quality,
          strike: true,
          kind: i % 2 ? 'カーブ' : 'ストレート',
        });
      }
      hits += s.game.hits[0];
    }
    return hits;
  };
  assert.ok(defend(1) < defend(0));
});

test('打席途中の JSON 復帰から、打席・半回・試合スキップが同じ結果に到達', () => {
  const s = createSeason(37);
  pitch(s, take);
  const copy = JSON.parse(JSON.stringify(s)) as Season;
  auto(s, 'atBat');
  assert.equal(s.game.log.length, 1);
  auto(s, 'half');
  assert.equal(s.game.inning, 1);
  assert.equal(s.game.top, false);
  auto(s, 'game');
  auto(copy, 'game');
  assert.deepEqual(s, copy);
});

test('同日他球場の結果、個人成績と順位が全10戦で一致し、最終日で止まる', () => {
  const s = createSeason(77);
  const control = s.teams[0].pitchers[0].control;
  for (let i = 0; i < 10; i++) {
    if (i === 5) {
      assert.equal(current(s).away.city, '東京');
      assert.equal(current(s).away.starter, 0);
    }
    auto(s, 'game');
    assert.deepEqual(s.schedule[i][0].runs, s.game.runs);
    assert.deepEqual(
      s.game.lines.map((line) => line.reduce((a, b) => a + b)),
      s.game.runs,
    );
    assert.ok(s.schedule[i].every((f) => f.runs));
    for (const team of s.teams) {
      assert.equal(team.wins + team.draws + team.losses, i + 1);
    }
    nextGame(s);
  }
  assert.equal(s.day, 9);
  assert.equal(s.game.over, true);
  assert.ok(s.teams[0].pitchers[0].control > control);
  const teams = standings(s);
  for (let i = 1; i < teams.length; i++) {
    assert.ok(winningPercentage(teams[i - 1]) >= winningPercentage(teams[i]));
  }
  for (const team of teams) {
    let runsAllowed = 0;
    for (const f of s.schedule.flat()) {
      if (f.away === team.id) runsAllowed += f.runs![1];
      if (f.home === team.id) runsAllowed += f.runs![0];
    }
    assert.equal(
      team.pitchers.reduce((sum, p) => sum + p.er, 0),
      runsAllowed,
    );
  }
});

test('同じ投球でも強振とストーリーの選択が打撃・投球の結果を変える', () => {
  const input = { ...swing, timing: 0.86, aim: 0.92 };
  assert.equal(pitch(createSeason(2), { ...input, powerSwing: false }).code, '1B');
  assert.equal(pitch(createSeason(2), { ...input, powerSwing: true }).code, 'HR');
  assert.equal(pitch(createSeason(2), input).code, '1B');
  for (const stat of ['contact', 'power'] as const) {
    const s = createSeason(2);
    s.buffs[stat] = 12;
    assert.equal(pitch(s, input).code, 'HR');
  }
  const defend = (bonus: number) => {
    const s = createSeason(168);
    s.day = 1;
    s.buffs.control = bonus;
    return pitch(s, input).code;
  };
  assert.equal(defend(0), '1B');
  assert.equal(defend(12), 'GO');
});
