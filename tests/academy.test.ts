import assert from 'node:assert/strict';
import test from 'node:test';
import { auto, createSeason, nextGame, pitch, swap, type Team } from '../src/engine';
import { advance, newPennant, recordGame } from '../src/pennant';
import { grow, overall, prepareClubs, promote, salary, setFocus, training } from '../src/academy';

function verifyTeam(t: Team) {
  const players = [...t.batters, ...t.reserves!, ...t.pitchers];
  assert.equal(t.pitchers.length, 9);
  assert.equal(t.batters.length, 9);
  assert.equal(t.reserves!.length, 4);
  assert.equal(new Set(t.batters.map((p) => p.position)).size, 9);
  assert.ok(t.batters.some((p) => p.position === '捕手'));
  assert.equal(new Set(players.map((p) => p.number)).size, 22);
  assert.equal(new Set(players.map((p) => p.pro!.id)).size, 22);
  assert.ok(players.every((p) => p.pro!.salary >= 500 && p.pro!.salary <= 4000));
}

test('旧セーブの試合途中でもカウント・走者・成績・乱数を維持し、選手を重複登録しない', () => {
  const s = createSeason(517);
  auto(s, 'half');
  const original = structuredClone(s);
  prepareClubs(s, 2026);
  assert.deepEqual(s, original);
  const old = structuredClone(s);
  prepareClubs(old, 2026, true);
  verifyTeam(old.teams[0]);
  s.schedule = newPennant().schedule;
  prepareClubs(s, 2026);
  assert.equal(s.seed, original.seed);
  assert.deepEqual(s.game, original.game);
  const players = s.teams.flatMap((t, i) => {
    verifyTeam(t);
    for (const p of original.teams[i].batters)
      assert.ok(t.batters.some((n) => n.number === p.number && n.hits === p.hits));
    return [...t.batters, ...t.reserves!, ...t.pitchers];
  });
  assert.equal(new Set(players.map((p) => p.pro!.id)).size, 132);
  const snapshot = structuredClone(s);
  prepareClubs(s, 2026);
  assert.deepEqual(s, snapshot);
});

test('控え野手は全打順に起用できる。守備位置を維持し、負傷中・試合開始後は入れ替えない', () => {
  const s = newPennant(2027, 117);
  const t = s.teams[0];
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 4; j++) {
      const sub = t.reserves![j],
        regular = t.batters[i];
      const pos = regular.position;
      assert.ok(promote(s, i, j));
      assert.equal(t.batters[i], sub);
      assert.equal(t.batters[i].position, pos);
      assert.equal(t.reserves![j], regular);
    }
  }
  verifyTeam(t);
  t.reserves![0].injury = 3;
  assert.equal(promote(s, 2, 0), false);
  pitch(s, { strike: true, aim: 0.5, timing: 0.5 });
  assert.equal(promote(s, 2, 1), false);
});

test('疲労による一時交代は打順変更を尊重し、手動の昇格で自動復帰を解除する', () => {
  const s = newPennant(2026, 794);
  const t = s.teams[0];
  const first = t.batters[0];
  first.fatigue = 90;
  auto(s, 'game');
  const seed = s.seed;
  const report = recordGame(s)!;
  assert.ok(report.notices?.some((line) => line.includes(first.name)));
  assert.equal(s.seed, seed);
  assert.equal(t.cover?.[t.batters[0].number], first.number);
  const copy = structuredClone(s);
  assert.equal(recordGame(s), undefined);
  assert.deepEqual(s, copy);
  nextGame(s);
  assert.ok(swap(s, 0, 5));
  advance(s, 5);
  assert.equal(t.batters[5], first);
  assert.ok((first.fatigue ?? 100) < 50);
  nextGame(copy);
  const alternative = copy.teams[0].reserves!.findIndex((b) => b.number !== first.number);
  const newRegular = copy.teams[0].reserves![alternative];
  assert.ok(promote(copy, 0, alternative));
  advance(copy, 5);
  assert.equal(copy.teams[0].batters[0], newRegular);
});

