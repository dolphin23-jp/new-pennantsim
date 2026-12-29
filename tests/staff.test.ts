import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auto,
  availableRelievers,
  current,
  createSeason,
  finishPlay,
  manage,
  nextGame,
  pitch,
  pitchingRole,
  setStarter,
  type Player,
  type Season,
  type Team,
} from '../src/engine';
import { prepareClubs } from '../src/academy';
import { advance, newPennant, recordGame } from '../src/pennant';

const input = { strike: true, aim: 1, timing: 1 };
function retire(s: Season) {
  return finishPlay(s, input, {
    bases: [...s.game.bases],
    runs: 0,
    outs: 1,
    caught: true,
    hitBases: 0,
    label: 'フライアウト',
  });
}

function defense() {
  const s = newPennant(2026, 129);
  s.day = 3;
  assert.equal(current(s).home.id, 0);
  return s;
}

test('監督は救援を選択でき、既に降板した投手や故障中の投手は起用できない', () => {
  const s = defense();
  const t = s.teams[0];
  assert.equal(pitchingRole(t, 5), '先発');
  assert.equal(pitchingRole(t, 6), '中継ぎ');
  assert.equal(pitchingRole(t, 7), 'セットアッパー');
  assert.equal(pitchingRole(t, 8), '抑え');
  assert.ok(setStarter(s, 4));
  assert.equal(setStarter(s, 8), false);
  t.pitchers[5].injury = 1;
  t.pitchers[8].injury = 1;
  assert.equal(setStarter(s, 5), false);
  assert.deepEqual(availableRelievers(s), [6, 7]);
  retire(s);
  assert.equal(manage(s, 'relief', 8), undefined);
  assert.equal(manage(s, 'relief', 2), undefined);
  assert.equal(manage(s, 'relief', 7)?.code, 'relief');
  assert.equal(current(s).pitcher, t.pitchers[7]);
  assert.ok(current(s).relieving);
  assert.equal(current(s).pitchCount, 0);
  assert.equal(manage(s, 'relief', 6), undefined);
  retire(s);
  assert.equal(manage(s, 'relief', 6)?.code, 'relief');
  retire(s);
  assert.deepEqual(availableRelievers(s), []);
  auto(s, 'half');
  assert.equal(manage(s, 'relief', 7), undefined);
  auto(s, 'game');
  const workload = t.pitchers.map((p) => p.fatigue);
  assert.deepEqual(s.schedule[3][0].rotation, [0, 4]);
  const saved = structuredClone(s);
  auto(s, 'game');
  assert.deepEqual(s, saved);
  nextGame(s);
  assert.equal(t.starter, 0); // skip injured sixth starter
  assert.deepEqual(
    t.pitchers.map((p) => p.fatigue),
    workload,
  );
});

test('九回の決勝走者は連続継投しても前任の負け・自責点。途中保存しても変わらない', () => {
  const s = defense();
  Object.assign(s.game, { inning: 9, lines: [Array(9).fill(0), Array(8).fill(0)] });
  manage(s, 'walk');
  manage(s, 'relief', 6);
  manage(s, 'walk');
  manage(s, 'relief', 7);
  const restored: Season = JSON.parse(JSON.stringify(s));
  for (const state of [s, restored]) {
    manage(state, 'walk');
    assert.equal(manage(state, 'walk')?.runs, 1);
    for (let i = 0; i < 6; i++) retire(state);
    assert.equal(state.game.over, true);
    const arms = state.teams[0].pitchers;
    assert.equal(arms[0].er, 1);
    assert.equal(arms[0].losses, 1);
    assert.equal(arms[0].allowedBB, 1);
    assert.equal(arms[6].er + arms[7].er, 0);
    assert.equal(state.schedule[3][0].pitching!.loss, arms[0].name);
  }
  assert.deepEqual(s, restored);
});

test('先発5回、中継ぎ3回、抑え1回で勝利・ホールド・セーブを役割別に集計', () => {
  const s = defense();
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) retire(s);
    if (i === 0) {
      finishPlay(s, input, {
        bases: [null, null, current(s).batter.number],
        runs: 0,
        outs: 0,
        caught: false,
        hitBases: 3,
        label: 'スリーベース',
      });
      finishPlay(s, input, {
        bases: [null, null, null],
        runs: 1,
        outs: 1,
        caught: true,
        hitBases: 0,
        label: '犠牲フライ',
      });
    }
    while (!s.game.top) retire(s);
  }
  manage(s, 'relief', 6);
  for (let j = 0; j < 18; j++) retire(s);
  assert.equal(s.game.inning, 9);
  assert.equal(availableRelievers(s)[0], 8);
  const probe = structuredClone(s);
  auto(probe, 'atBat');
  assert.equal(probe.teams[0].starter, 8);
  manage(s, 'relief', 8);
  for (let j = 0; j < 3; j++) retire(s);
  assert.ok(s.game.over);
  const p = s.teams[0].pitchers;
  assert.equal(p[0].wins, 1);
  assert.equal(p[6].holds, 1);
  assert.equal(p[8].saves, 1);
  assert.equal(p[0].outs, 15);
  assert.equal(p[6].outs, 9);
  assert.equal(p[8].outs, 3);
  const result = s.schedule[3][0].pitching!;
  assert.equal(result.win, p[0].name);
  assert.equal(result.save, p[8].name);
  assert.deepEqual(result.holds, [p[6].name]);
});

