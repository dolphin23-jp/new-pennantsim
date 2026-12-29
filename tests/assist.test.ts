import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeason, type Game, type ResultCode } from '../src/engine';
import { LivePlay } from '../src/live';

function defense(code: ResultCode, bases: Game['bases'], outs = 0, direction = 0.28) {
  const s = createSeason(19);
  s.game.top = false;
  s.game.bases = bases;
  s.game.outs = outs;
  return new LivePlay(s, code, direction, undefined, true);
}

function follow(p: LivePlay) {
  const targets: number[] = [];
  while (!p.done && p.elapsed < 40) {
    p.update(1 / 30);
    if (p.throwTo && p.throws > targets.length) targets.push(p.throwTo.base);
  }
  assert.ok(p.done);
  return targets;
}

test('オート守備は野手移動と送球予約の入力を受けず、自動で一塁へ送球', () => {
  const p = defense('GO', [null, null, null]);
  p.moveTo({ x: 50, z: -67 });
  p.queue(4);
  assert.equal(p.autoField, true);
  assert.equal(p.queued, 0);
  p.update(2.55, -1, 1);
  assert.equal(p.throwTo?.base, 1);
  p.update(30);
  assert.ok(p.done);
  assert.equal(p.result().outs, 1);
});

test('オート守備は二塁から一塁へ併殺を狙い、二死三塁なら一塁で確実に三つ目のアウトを取る', () => {
  const dp = defense('DP', [9, null, null], 1);
  assert.deepEqual(follow(dp), [2, 1]);
  assert.equal(dp.result().outs, 2);
  const third = defense('GO', [null, null, 6], 2, -0.3);
  assert.deepEqual(follow(third), [1]);
  assert.equal(third.result().runs, 0);
});

test('浅い飛球では走者を三塁に留め、深い飛球のタッチアップには本塁へ返球', () => {
  const shallow = defense('FO', [null, null, 6], 0, 0.6);
  assert.deepEqual(follow(shallow), []);
  assert.equal(shallow.result().bases[2], 6);
  const deep = defense('SF', [null, null, 6], 0, -0.77);
  assert.deepEqual(follow(deep), [4]);
  assert.equal(deep.result().runs, 1);
});

test('オート守備は攻撃側の走塁操作や練習の手動守備を妨げない', () => {
  const s = createSeason(1);
  const running = new LivePlay(s, '2B', -0.2, undefined, true);
  assert.equal(running.autoField, false);
  running.command('go');
  assert.equal(running.batter.destination, 2);
  s.game.top = false;
  const manual = new LivePlay(s, 'GO', -0.17);
  assert.equal(manual.autoField, false);
  manual.queue(3);
  assert.equal(manual.queued, 3);
});
