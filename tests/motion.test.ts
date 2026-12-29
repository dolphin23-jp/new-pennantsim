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
