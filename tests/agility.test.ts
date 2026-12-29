import test from 'node:test';
import assert from 'node:assert/strict';
import { CanvasTexture, Vector3 } from 'three';
import { Athlete } from '../src/players3d';
import { createSeason } from '../src/engine';
import { LivePlay } from '../src/live';
import { Clip, sampleClip } from '../src/broadcast';
import { thrownBall, throwDuration, throwRelease } from '../src/trajectory';

test('野手は捕球後に両手を揃えて投げ、リリースの手元が送球の始点になる', () => {
  const actor = new Athlete(1, 4, 'fielder', new CanvasTexture());
  for (const height of [0.13, 1.28, 1.96]) {
    actor.pose(0, 'catch', 1, height);
    const hand = actor.throwHand.position.clone();
    actor.pose(0, 'throw', 0);
    assert.ok(actor.throwHand.position.distanceTo(hand) < 1e-8);
  }
  actor.pose(0, 'throw', 0.48);
  for (const angle of [0, 1.29, -2.3]) {
    const from = { x: 0, z: 0 },
      to = { x: 24 * Math.sin(angle), z: 24 * Math.cos(angle) };
    const release = thrownBall(from, to, throwRelease, throwDuration(24));
    const hand = actor.throwHand.position.clone().applyAxisAngle(new Vector3(0, 1, 0), angle);
    assert.ok(hand.distanceTo(new Vector3(release.x, release.y, release.z)) < 1e-8);
  }
  actor.dispose();
});
test('本塁タッチで走者が消えず、走る時の歩幅は移動距離に同期する', () => {
  const clip = sampleClip('tag');
  const last = clip.frames.at(-1)!;
  assert.equal(last.runners.find((r) => r.jersey === 6)?.action, 'slide');
  assert.equal(last.defense[1].height, 0.22);
  const i = clip.frames.findIndex((f) =>
    f.runners.some((r) => r.jersey === 6 && r.action === 'run'),
  );
  assert.ok(i > 0);
  const a = clip.frames[i].runners.find((r) => r.jersey === 6)!;
  const b = clip.frames[i + 1].runners.find((r) => r.jersey === 6)!;
  assert.ok(
    Math.abs((b.strideTime! - a.strideTime!) * 7 - Math.hypot(b.x - a.x, b.z - a.z)) < 1e-8,
  );
  const mid = clip
    .sample((clip.frames[i].at + clip.frames[i + 1].at) / 2)!
    .runners.find((r) => r.jersey === 6)!;
  assert.ok(Math.abs(mid.strideTime! - (a.strideTime! + b.strideTime!) / 2) < 1e-8);
});
test('一塁への駆け抜けは滑り込まず、送球の捕球姿勢が保たれる', () => {
  const clip = sampleClip('double');
  assert.ok(
    !clip.frames.some((f) => f.runners.some((r) => r.jersey === 7 && r.action === 'slide')),
  );
  const received = clip.frames.find((f) => f.handler === 2 && f.stage === 'glove')!;
  assert.equal(received.defense[2].height, 1.28);
  assert.equal(received.defense[2].k, 0.6);
});

test('複数の走者が本塁に生還しても残像を消し、塁に残る走者は起き上がる', () => {
  const s = createSeason(42);
  s.game.bases = [6, 9, 25];
  const play = new LivePlay(s, '3B', 0.46);
  play.command('go');
  const clip = new Clip(s, play.trajectory, 'カーブ', 130, { x: 0, y: 0 });
  for (let i = 0; i < 1500 && !play.done; i++) {
    play.update(1 / 60);
    clip.record(play);
  }
  assert.ok(play.done);
  assert.equal(play.result().runs, 2);
  assert.ok(clip.frames.some((f) => f.runners.some((r) => r.action === 'slide' && r.k > 1)));
  const final = clip.frames.at(-1)!.runners;
  assert.deepEqual(
    final.map((r) => r.jersey),
    play.runners.filter((r) => r.active).map((r) => r.jersey),
  );
  assert.ok(final.every((r) => r.action === 'idle'));
});