test('全6球団の投手勝敗・四球・奪三振・被安打が年次成績に一致し、先発6人が均等に登板', () => {
  const s = newPennant(2026, 847);
  const sum = (players: Player[], field: keyof Player) =>
    players.reduce((a, p) => a + (Number(p[field]) || 0), 0);
  for (let day = 0; day < 140; day++) {
    for (const t of s.teams) assert.equal(t.starter, day % 6);
    auto(s, 'game');
    for (const f of s.schedule[day]) {
      assert.deepEqual(f.rotation, [day % 6, day % 6]);
      const tie = f.runs![0] === f.runs![1];
      assert.equal(!!f.pitching!.win, !tie);
      assert.equal(!!f.pitching!.loss, !tie);
      if (f.pitching!.save) assert.notEqual(f.pitching!.save, f.pitching!.win);
    }
    for (const staff of Object.values(s.game.staff!)) {
      const used = staff.arms.map((a) => a.index);
      assert.equal(new Set(used).size, used.length);
      assert.ok(used.slice(1).every((i) => i >= 6));
    }
    recordGame(s);
    nextGame(s);
  }
  for (const t of s.teams) {
    assert.equal(sum(t.pitchers, 'wins'), t.wins);
    assert.equal(sum(t.pitchers, 'losses'), t.losses);
    assert.equal(sum(t.pitchers, 'starts'), 140);
    assert.ok(t.pitchers.slice(6).every((p) => p.games && !p.starts));
    assert.ok(t.pitchers.every((p) => p.fatigue! >= 0 && p.fatigue! <= 100));
    assert.ok(sum(t.pitchers, 'saves') <= t.wins);
    const allowed = s.schedule
      .flat()
      .reduce(
        (runs, f) => runs + (f.home === t.id ? f.runs![0] : f.away === t.id ? f.runs![1] : 0),
        0,
      );
    assert.equal(sum(t.pitchers, 'er'), allowed);
    assert.equal(sum([...t.batters, ...t.reserves!], 'games'), 140 * 9);
  }
  const bats = s.teams.flatMap((t) => [...t.batters, ...t.reserves!]);
  const arms = s.teams.flatMap((t) => t.pitchers);
  assert.equal(sum(bats, 'so'), sum(arms, 'k'));
  assert.equal(sum(bats, 'bb'), sum(arms, 'allowedBB'));
  assert.equal(sum(bats, 'hits'), sum(arms, 'allowedHits'));
  assert.ok(sum(bats, 'sb') > sum(bats, 'cs'));
  assert.ok(sum(bats, 'pa') >= sum(bats, 'ab') + sum(bats, 'bb'));
});

test('オート継投の方針が先発投球回に影響し、打席途中の引き継ぎでも同じ試合になる', () => {
  const starterOuts = (hook: Team['hook']) => {
    const s = newPennant(2026, 45);
    s.teams[0].hook = hook;
    advance(s, 70);
    return s.teams[0].pitchers.slice(0, 6).reduce((sum, p) => sum + p.outs, 0);
  };
  assert.ok(starterOuts('early') < starterOuts('late'));
  const s = newPennant(2026, 914);
  pitch(s, { ...input, swing: false });
  const copy: Season = JSON.parse(JSON.stringify(s));
  auto(s, 'atBat');
  auto(s, 'half');
  auto(s, 'game');
  auto(copy, 'game');
  assert.deepEqual(s, copy);
});

test('旧140試合の九回から再開しても、八回を投げた先発が勝利し救援にセーブが付く', () => {
  for (const changed of [false, true]) {
    const s = createSeason(18);
    s.schedule = newPennant(2026, 18).schedule;
    for (let i = 0; i < 17; i++) auto(s, 'half');
    assert.deepEqual(s.game.runs, [2, 1]);
    if (changed) manage(s, 'relief');
    assert.equal(s.game.staff, undefined);
    const restored: Season = JSON.parse(JSON.stringify(s));
    prepareClubs(restored, 2026);
    if (changed) for (let i = 0; i < 3; i++) retire(restored);
    else auto(restored, 'game');
    const arms = restored.teams[0].pitchers;
    const closer = arms[changed ? 1 : 8];
    assert.deepEqual(restored.game.runs, [2, 1]);
    assert.equal(arms[0].wins, 1);
    assert.equal(arms[0].outs, 24);
    assert.equal(closer.saves, 1);
    assert.equal(closer.outs, 3);
    assert.equal(restored.schedule[0][0].pitching!.save, closer.name);
    assert.deepEqual(
      restored.game.staff![0].arms.map((p) => p.outs),
      [24, 3],
    );
  }
});
