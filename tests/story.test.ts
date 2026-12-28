import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeason, auto, nextGame, pitch, current } from '../src/engine';
import { episodes } from '../src/story';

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
