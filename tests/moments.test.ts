import assert from 'node:assert/strict';
import test from 'node:test';
import { auto, current, finishPlay, manage, pitch, type Season } from '../src/engine';
import { atMoment, momentLabel, seekMoment } from '../src/moments';
import { newLeague } from '../src/pennant';
import { finishPostGame, startPostseason } from '../src/postseason';

const delivery = { strike: true, swing: false, aim: 0, timing: 0 };

test('得点圏の攻守を正しく判定し、最初の該当打席の初球を消費しない', () => {
  for (const owner of [0, 11]) {
    for (const focus of ['chance', 'danger'] as const) {
      const s = newLeague(owner, 2026, 42);
      const manual = structuredClone(s);
      const straight = structuredClone(s);
      let count = 0;
      while (!manual.game.over) {
        const offense = manual.game.top ? manual.schedule[0][0].away : manual.schedule[0][0].home;
        const [, second, third] = manual.game.bases;
        if ((offense === 0) === (focus === 'chance') && (second || third)) break;
        if (manage(manual, 'auto')!.atBatOver) count++;
      }
      assert.ok(!manual.game.over && count > 0);
      assert.equal(seekMoment(s, focus), count);
      assert.deepEqual(s, manual);
      assert.ok(atMoment(s, focus));
      assert.equal(s.game.balls + s.game.strikes, 0);
      assert.equal(seekMoment(s, focus), 0);
      assert.deepEqual(s, manual);
      auto(s, 'game');
      auto(straight, 'game');
      assert.deepEqual(s, straight);
    }
  }
});

test('同じ背番号の相手打者は飛ばす。打席途中や再開時はカウントと乱数を維持', () => {
  const s = newLeague(11, 2026, 42);
  const target = s.teams[0].batters[0];
  assert.equal(current(s).batting, false);
  assert.equal(current(s).batter.number, target.number);
  assert.ok(!atMoment(s, 'batter', target.number));
  assert.ok(seekMoment(s, 'batter', target.number) >= 3);
  assert.equal(current(s).batter, target);
  pitch(s, delivery);
  assert.equal(s.game.strikes, 1);
  const saved = JSON.stringify(s);
  const restored: Season = JSON.parse(saved);
  assert.ok(atMoment(restored, 'batter', target.number));
  assert.equal(seekMoment(restored, 'batter', target.number), 0);
  assert.equal(JSON.stringify(restored), saved);
  seekMoment(restored, 'late');
  assert.equal(restored.game.inning, 7);
  assert.ok(restored.game.top);
  assert.equal(restored.game.outs, 0);
  auto(restored, 'game');
  auto(s, 'game');
  assert.deepEqual(restored, JSON.parse(JSON.stringify(s)));
});

test('打順にいない控え選手の打席が来なければ当日だけを一度確定する', () => {
  const s = newLeague(7, 2026, 43);
  const reference = structuredClone(s);
  const reserve = s.teams[0].reserves![0];
  assert.ok(seekMoment(s, 'batter', reserve.number) > 0);
  auto(reference, 'game');
  assert.deepEqual(s, reference);
  assert.ok(s.game.over);
  assert.ok(s.schedule[0].every((f) => f.runs));
  assert.ok(s.schedule[1].every((f) => !f.runs));
  assert.equal(momentLabel(s), '試合終了');
  assert.equal(atMoment(s, 'late'), false);
  assert.equal(seekMoment(s, 'late'), 0);
  assert.deepEqual(s, reference);
});

test('盗塁死で6回裏が終わるときは打席を数えず7回表で止まる', () => {
  const s = newLeague(0, 2026, 1980);
  Object.assign(s.game, {
    inning: 6,
    top: false,
    outs: 2,
    bases: [6, null, null],
    lines: [Array(6).fill(0), Array(6).fill(0)],
  });
  assert.equal(seekMoment(s, 'late'), 0);
  assert.equal(s.game.inning, 7);
  assert.ok(s.game.top);
  assert.match(s.game.log.at(-1)!, /盗塁失敗/);
  assert.deepEqual(s.game.order, [0, 0]);
});

test('同点・逆転・サヨナラの状況を区別し、手動の決勝打から次の試合を進めない', () => {
  const s = newLeague(1, 2026, 17);
  const g = s.game;
  g.bases = [null, 6, null];
  g.runs = [0, 1];
  assert.equal(momentLabel(s), '一打同点のピンチ');
  g.bases[0] = 9;
  assert.equal(momentLabel(s), '逆転のピンチ');
  g.top = false;
  g.runs = [1, 0];
  assert.equal(momentLabel(s), '逆転のチャンス');
  g.inning = 9;
  g.lines = [Array(9).fill(0), Array(9).fill(0)];
  g.lines[0][0] = 1;
  assert.equal(momentLabel(s), 'サヨナラのチャンス');
  assert.equal(seekMoment(s, 'chance'), 0);
  finishPlay(s, delivery, {
    bases: [null, 7, null],
    runs: 2,
    outs: 0,
    hitBases: 2,
    caught: false,
    label: '二塁打',
  });
  assert.ok(g.over);
  assert.deepEqual(s.schedule[0][0].runs, [1, 2]);
  const final = structuredClone(s);
  assert.equal(seekMoment(s, 'danger'), 0);
  assert.deepEqual(s, final);
});

test('CSでは自球団の対戦だけ操作し、他球場・次戦・公式戦の記録は変更しない', () => {
  const regular = newLeague(1, 2026, 42);
  const before = structuredClone(regular);
  const post = startPostseason(regular, 2026);
  const s = post.live!;
  assert.equal(s.schedule[0][0].home, 0);
  assert.ok(seekMoment(s, 'late') > 0);
  assert.equal(s.game.inning, 7);
  assert.ok(manage(s, 'auto'));
  seekMoment(s, 'batter', 999);
  assert.ok(s.game.over);
  assert.equal(post.series[0].games.length, 0);
  assert.ok(finishPostGame(post));
  assert.equal(post.series[0].games.length, 1);
  const cpu = structuredClone(post);
  for (const focus of ['danger', 'batter', 'chance', 'late'] as const) {
    assert.equal(atMoment(post.live!, focus, 7), false);
    assert.equal(seekMoment(post.live!, focus, 7), 0);
  }
  assert.deepEqual(post, cpu);
  assert.deepEqual(regular, before);
});
