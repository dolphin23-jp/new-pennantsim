import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeason, auto, nextGame, pitch, current } from '../src/engine';
import { episodes } from '../src/story';
import { newPennant } from '../src/pennant';

test('背番号７の対決は開幕戦と再戦の個人成績をそれぞれ記録し、物語に反映する', () => {
  const s = createSeason(257);
  for (let i = 0; i <= 5; i++) {
    if (i === 0 || i === 5) {
      if (!current(s).batting) auto(s, 'half');
      const { pitcher, batter } = current(s);
      assert.equal(pitcher.name, '神崎 蓮');
      const before = batter.hits;
      pitch(s, { strike: true, swing: true, aim: 1, timing: 1, powerSwing: true });
      auto(s, 'game');
      const hits = batter.hits - before;
      assert.equal(s.schedule[i][0].duelHits ?? 0, hits);
      const scenes = episodes(s, [0, 1]);
      if (!i) assert.ok(scenes[2].body.includes(hits ? hits + '本' : '俺の勝ち'));
      else assert.ok(scenes[3].body.includes(hits ? '手紙' : '一本が出なかった'));
    } else {
      auto(s, 'game');
      assert.equal(s.schedule[i][0].duelHits, undefined);
    }
    nextGame(s);
  }
});

test('翌年以降の球団だよりは在籍選手を使い、交代や再読で配役・成績・乱数を変えない', () => {
  const topics = new Set<string>();
  for (let year = 2027; year <= 2029; year++) {
    const s = newPennant(year, 511);
    for (const t of s.teams) {
      for (const p of [...t.batters, ...t.reserves!, ...t.pitchers])
        p.name = t.city + p.number + ' 新人';
    }
    const before = structuredClone(s);
    const letters = episodes(s, [], year);
    topics.add(letters[0].title);
    assert.deepEqual(
      letters.map((c) => c.day),
      [0, 7, 15, 70, 139],
    );
    assert.doesNotMatch(JSON.stringify(letters), /蒼井|神崎|氷室/);
    for (const c of letters) {
      const t = s.teams[c.team];
      const roster = c.pitcher ? t.pitchers : [...t.batters, ...t.reserves!];
      assert.ok(roster.some((p) => p.name === c.actor && p.number === c.jersey));
    }
    assert.notEqual(episodes(s, [1, 1, 1, 1], year)[4].body, letters[4].body);
    assert.deepEqual(s, before);
    const t = s.teams[0];
    t.batters.reverse();
    t.pitchers.reverse();
    [t.batters[0], t.reserves![0]] = [t.reserves![0], t.batters[0]];
    assert.deepEqual(episodes(s, [], year), letters);
  }
  assert.equal(topics.size, 3);
});
