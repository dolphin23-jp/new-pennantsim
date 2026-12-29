import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeason, type ResultCode } from '../src/engine';
import { LivePlay, dist } from '../src/live';
import { longBall, thrownBall, throwDuration, throwRelease } from '../src/trajectory';

const contact = { x: -0.21, y: 1.22 };

test('打球はバットの接触位置から出て、再生時も同じ時刻に同じ地点を通る', () => {
  const codes: ResultCode[] = ['1B', '2B', '3B', 'FO', 'SF', 'GO', 'DP'];
  for (const code of codes) {
    const play = new LivePlay(createSeason(42), code, 0.45, contact);
    const path = play.trajectory;
    const origin = path.at(0);
    assert.equal(Math.hypot(origin.x - contact.x, origin.y - contact.y, origin.z), 0);
    assert.ok(dist(path.at(play.flight), play.target) < 1e-6);
    const t = 1e-5;
    const vy = (path.at(t).y - contact.y) / t;
    const vh = dist(play.ball, path.at(t)) / t;
    assert.ok(Math.abs(path.exitSpeed - 3.6 * Math.hypot(vh, vy)) < 0.01);
    assert.ok(Math.abs(path.angle - (Math.atan2(vy, vh) * 180) / Math.PI) < 0.01);
    for (const dt of [0.043, 0.11, 0.416, 0.75]) {
      play.update(dt);
      assert.deepEqual(play.ball, path.at(play.elapsed));
    }
  }
});

test('外野への打球は空気抵抗で減速し横に曲がる。ライナーの最高点はフライより低い', () => {
  const [line, fly] = (['1B', 'FO'] as const).map(
    (code) => new LivePlay(createSeason(23), code, 0.42).trajectory,
  );
  for (const path of [line, fly]) {
    const a = path.at(0),
      b = path.at(path.duration / 2),
      c = path.at(path.duration);
    assert.ok(dist(a, b) > dist(b, c));
    assert.ok(Math.abs(b.x * c.z - b.z * c.x) / path.distance > 0.2);
    assert.ok(path.at(0.45 * path.duration).y > path.at(0.55 * path.duration).y);
  }
  assert.ok(line.at(line.duration / 2).y < fly.at(fly.duration / 2).y);
  assert.ok(line.angle < fly.angle);
});

test('ゴロはバウンドのたびに高さを失い、転がって止まる', () => {
  const path = new LivePlay(createSeason(123), 'GO', 0.6).trajectory;
  const peaks: number[] = [];
  let before = path.at(0).y,
    height = path.at(0.005).y;
  for (let i = 2; i < 400; i++) {
    const after = path.at(i * 0.005).y;
    if (height > before && height > after) peaks.push(height);
    before = height;
    height = after;
  }
  assert.ok(peaks.length >= 3);
  for (let j = 1; j < peaks.length; j++) assert.ok(peaks[j - 1] > peaks[j]);
  assert.ok(dist(path.at(path.duration), path.at(4)) > 1);
  assert.deepEqual(path.at(10), path.at(12));
});

test('長打と落球はフェンスで跳ね返り、守備が追いつける位置で止まる', () => {
  for (const code of ['2B', '3B', 'SF'] as const) {
    for (let i = -10; i <= 10; i++) {
      const play = new LivePlay(createSeason(253), code, i / 10);
      const path = play.trajectory;
      let prev = path.at(path.duration);
      for (let t = path.duration + 0.05; t < 17; t += 0.05) {
        const p = path.at(t);
        assert.ok(Math.hypot(p.x / 84, (p.z + 43) / 73) <= 1.000001);
        assert.ok(p.y > 0.036 && dist(p, prev) < 1.55);
        prev = p;
      }
      assert.deepEqual(path.at(20), path.at(25));
      play.update(35);
      assert.ok(play.done);
    }
  }
});

test('本塁打はフェンス上端を越えて観客席かスコアボードで止まり、ファウルは白線の外に落ちる', () => {
  for (const dir of [-1, -0.65, -0.1, 0, 0.1, 0.65, 1]) {
    for (const quality of [0, 0.5, 1]) {
      const hr = longBall('HR', dir, quality, contact);
      const p = hr.at(hr.duration);
      assert.deepEqual(p, hr.at(hr.duration + 0.5));
      assert.ok(p.y >= 4.12);
      assert.ok(Math.abs(p.x) < -p.z);
      assert.ok(Math.hypot(p.x, p.z) < hr.distance);
      assert.ok(hr.exitSpeed > 135 && hr.exitSpeed < 195);
      const foul = longBall('foul', dir, quality, contact);
      const landing = foul.at(foul.duration);
      assert.ok(Math.abs(landing.x) > -landing.z);
      assert.ok(Math.abs(landing.y - 0.037) < 1e-6);
    }
  }
});

test('送球は腕の振りの後に出て、距離に応じた高さで受け手へ届く', () => {
  const apex = (z: number) => {
    const from = { x: 0, z },
      to = { x: 0, z: 0 };
    const duration = throwDuration(-z);
    const at = (t: number) => thrownBall(from, to, t, duration);
    assert.equal(dist(from, at(0)), 0);
    const release = at(throwRelease);
    assert.equal(release.x, -0.32);
    assert.equal(release.z, z + 0.78);
    assert.equal(release.y, 1.56);
    assert.equal(dist(to, at(duration)), 0);
    return at((duration + throwRelease) / 2).y;
  };
  assert.ok(apex(-15) < apex(-70));
  assert.ok(throwDuration(15) < throwDuration(70));
});
