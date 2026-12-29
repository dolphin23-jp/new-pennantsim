import test from 'node:test';
import assert from 'node:assert/strict';
import { CanvasTexture, Vector3 } from 'three';
import { Athlete, pitchRelease } from '../src/players3d';

// Use the actual skinned rigs with an unpainted atlas in the Node test runner.
test('投手は手からボールを放し、投げ終わりに腕が前へ抜ける', () => {
  const actor = new Athlete(1, 18, 'pitcher', new CanvasTexture());
  actor.pose(0, 'pitch', 0.7);
  assert.ok(actor.throwHand.position.distanceTo(new Vector3(...pitchRelease)) < 1e-8);
  actor.pose(0, 'pitch', 0.74);
  assert.ok(actor.throwHand.position.z > pitchRelease[2]);
  assert.ok(actor.throwHand.position.y < pitchRelease[1]);
  actor.dispose();
});

test('足を上げた構えからスイングへつながり、内外角・高低の各コースでバットの先端までに当たる', () => {
  const actor = new Athlete(0, 7, 'batter', new CanvasTexture());
  actor.position.x = -0.97;
  const bat = actor.bat!;
  actor.pose(0, 'ready', 1);
  const hands = bat.position.clone(),
    orientation = bat.quaternion.clone();
  actor.pose(0, 'swing', 0);
  assert.ok(hands.distanceTo(bat.position) < 1e-8);
  assert.ok(orientation.angleTo(bat.quaternion) < 1e-6);
  for (const x of [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54]) {
    for (const y of [0.27, 0.49, 0.71, 0.93, 1.15, 1.37, 1.59]) {
      actor.pose(0, 'swing', 0.5, y, x);
      const hit = bat.worldToLocal(new Vector3(x, y, 0));
      assert.ok(Math.hypot(hit.x, hit.z) < 1e-6);
      assert.ok(hit.y >= 0.2 && hit.y <= 0.8);
    }
  }
  actor.dispose();
});

test('踏み込んだ打者は前足を固定して後ろ足のつま先で回る', () => {
  for (const number of [7, 25]) {
    const actor = new Athlete(0, number, 'batter', new CanvasTexture());
    const [{ shoe: back }, { shoe: front }] = actor['limbs'];
    const toe = () => back.localToWorld(new Vector3(0, -0.077, 0.21));
    actor.pose(0, 'swing', 0.15);
    const fixed = front.position.clone();
    const pivot = toe();
    for (let i = 15; i <= 100; i++) {
      actor.pose(i / 100, 'swing', i / 100);
      assert.ok(front.position.distanceTo(fixed) < 1e-7);
      const p = toe();
      assert.ok(Math.hypot(p.x - pivot.x, p.z - pivot.z) < 1e-7);
      assert.ok(p.y >= -1e-7 && p.y <= 0.016);
      for (const { thigh } of actor['limbs']) assert.ok(thigh.scale.y < 0.44);
    }
    actor.dispose();
  }
});

test('打者の構えと投手の足上げには個人差があり、踏み込み後の投球位置は共通', () => {
  const heights: number[] = [];
  const stances: number[] = [];
  for (const number of [3, 8, 11, 18]) {
    const pitcher = new Athlete(1, number, 'pitcher', new CanvasTexture());
    const hitter = new Athlete(0, number, 'batter', new CanvasTexture());
    stances.push(hitter.bat!.position.y);
    pitcher.pose(0, 'pitch', 0.32);
    const front = pitcher['limbs'][1].shoe;
    heights.push(front.position.y);
    pitcher.pose(0, 'pitch', 0.7);
    const planted = front.position.clone();
    assert.ok(pitcher.throwHand.position.distanceTo(new Vector3(...pitchRelease)) < 1e-8);
    for (let i = 62; i <= 100; i++) {
      pitcher.pose(i / 100, 'pitch', i / 100);
      assert.ok(front.position.distanceTo(planted) < 1e-7);
      for (const { thigh } of pitcher['limbs']) assert.ok(thigh.scale.y < 0.44);
    }
    pitcher.dispose();
    hitter.dispose();
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > 0.1);
  assert.ok(Math.max(...stances) - Math.min(...stances) > 0.04);
});

test('空振り・投球後は両手と足を次の初期姿勢まで戻す', () => {
  for (const role of ['pitcher', 'batter'] as const) {
    const actor = new Athlete(1, 18, role, new CanvasTexture());
    const initial = actor['skin'].skeleton.bones.map((b) => ({
      p: b.position.clone(),
      q: b.quaternion.clone(),
    }));
    const action = role === 'pitcher' ? 'pitch' : 'swing';
    for (let i = 0; i <= 50; i++) {
      actor.pose(0, action, 1, 0.93, 0, role === 'pitcher' ? 1.26 : 0, { reset: i / 50 });
      for (const { thigh, upper } of actor['limbs']) {
        assert.ok(thigh.scale.y < 0.51, role + ' leg ' + i + ' ' + thigh.scale.y);
        assert.ok(upper.scale.y < 0.435, role + ' arm ' + i + ' ' + upper.scale.y);
      }
    }
    actor['skin'].skeleton.bones.forEach((bone, i) => {
      assert.ok(bone.position.distanceTo(initial[i].p) < 1e-6, role + ' ' + i);
      assert.ok(bone.quaternion.angleTo(initial[i].q) < 1e-5, role + ' ' + i);
    });
    actor.dispose();
  }
});
