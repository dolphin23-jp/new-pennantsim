import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auto,
  current,
  finishPlay,
  manage,
  nextGame,
  pitch,
  previewPitch,
  type Season,
} from '../src/engine';
import {
  enterGame,
  entryLabel,
  playable,
  skipOtherSide,
  validEntry,
  type Entry,
} from '../src/entry';
import { atMoment } from '../src/moments';
import { newLeague } from '../src/pennant';
import { finishPostGame, startPostseason } from '../src/postseason';

const input = { strike: true, aim: 1, timing: 1, swing: true };
const resume = <T>(state: T): T => JSON.parse(JSON.stringify(state));

test('ホーム・ビジター両方で攻撃のみ・投球のみを選び、相手側の半イニングだけを進める', () => {
  for (const owner of [0, 11]) {
    for (const mode of ['offense', 'defense'] as const) {
      const s = newLeague(owner, 2026, 71);
      const expected = structuredClone(s);
      const batting = mode === 'offense';
      if (current(expected).batting !== batting) auto(expected, 'half');
      expected.game.entry = { mode };
      assert.ok(enterGame(s, { mode }));
      assert.equal(current(s).batting, batting);
      assert.equal(skipOtherSide(s), false);
      assert.deepEqual(s, expected);
      auto(s, 'half');
      auto(expected, 'half');
      auto(expected, 'half');
      assert.equal(skipOtherSide(s), true);
      assert.deepEqual(s, expected);
      assert.equal(current(s).batting, batting);
      assert.equal(s.game.handsOn, undefined);
    }
  }
});

test('打席途中に操作方法を変えて保存しても、同じ打者のカウントから再開する', () => {
  const s = newLeague(0, 2026, 902);
  assert.ok(enterGame(s, { mode: 'offense' }));
  pitch(s, { ...input, swing: false });
  pitch(s, { ...input, swing: false, strike: false });
  const saved = resume(s);
  assert.equal(skipOtherSide(saved), false);
  assert.ok(enterGame(saved, { mode: 'once' }));
  assert.equal(entryLabel(saved), 'この打席だけ');
  assert.equal(saved.game.balls, 1);
  assert.equal(saved.game.strikes, 1);
  assert.equal(saved.seed, s.seed);
  const hitter = current(s).batter;
  assert.ok(enterGame(saved, { mode: 'batter', jersey: hitter.number }));
  assert.ok(entryLabel(saved).includes(hitter.name.split(' ')[0]));
  assert.equal(skipOtherSide(saved), false);
  assert.equal(saved.game.pitches, 2);
  assert.ok(enterGame(saved, { mode: 'defense' }));
  auto(s, 'half');
  s.game.entry = { mode: 'defense' };
  assert.deepEqual(resume(saved), resume(s));
  assert.deepEqual(saved.game.handsOn, {
    pitches: 2,
    batting: 2,
    pitching: 0,
    hits: 0,
    rbi: 0,
    strikeouts: 0,
  });
});

test('指定打者・得点圏・7回の初球に接続し、無効な指定では現在の出番を失わない', () => {
  for (const mode of ['chance', 'danger', 'batter', 'late'] as const) {
    const s = newLeague(11, 2026, 42);
    const jersey = s.teams[0].batters[3].number;
    const entry = mode === 'batter' ? { mode, jersey } : { mode };
    assert.ok(enterGame(s, entry));
    assert.ok(atMoment(s, mode, jersey));
    assert.deepEqual(s.game.entry, mode === 'late' ? undefined : entry);
    assert.equal(s.game.handsOn, undefined);
    const before = structuredClone(s);
    for (const invalid of [
      { mode: 'batter', jersey: s.teams[0].reserves![0].number },
      { mode: 'batter' },
      { mode: 'toString' } as unknown as Entry,
    ] as Entry[]) {
      assert.equal(validEntry(s, invalid), false);
      assert.equal(enterGame(s, invalid), false);
    }
    assert.deepEqual(s, before);
  }
});

function ninth(s: Season, top: boolean) {
  s.game.inning = 9;
  s.game.top = top;
  s.game.lines = [Array(9).fill(0), Array(top ? 8 : 9).fill(0)];
}

test('出番が来ずに9回裏省略・自動サヨナラで終了する場合は次戦に進めない', () => {
  for (const top of [true, false]) {
    const s = newLeague(top ? 11 : 0, 2026, 8);
    ninth(s, top);
    if (top) s.game.lines[1][0] = s.game.runs[1] = 12;
    assert.equal(enterGame(s, { mode: 'offense' }), false);
    assert.ok(s.game.over);
    assert.equal(s.game.top, top);
    assert.ok(s.game.runs[1] > s.game.runs[0]);
    assert.equal(s.game.entry, undefined);
    assert.equal(s.day, 0);
    assert.ok(s.schedule[0].every((f) => f.runs && !f.handsOn));
    const final = structuredClone(s);
    assert.equal(skipOtherSide(s), false);
    assert.equal(enterGame(s, { mode: 'once' }), false);
    assert.deepEqual(s, final);
  }
});

