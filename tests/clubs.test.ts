import assert from 'node:assert/strict';
import test from 'node:test';
import { CanvasTexture, Color, SkinnedMesh } from 'three';
import { prepareClubs, selectLineup } from '../src/academy';
import { portrait } from '../src/art';
import { makeLeagueTeams, makeTeams, uniformId } from '../src/data/clubs';
import { newLeague } from '../src/pennant';
import { uniforms } from '../src/pitcher';
import { Athlete, shirtName } from '../src/players3d';
import { episodes } from '../src/story';

test('どの球団を選んでも全264人の所属・背番号・能力・契約は変わらない', () => {
  const reference = newLeague(0).teams;
  assert.equal(reference.length, 12);
  for (const key of ['code', 'name', 'logo', 'color'] as const)
    assert.equal(new Set(reference.map((t) => t[key])).size, 12);
  const all = reference.flatMap((t) => {
    const roster = [...t.batters, ...t.pitchers, ...t.reserves!];
    assert.equal(new Set(roster.map((p) => p.number)).size, 22);
    assert.ok(roster.every((p) => p.name && p.pro?.id));
    return roster;
  });
  assert.equal(new Set(all.map((p) => p.name)).size, 264);
  for (const p of all) assert.match(shirtName(p.name), /^[A-Z]+$/);
  assert.equal(new Set(all.map((p) => p.pro!.id)).size, 264);
  for (let owner = 0; owner < 12; owner++) {
    const s = newLeague(owner);
    prepareClubs(s, 2026);
    assert.equal(s.teams[0].clubId, owner);
    assert.equal(new Set(s.teams.map((t) => t.clubId)).size, 12);
    s.teams.forEach((team, id) => {
      assert.deepEqual(team, { ...reference[uniformId(team)], id });
    });
  }
  for (const invalid of [-1, 12, 2.5, NaN])
    assert.throws(() => makeLeagueTeams(invalid), RangeError);
});

test('開幕年から球団だよりに自球団と交流戦の対戦相手が登場する', () => {
  for (let owner = 0; owner < 12; owner++) {
    const s = newLeague(owner);
    const letters = episodes(s, []);
    const opening = s.schedule.findIndex(([f]) => f.interleague);
    assert.deepEqual(
      letters.map((scene) => scene.day),
      [0, 7, opening, 70, 142],
    );
    const [opener] = s.schedule[opening];
    for (const scene of letters) {
      assert.equal(scene.team, scene.day === opening ? opener.home || opener.away : 0);
      const t = s.teams[scene.team];
      const cast = scene.pitcher ? t.pitchers : [...t.batters, ...t.reserves!];
      assert.ok(cast.some((p) => p.name === scene.actor && p.number === scene.jersey));
    }
  }
});

test('プレーオフのオーダーは故障者の代役を立て、復帰時に元の守備・打順に戻す', () => {
  const t = newLeague(11).teams[0];
  const catcher = t.batters.findIndex((p) => p.position === '捕手');
  const starter = t.batters[catcher];
  starter.injury = 2;
  selectLineup(t);
  assert.ok(t.reserves!.includes(starter));
  assert.equal(t.batters[catcher].position, '捕手');
  starter.injury = 0;
  selectLineup(t);
  assert.equal(t.batters[catcher], starter);
  assert.equal(starter.position, '捕手');
});

test('ユニフォーム・選手画像は自球団の選択順に左右されず旧セーブにも対応する', () => {
  makeTeams().forEach((t) => assert.equal(uniformId(t), t.id));
  for (const t of makeLeagueTeams(11)) {
    const id = uniformId(t);
    for (const pitcher of [true, false]) {
      const image = portrait(true, pitcher, 7, id);
      assert.equal(image, portrait(false, pitcher, 7, id));
      const [, x, y] = image.match(/background-position:([.\d]+)% ([.\d]+)%/)!;
      assert.ok(Number(x) <= 100 && Number(y) <= 100);
      if (id >= 6) assert.ok(image.includes(t.color) && image.includes('>' + t.logo + '</text>'));
    }
    const kit = uniforms[id];
    assert.ok(kit && kit.cap.length === 5 && kit.helmet.length === 6);
    if (id < 6) continue;
    const actor = new Athlete(id, t.batters[0], 'batter', new CanvasTexture());
    const mesh = actor.children.find((child) => child instanceof SkinnedMesh);
    assert.ok(mesh);
    const colors = mesh.geometry.getAttribute('color');
    const target = new Color(kit.colors[2]);
    const sample = new Color();
    let found = false;
    for (let i = 0; i < colors.count && !found; i++)
      found = sample.fromBufferAttribute(colors, i).getHex() === target.getHex();
    assert.ok(found, t.code);
    actor.dispose();
  }
});
