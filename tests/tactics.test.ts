import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auto,
  createSeason,
  current,
  manage,
  nextGame,
  pitch,
  setStarter,
  started,
  swap,
  tactics,
  type Season,
  type Tactic,
} from '../src/engine';

function defense(seed = 1) {
  const s = createSeason(seed);
  s.day = 1;
  return s;
}
function blocked(s: Season, ...ids: Tactic[]) {
  const before = structuredClone(s);
  for (const id of ids) {
    assert.equal(manage(s, id), undefined);
    assert.deepEqual(s, before);
  }
}

test('おまかせは打席途中の自動進行と同一。攻守の異なる指示や条件外の作戦は無効', () => {
  const s = createSeason(21);
  assert.equal(started(s), false);
  blocked(s, 'ground', 'relief', 'walk', 'strikeout', 'bunt', 'steal');
  pitch(s, { strike: false, aim: 0, timing: 0 });
  const other = structuredClone(s);
  assert.deepEqual(manage(s, 'auto'), auto(other, 'atBat'));
  assert.deepEqual(s, other);
  const d = defense();
  blocked(d, 'steal', 'contact', 'power', 'bunt', 'relief');
  auto(d, 'game');
  blocked(d, 'auto', 'contact', 'relief', 'walk', 'steal');
  assert.deepEqual(tactics(d), []);
});

test('送りバントは打数を増やさずに二走者を送り、二死や三塁走者ありでは選択不可', () => {
  const s = createSeason(1);
  const { batter, pitcher } = current(s);
  s.game.bases = [6, 9, null];
  const r = manage(s, 'bunt')!;
  assert.equal(r.code, 'SH');
  assert.equal(s.game.outs, 1);
  assert.equal(batter.ab, 0);
  assert.equal(pitcher.outs, 1);
  assert.equal(current(s).order, 2);
  assert.deepEqual(s.game.bases, [null, 6, 9]);
  blocked(s, 'bunt', 'steal');
  s.game.outs = 2;
  s.game.bases = [6, null, null];
  blocked(s, 'bunt');
});

test('スリーバント失敗は三振で打数に算入する', () => {
  const s = createSeason(6);
  s.game.bases = [6, null, null];
  s.game.strikes = 2;
  const { batter, pitcher } = current(s);
  assert.equal(manage(s, 'bunt')!.code, 'K');
  assert.equal(batter.ab, 1);
  assert.equal(pitcher.k, 1);
  assert.equal(s.game.outs, 1);
  assert.deepEqual(s.game.bases, [6, null, null]);
});

test('盗塁は次の空いた塁へのみ。成功なら投球数、打順とカウントを維持する', () => {
  const s = createSeason(1);
  const g = s.game;
  g.bases = [6, null, null];
  g.balls = 3;
  g.strikes = 2;
  assert.equal(manage(s, 'steal')!.code, 'SB');
  assert.deepEqual(g.bases, [null, 6, null]);
  assert.equal(manage(s, 'steal')!.code, 'SB');
  assert.deepEqual(g.bases, [null, null, 6]);
  blocked(s, 'steal');
  assert.equal(g.balls, 3);
  assert.equal(g.strikes, 2);
  assert.equal(g.pitches, 0);
  assert.equal(g.order[0], 0);
});

test('盗塁死で三死になれば同じ打者が次回の先頭。最終アウトで他球場も一度だけ確定', () => {
  for (const last of [false, true]) {
    const s = createSeason(1401);
    const g = s.game;
    g.strikes = 2;
    g.balls = 1;
    g.outs = 2;
    g.bases = [6, null, null];
    if (last) {
      g.inning = 9;
      g.runs[1] = 1;
      g.lines = [Array(9).fill(0), Array(8).fill(0)];
      g.lines[1][0] = 1;
    }
    const { batter, pitcher } = current(s);
    const r = manage(s, 'steal')!;
    assert.equal(r.code, 'CS');
    assert.equal(r.halfOver, true);
    assert.equal(r.atBatOver, false);
    assert.equal(r.over, last);
    assert.equal(g.balls + g.strikes, 0);
    assert.equal(g.order[0], 0);
    assert.equal(batter.ab, 0);
    assert.equal(pitcher.outs, 1);
    if (last) {
      assert.ok(s.schedule[0].every((f) => f.runs));
      for (const t of s.teams) assert.equal(t.wins + t.losses + t.draws, 1);
      blocked(s, 'steal', 'auto');
    } else {
      assert.equal(g.top, false);
      assert.deepEqual(g.bases, [null, null, null]);
    }
  }
});