test('自操作の本塁打・打点だけを保存し、見送り三振・采配・他球場の記録と混同しない', () => {
  const s = newLeague(0, 2026, 2);
  s.game.bases = [6, 9, null];
  const before = structuredClone(s);
  assert.equal(previewPitch(s, input), 'HR');
  assert.deepEqual(s, before);
  assert.equal(pitch(s, input).code, 'HR');
  for (let i = 0; i < 3; i++) pitch(s, { ...input, swing: false });
  const tally = { pitches: 4, batting: 4, pitching: 0, hits: 1, rbi: 3, strikeouts: 0 };
  assert.deepEqual(s.game.handsOn, tally);
  assert.equal(s.schedule[0][0].handsOn, undefined);
  assert.ok(manage(s, 'power'));
  auto(s, 'game');
  assert.deepEqual(s.game.handsOn, tally);
  assert.deepEqual(s.schedule[0][0].handsOn, tally);
  assert.notEqual(s.schedule[0][0].handsOn, s.game.handsOn);
  assert.ok(s.schedule[0].slice(1).every((f) => f.runs && !f.handsOn));
  nextGame(s);
  assert.equal(s.game.handsOn, undefined);
  auto(s, 'game');
  assert.ok(s.schedule[1].every((f) => f.runs && !f.handsOn));
  assert.deepEqual(s.schedule[0][0].handsOn, tally);
});

test('自操作の奪三振だけを数え、被安打・失点・自動進行の奪三振は加算しない', () => {
  const s = newLeague(11, 2026, 6);
  assert.ok(enterGame(s, { mode: 'defense' }));
  pitch(s, input);
  pitch(s, input);
  assert.equal(pitch(s, input).code, 'K');
  assert.ok(manage(s, 'walk'));
  finishPlay(s, input, {
    bases: [null, current(s).batter.number, null],
    runs: 1,
    outs: 0,
    hitBases: 2,
    caught: false,
    label: '二塁打',
  });
  const saved = resume(s);
  auto(saved, 'game');
  assert.deepEqual(saved.schedule[0][0].handsOn, {
    pitches: 4,
    batting: 0,
    pitching: 4,
    hits: 0,
    rbi: 0,
    strikeouts: 1,
  });
  assert.ok(saved.teams[0].pitchers.reduce((sum, p) => sum + p.k, 0) > 1);
});

test('自操作のサヨナラ打は決勝の1点だけを打点にして最終球まで保存する', () => {
  const s = newLeague(11, 2026, 55);
  ninth(s, false);
  s.game.bases = [null, 6, 9];
  assert.ok(enterGame(s, { mode: 'chance' }));
  const result = finishPlay(s, input, {
    bases: [null, 7, null],
    runs: 2,
    outs: 0,
    hitBases: 2,
    caught: false,
    label: 'サヨナラ',
  });
  assert.ok(result.over);
  assert.deepEqual(s.schedule[0][0].runs, [0, 1]);
  assert.equal(s.schedule[0][0].keyPlay?.call, 'サヨナラ');
  assert.equal(s.schedule[0][0].keyPlay?.runs, 1);
  assert.deepEqual(s.schedule[0][0].handsOn, {
    pitches: 1,
    batting: 1,
    pitching: 0,
    hits: 1,
    rbi: 1,
    strikeouts: 0,
  });
  assert.equal(playable(s), false);
});

test('CSの自操作記録を対戦表に引き継ぎ、次の他球団戦を操作できない', () => {
  const regular = newLeague(1, 2026, 41);
  const before = structuredClone(regular);
  const post = startPostseason(regular, 2026);
  const s = post.live!;
  assert.ok(enterGame(s, { mode: 'offense' }));
  pitch(s, { ...input, swing: false });
  const saved = resume(post);
  const live = saved.live!;
  assert.ok(enterGame(live, { mode: 'defense' }));
  pitch(live, input);
  auto(live, 'game');
  assert.ok(finishPostGame(saved));
  const tally = saved.series[0].games[0].handsOn!;
  assert.equal(tally.pitches, 2);
  assert.equal(tally.pitching, 1);
  assert.equal(tally.batting, 1);
  assert.equal(saved.live!.game.handsOn, undefined);
  assert.equal(saved.live!.game.entry, undefined);
  assert.equal(playable(saved.live!), false);
  const cpu = structuredClone(saved);
  assert.equal(enterGame(saved.live!, { mode: 'offense' }), false);
  assert.equal(enterGame(saved.live!, { mode: 'late' }), false);
  assert.deepEqual(saved, cpu);
  assert.deepEqual(regular, before);
});

test('自動進行でも結果詳細には最終的な同点または勝ち越しの打席を残す', () => {
  for (const owner of [0, 11]) {
    const s = newLeague(owner, 2026, 51);
    for (let i = 0; i < 24; i++) {
      auto(s, 'game');
      const f = s.schedule[s.day][0];
      const [away, home] = f.runs!;
      if (!away && !home) assert.equal(f.keyPlay, undefined);
      else {
        const play = f.keyPlay!;
        assert.ok(play);
        if (away === home) assert.equal(play.call, '同点');
        else {
          assert.equal(play.top, away > home);
          assert.ok(['サヨナラ', '逆転', '先制', '勝ち越し'].includes(play.call));
        }
        assert.ok(
          s.game.log.includes(
            `${play.inning}回${play.top ? '表' : '裏'}　${play.name}　${play.label}　+${play.runs}点`,
          ),
        );
      }
      const saved = resume(f.keyPlay ?? null);
      nextGame(s);
      assert.deepEqual(f.keyPlay ?? null, saved);
    }
  }
});