test('140試合の負傷・復帰と代役を検証し、翌年のためにレギュラーを元の打順に戻す', () => {
  const s = newPennant(2026, 173);
  const initial = s.teams.map((t) => t.batters.map((p) => p.number));
  let injuries = 0,
    returns = 0;
  for (let game = 0; game < 140; game++) {
    s.teams.forEach((t) => {
      assert.ok(t.batters.every((p) => !p.injury));
      assert.ok(t.batters.every((p) => (p.fatigue ?? 0) >= 0 && (p.fatigue ?? 0) <= 100));
      verifyTeam(t);
    });
    const due = s.teams.flatMap((t) => t.reserves!.filter((p) => p.injury === 1));
    advance(s, 1);
    assert.ok(due.every((p) => p.injury === 0));
    returns += due.length;
    for (const t of s.teams) {
      for (const p of t.reserves!) if (p.injury) injuries++;
    }
  }
  assert.ok(injuries > 0 && returns > 0);
  assert.deepEqual(
    s.teams.map((t) => t.batters.map((p) => p.number)),
    initial,
  );
  assert.ok(s.teams.every((t) => !t.cover));
});

test('選手別の強化方針・出場機会・年齢で成長が変化し、契約更新では全成績をリセットする', () => {
  const t = newPennant(2026, 915).teams[0];
  const p = t.batters[2];
  Object.assign(p, {
    contact: 66,
    power: 63,
    speed: 75,
    pa: 460,
    ab: 430,
    hits: 130,
    hr: 16,
    sb: 8,
    cs: 2,
    so: 28,
    doubles: 10,
    triples: 3,
    bb: 27,
    injury: 10,
    fatigue: 92,
  });
  Object.assign(p.pro!, { age: 21, ceiling: 92 });
  assert.deepEqual(training(p), ['balance', 'contact', 'power', 'speed']);
  assert.equal(setFocus(p, 'control'), false);
  const balance = grow(p);
  assert.ok(balance.speed > grow({ ...p, ab: 0, pa: 0 }).speed);
  assert.ok(setFocus(p, 'power'));
  const original = structuredClone(p);
  const power = grow(p);
  assert.deepEqual(p, original);
  assert.deepEqual(power, grow(p));
  assert.ok(power.power > balance.power && power.speed < balance.speed);
  assert.equal(power.pro!.age, 22);
  assert.equal(power.pro!.id, p.pro!.id);
  assert.equal(power.pro!.salary, salary(p));
  assert.ok(
    !power.ab &&
      !power.hits &&
      !power.hr &&
      !power.pa &&
      !power.sb &&
      !power.cs &&
      !power.so &&
      !power.doubles &&
      !power.triples &&
      !power.bb &&
      !power.fatigue &&
      !power.injury,
  );
  const arm = t.pitchers[0];
  assert.equal(setFocus(arm, 'speed'), false);
  Object.assign(arm, {
    games: 20,
    starts: 19,
    outs: 420,
    k: 110,
    pitches: 1850,
    wins: 12,
    losses: 6,
    holds: 4,
    saves: 1,
    er: 22,
    allowedHits: 64,
    allowedBB: 22,
  });
  Object.assign(arm.pro!, { age: 20, ceiling: 94 });
  assert.ok(setFocus(arm, 'velocity'));
  const young = grow(arm);
  assert.ok(young.velocity > arm.velocity);
  assert.ok(
    !young.outs &&
      !young.k &&
      !young.pitches &&
      !young.wins &&
      !young.losses &&
      !young.holds &&
      !young.saves &&
      !young.er &&
      !young.games &&
      !young.starts &&
      !young.allowedHits &&
      !young.allowedBB,
  );
  arm.pro!.age = 36;
  assert.ok(overall(grow(arm)) < overall(arm));
});