test('初球前でも申告敬遠後は編成をロック。満塁では押し出し、実投数は増えない', () => {
  const s = defense();
  const { pitcher } = current(s);
  for (let i = 0; i < 3; i++) {
    const { batter } = current(s);
    assert.equal(manage(s, 'walk')!.runs, 0);
    assert.equal(batter.ab, 0);
    assert.equal(started(s), true);
    assert.equal(swap(s, 0, 1), false);
    assert.equal(setStarter(s, 2), false);
  }
  const { batter } = current(s);
  assert.equal(manage(s, 'walk')!.runs, 1);
  assert.equal(batter.rbi, 1);
  assert.equal(pitcher.er, 1);
  assert.equal(pitcher.pitches, 0);
  assert.equal(s.game.pitches, 0);
  assert.deepEqual(s.game.bases, [25, 9, 6]);
});

test('投手交代は再登板不可。走者の責任投手、個人の球数、次戦の先発順を保持', () => {
  const s = defense();
  const staff = s.teams[0].pitchers;
  manage(s, 'walk');
  pitch(s, { strike: true, aim: 1, timing: 1, kind: 'カーブ' });
  const before = [s.game.strikes, s.game.balls, s.game.order[0]];
  const count = s.game.pitches;
  assert.equal(manage(s, 'relief')!.code, 'relief');
  assert.deepEqual([s.game.strikes, s.game.balls, s.game.order[0]], before);
  assert.equal(current(s).pitcher, staff[1]);
  assert.equal(current(s).pitchCount, 0);
  assert.equal(s.game.pitches, count);
  blocked(s, 'relief');
  manage(s, 'walk');
  assert.equal(manage(s, 'relief')!.code, 'relief');
  assert.equal(current(s).pitcher, staff[2]);
  manage(s, 'walk');
  blocked(s, 'relief');
  const copy = JSON.parse(JSON.stringify(s)) as Season;
  for (const state of [s, copy]) {
    for (let i = 0; i < 3; i++) manage(state, 'walk');
    assert.deepEqual(
      state.teams[0].pitchers.map((p) => p.er),
      [1, 1, 1],
    );
    auto(state, 'game');
    assert.equal(
      state.teams[0].pitchers.reduce((n, p) => n + p.er, 0),
      state.game.runs[0],
    );
    assert.equal(
      state.teams[0].pitchers.reduce((n, p) => n + p.pitches, 0),
      state.game.pitchCounts[1],
    );
    nextGame(state);
    assert.equal(state.teams[0].starter, 1);
    assert.equal(state.game.relief, undefined);
  }
  assert.deepEqual(s, copy);
});

test('作戦には長打と三振、ゴロと四球のトレードオフがある', () => {
  const totals = (id: Tactic, batting: boolean) => {
    const stats = { K: 0, GO: 0, HR: 0, BB: 0 };
    for (let seed = 1; seed <= 600; seed++) {
      const s = (batting ? createSeason : defense)(seed * 3001);
      const { code } = manage(s, id)!;
      if (code === 'K' || code === 'GO' || code === 'HR' || code === 'BB') stats[code]++;
    }
    return stats;
  };
  const meet = totals('contact', true),
    power = totals('power', true);
  assert.ok(power.HR > meet.HR && power.K > meet.K);
  const ground = totals('ground', false),
    strikeout = totals('strikeout', false);
  assert.ok(ground.GO > strikeout.GO && ground.K < strikeout.K && ground.BB < strikeout.BB);
});

test('140試合では能力成長を年間試合数に合わせ、対東京戦でも先発順を維持する', () => {
  const s = createSeason(2);
  s.schedule = Array.from({ length: 140 }, (_, i) => structuredClone(s.schedule[i % 10]));
  const { batter } = current(s);
  const { power, contact } = batter;
  batter.hits = 41;
  pitch(s, { timing: 1, aim: 1, strike: true, swing: true });
  assert.equal(batter.hr, 1);
  assert.equal(batter.power, power);
  assert.equal(batter.contact, contact + 1);
  s.day = 4;
  s.game.over = true;
  nextGame(s);
  assert.equal(s.teams[1].starter, 1);
});
