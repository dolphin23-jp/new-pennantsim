import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeason,
  current,
  pitch,
  previewPitch,
  finishPlay,
  type PitchInput,
  type PlayOutcome,
} from '../src/engine';

const input: PitchInput = {
  strike: true,
  swing: true,
  timing: 0.86,
  aim: 0.92,
  kind: 'カーブ',
};
const fly: PlayOutcome = {
  bases: [null, null, null],
  runs: 0,
  outs: 1,
  hitBases: 0,
  caught: true,
  label: '飛びつき捕球',
};

test('投打の仮判定で乱数、配球履歴、カウントや対戦成績は変わらない', () => {
  for (const day of [0, 1]) {
    const s = createSeason(124);
    s.day = day;
    for (let i = 0; i < 18; i++) {
      const before = structuredClone(s);
      const code = previewPitch(s, input);
      assert.equal(previewPitch(s, input), code);
      assert.deepEqual(s, before);
      assert.equal(pitch(s, input).code, code);
    }
  }
  const s = createSeason();
  s.game.strikes = 2;
  s.game.balls = 3;
  assert.equal(previewPitch(s, { ...input, swing: false }), 'K');
  assert.equal(previewPitch(s, { ...input, swing: false, strike: false }), 'BB');
  assert.equal(s.game.pitches, 0);
});

test('守備で安打を捕球。投球は一球だけ記録し、打者の安打を取り消す', () => {
  const s = createSeason(22);
  s.day = 1;
  const { batting, batter, pitcher } = current(s);
  assert.equal(batting, false);
  assert.equal(previewPitch(s, input), '1B');
  const cpu = structuredClone(s);
  pitch(cpu, input);
  const result = finishPlay(s, input, fly);
  assert.equal(s.seed, cpu.seed);
  assert.equal(result.code, 'FO');
  assert.equal(s.game.pitches, 1);
  assert.deepEqual(s.game.pitchCounts, [0, 1]);
  assert.equal(pitcher.pitches, 1);
  assert.equal(pitcher.outs, 1);
  assert.equal(batter.hits, 0);
  assert.equal(batter.ab, 1);
  assert.equal(s.game.outs, 1);
  assert.deepEqual(s.game.order, [1, 0]);
  assert.deepEqual(s.game.bases, [null, null, null]);
  assert.match(s.game.log[0], /飛びつき捕球/);
});

test('進塁判断で一塁打から二塁へ。二塁で刺されても安打と本塁生還は成立', () => {
  for (const safe of [true, false]) {
    const s = createSeason(0);
    s.game.bases = [null, 6, null];
    s.game.outs = 2;
    const { batter, pitcher } = current(s);
    assert.equal(previewPitch(s, input), '1B');
    const play: PlayOutcome = {
      bases: [null, safe ? batter.number : null, null],
      runs: 1,
      outs: safe ? 0 : 1,
      hitBases: safe ? 2 : 1,
      caught: false,
      label: safe ? '二塁セーフ' : '二塁タッチアウト',
    };
    const result = finishPlay(s, input, play);
    assert.equal(result.code, safe ? '2B' : '1B');
    assert.equal(result.halfOver, !safe);
    assert.equal(s.game.top, safe);
    assert.equal(batter.hits, 1);
    assert.equal(batter.rbi, 1);
    assert.equal(pitcher.er, 1);
    assert.equal(pitcher.outs, play.outs);
    assert.equal(s.schedule[0][0].duelHits, 1);
    assert.deepEqual(s.game.runs, [1, 0]);
    assert.deepEqual(s.game.hits, [1, 0]);
    assert.equal(s.game.lines[0][0], 1);
    assert.deepEqual(s.game.bases, play.bases);
    assert.notEqual(s.game.bases, play.bases);
  }
});

test('送球による併殺とタッチアップの犠牲フライで打点、打数、投球回を集計', () => {
  for (const sac of [true, false]) {
    const s = createSeason(6);
    s.game.bases = [4, null, 2];
    s.game.outs = 1;
    const { batter, pitcher } = current(s);
    const play: PlayOutcome = sac
      ? { ...fly, bases: [4, null, null], runs: 1, label: 'タッチアップ成功' }
      : { ...fly, caught: false, outs: 2, label: '併殺' };
    const result = finishPlay(s, input, play);
    assert.equal(result.code, sac ? 'SF' : 'DP');
    assert.equal(batter.ab, sac ? 0 : 1);
    assert.equal(batter.rbi, sac ? 1 : 0);
    assert.equal(pitcher.outs, sac ? 1 : 2);
    assert.equal(result.halfOver, !sac);
    assert.deepEqual(s.game.bases, play.bases);
  }
});

test('手動走塁のサヨナラで勝ち越し点まで計上。当日の他球場と順位も一度だけ更新', () => {
  const s = createSeason(1);
  s.day = 1;
  Object.assign(s.game, {
    inning: 9,
    top: false,
    bases: [null, 2, 44],
    lines: [Array(9).fill(0), Array(9).fill(0)],
  });
  const { batter, pitcher } = current(s);
  const play: PlayOutcome = {
    bases: [null, batter.number, null],
    runs: 2,
    outs: 0,
    hitBases: 2,
    caught: false,
    label: 'ライト線へ',
  };
  const result = finishPlay(s, input, play);
  assert.equal(result.over, true);
  assert.equal(result.runs, 1);
  assert.deepEqual(s.game.runs, [0, 1]);
  assert.equal(pitcher.er, 1);
  assert.equal(batter.rbi, 1);
  assert.ok(s.schedule[s.day].every((f) => f.runs));
  assert.equal(s.teams[0].wins, 1);
  for (const t of s.teams) assert.equal(t.wins + t.losses + t.draws, 1);
  const before = structuredClone(s);
  finishPlay(s, input, play);
  assert.deepEqual(s, before);
});
