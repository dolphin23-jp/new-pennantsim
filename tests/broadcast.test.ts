import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { battingLoad, Clip, delivery, contactPoint, sampleClip, reelFrame } from '../src/broadcast';
import { pitchingCamera, broadcastCamera, chaseCamera, fieldCamera } from '../src/cameras';
import { createSeason, type PitchKind } from '../src/engine';
import { LivePlay } from '../src/live';

test('全5球種が同じ手元から指定コースへ到達し、変化量と減速を反映する', () => {
  const kinds: PitchKind[] = ['ストレート', 'フォーク', 'チェンジアップ', 'カーブ', 'スライダー'];
  const release = { x: -0.54, y: 2.53, z: -17.19 };
  const target = { x: 0.73, y: -0.45 };
  const mids = new Set<number>();
  for (const kind of kinds) {
    const at = (t: number) => delivery(kind, t, release, target, 147);
    assert.deepEqual(at(0), release);
    const end = at(1),
      contact = contactPoint(target);
    assert.ok(Math.abs(end.y - contact.y) < 1e-8 && Math.abs(end.x - contact.x) < 1e-8);
    assert.ok(end.z === 0 && at(0.5).z > release.z * 0.5);
    mids.add(at(0.5).y);
  }
  assert.equal(mids.size, 5);
});
test('リプレイを逆順にシークしても走者・球の位置が一致し、シーズンに書き込まない', () => {
  const s = createSeason(30);
  const p = new LivePlay(s, '2B', -0.36);
  const clip = new Clip(s, p.trajectory, 'カーブ', 120, { x: 0, y: 0 });
  const before = structuredClone(s);
  clip.record(p);
  p.command('go');
  for (let i = 0; i < 400 && !p.done; i++) {
    if (i === 100) p.command('back');
    p.update(1 / 24);
    clip.record(p);
  }
  assert.ok(p.done);
  const expected = structuredClone(clip.sample(1.73));
  for (const t of [clip.end, 0, 1, clip.end / 2, 0]) reelFrame(clip.shot(t));
  assert.deepEqual(clip.sample(1.73), expected);
  assert.deepEqual(before, s);
  assert.deepEqual(clip.sample(clip.end)?.ball, p.ball);
  assert.equal(clip.shot(0).pose, undefined);
  assert.equal(reelFrame(clip.shot(0)).swing, 0.5);
});
test('本塁返球の見本に捕球、送球とスライディングが記録される', () => {
  const c = sampleClip('tag');
  assert.equal(c.lastBase, 4);
  assert.ok(c.frames.some((f) => f.defense.some((a) => a.action === 'throw')));
  assert.ok(c.frames.some((f) => f.runners.some((a) => a.action === 'slide')));
  assert.ok(c.catchAt < c.lastAction);
  assert.equal(sampleClip('double').label, 'ダブルプレー');
});
test('守備操作中はカメラを固定し、縦画面でもバウンド後の打球が画面内に残る', () => {
  for (const aspect of [0.62, 1, 2.15]) {
    for (const code of ['GO', 'FO', 'SF', '1B', '2B', '3B'] as const) {
      const s = createSeason(12);
      s.game.top = false;
      const p = new LivePlay(s, code, -0.89);
      const initial = chaseCamera(p, aspect);
      for (let i = 0; i < 150 && p.stage === 'chase'; i++) {
        const view = fieldCamera(initial, p, aspect);
        assert.deepEqual(view, initial);
        assert.ok(Math.abs(p.ball.x - view.focus.x) < (view.height * aspect) / 2);
        assert.ok(Math.abs((p.ball.z - view.focus.z) * 0.8 - p.ball.y * 0.6) < view.height / 2);
        p.update(0.07);
      }
    }
  }
});
test('本塁打の追尾カメラはスタンド到達まで打球をフレーム内に保つ', () => {
  const c = sampleClip('homer');
  const camera = new PerspectiveCamera();
  for (const aspect of [0.64, 1.8, 2.4]) {
    for (let t = 0.15; t < c.end; t += 0.045) {
      const shot = c.shot(t);
      broadcastCamera(camera, shot, aspect);
      const b = c.flight.at(t);
      const point = new Vector3(b.x, b.y, b.z).project(camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1);
    }
  }
});

test('投球視点は縦長・横長とも投手と本塁が重ならず、コースの左右は捕手側と逆になる', () => {
  const cam = new PerspectiveCamera();
  for (const aspect of [0.44, 0.55, 0.68, 0.85, 1.3, 1.7, 2.3, 3.2]) {
    pitchingCamera(cam, aspect);
    const project = (x: number, y: number, z: number) => {
      const p = new Vector3(x, y, z).project(cam);
      assert.ok(
        Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1,
        aspect + ' ' + p.toArray(),
      );
      return p.x;
    };
    const left = project(0.36, 0.93, 0);
    assert.ok(project(0.45, 0.25, -18.44) < project(-0.56, 2.54, -17.19));
    assert.ok(project(-0.56, 2.54, -17.19) < left);
    assert.ok(left < project(-0.36, 0.93, 0));
    assert.ok(project(-0.36, 0.93, 0) < project(-1.4, 1.9, 0));
  }
});
test('打者は投球前から始動し、球速によらずスイング前に踏み込む', () => {
  for (const flight of [0.39, 0.78, 1.08, 1.49]) {
    assert.equal(battingLoad(-0.5, flight), 0);
    assert.ok(battingLoad(0, flight) > 0 && battingLoad(0, flight) < 1);
    assert.equal(battingLoad(flight - 0.16, flight), 1);
  }
});
