import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeason, type ResultCode } from '../src/engine';
import { LivePlay, dist } from '../src/live';

function start(
  code: ResultCode,
  fielding = false,
  bases: (number | null)[] = [],
  direction = -0.3,
  outs = 0,
) {
  const s = createSeason(12);
  s.day = fielding ? 1 : 0;
  s.game.bases = [bases[0] ?? null, bases[1] ?? null, bases[2] ?? null];
  s.game.outs = outs;
  return new LivePlay(s, code, direction);
}

function finish(play: LivePlay) {
  play.update(40);
  assert.ok(play.done);
  return play.result();
}

test('同じゴロでも一塁送球はアウト、誤送球・捕球遅れはセーフ', () => {
  for (const target of [1, 4]) {
    const p = start('GO', true);
    p.moveTo({ ...p.target });
    p.queue(target);
    const result = finish(p);
    assert.equal(result.outs, target === 1 ? 1 : 0);
    assert.equal(result.bases[0], target === 1 ? null : 7);
  }
  const missed = start('GO', true);
  missed.queue(1);
  missed.update(3, 1, 0);
  assert.equal(finish(missed).hitBases, 1);
});

test('二塁から一塁への転送で併殺。三死なら転送不要', () => {
  for (const outs of [0, 2]) {
    const p = start('DP', true, [6], -0.3, outs);
    p.moveTo({ ...p.target });
    p.queue(2);
    p.update(2.55);
    assert.equal(p.stage, 'throw');
    p.queue(1);
    assert.equal(finish(p).outs, outs === 0 ? 2 : 1);
    assert.equal(p.throws, outs === 0 ? 2 : 1);
  }
});

test('飛球では捕球まで離塁せず本塁への送球でタッチアップを阻止できる', () => {
  for (const target of [2, 4]) {
    const p = start('FO', true, [null, null, 6], 0.6);
    p.moveTo({ ...p.target });
    p.queue(target);
    p.update(p.flight - 0.1);
    assert.equal(p.runners[0].progress, 3);
    const result = finish(p);
    assert.equal(result.caught, true);
    assert.equal(result.runs, target === 4 ? 0 : 1);
    assert.equal(result.outs, target === 4 ? 2 : 1);
  }
});

test('飛球の進塁予約は帰塁で取り消し、落球時は走者を進める', () => {
  const p = start('FO', false, [6, 9, 25]);
  p.command('go');
  p.command('back');
  assert.deepEqual(finish(p).bases, [6, 9, 25]);
  const dropped = start('FO', true, [6]);
  const result = finish(dropped);
  assert.equal(result.caught, false);
  assert.deepEqual(result.bases, [7, 6, null]);
});

test('外野の打球に対して進塁、帰塁、次の塁で停止を選択できる', () => {
  const steal = start('1B');
  steal.command('go');
  const tagged = finish(steal);
  assert.equal(tagged.hitBases, 1);
  assert.equal(tagged.outs, 1);
  const back = start('1B');
  back.command('go');
  back.update(4.6);
  assert.ok(back.batter.progress > 1);
  back.command('back');
  assert.deepEqual(finish(back).bases, [7, null, null]);
  const hold = start('2B');
  hold.command('go');
  hold.command('go');
  hold.update(4.6);
  hold.command('hold');
  assert.deepEqual(finish(hold).bases, [null, 7, null]);
  const triple = start('3B');
  triple.command('go');
  triple.command('go');
  assert.deepEqual(finish(triple).bases, [null, null, 7]);
});

test('走者ごとの指示でも前の走者を追い越さず、連打と長いフレームでも決着する', () => {
  let state = 77;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const codes: ResultCode[] = ['GO', 'DP', 'FO', 'SF', '1B', '2B', '3B'];
  for (let i = 0; i < 140; i++) {
    const p = start(
      codes[i % codes.length],
      i % 2 === 1,
      [6, 9, 25].map((n) => (rand() < 0.7 ? n : null)),
      rand() * 2 - 1,
      i % 3,
    );
    p.moveTo({ ...p.target });
    for (let step = 0; !p.done && step < 400; step++) {
      p.selected = Math.floor(rand() * 5) - 1;
      p.command(rand() < 0.5 ? 'go' : rand() < 0.5 ? 'back' : 'hold');
      p.queue(Math.floor(rand() * 4) + 1);
      const previous = p.defense.map((f) => ({ ...f }));
      p.update(0.1, rand() < 0.1 ? 1 : 0, rand() < 0.1 ? 1 : 0);
      for (const [j, f] of p.defense.entries()) assert.ok(dist(previous[j], f) < 0.88);
      let ahead = 5;
      for (const r of p.runners) {
        if (!r.active) continue;
        assert.ok(r.progress < ahead);
        assert.ok(r.destination >= r.reached && r.destination <= 4);
        ahead = r.progress;
      }
    }
    assert.ok(p.done);
    const result = p.result();
    const outs = p.initialOuts + result.outs;
    assert.ok(outs <= 3);
    if (outs < 3)
      assert.equal(
        result.outs + result.runs + result.bases.filter(Boolean).length,
        p.runners.length,
      );
  }
});

test('深い犠飛なら三塁走者は予約スタートで生還し、出遅れるとタッチアウト', () => {
  for (const early of [false, true]) {
    const p = start('SF', false, [null, null, 6], -0.77);
    if (!early) p.update(p.flight + 0.9);
    p.command('go');
    const result = finish(p);
    assert.equal(result.runs, early ? 1 : 0);
    assert.equal(result.outs, early ? 1 : 2);
  }
});

test('打球は野手の反応前から進み、打席から守備視点に切り替わる際も逆行しない', () => {
  for (const code of ['GO', 'FO', '2B'] as const) {
    const p = start(code);
    for (let i = 0; i < 10; i++) {
      const z = p.ball.z;
      p.update(0.05);
      assert.ok(p.ball.z < z);
    }
  }
});
