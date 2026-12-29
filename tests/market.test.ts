import assert from 'node:assert/strict';
import test from 'node:test';
import { isPitcher } from '../src/academy';
import { createSeason, standings, type Player, type Team } from '../src/engine';
import { allPlayers, payroll } from '../src/ledger';
import {
  applyMarket,
  autoMarket,
  finances,
  openMarket,
  pass,
  projected,
  sign,
  signingFee,
  targets,
  type Market,
} from '../src/market';
import { advance, newPennant } from '../src/pennant';

function validRosters(teams: Team[]) {
  const all = teams.flatMap(allPlayers);
  assert.equal(new Set(all.map((p) => p.pro!.id)).size, 132);
  assert.equal(new Set(all.map((p) => p.name)).size, 132);
  for (const t of teams) {
    assert.equal(t.batters.length, 9);
    assert.equal(t.pitchers.length, 9);
    assert.equal(t.reserves!.length, 4);
    assert.equal(new Set(t.batters.map((p) => p.position)).size, 9);
    assert.equal(new Set(allPlayers(t).map((p) => p.number)).size, 22);
    assert.ok(t.pitchers.every(isPitcher));
    assert.ok([...t.batters, ...t.reserves!].every((p) => !isPitcher(p)));
    assert.equal(t.wins + t.losses + t.draws + t.starter, 0);
    assert.equal(t.cover, undefined);
    for (const p of allPlayers(t)) {
      assert.ok(p.pro!.age >= 18 && p.pro!.age <= 40);
      assert.equal(
        p.ab + p.hits + p.hr + p.er + p.pitches + p.outs + p.k + (p.wins ?? 0) + (p.games ?? 0),
        0,
      );
      assert.equal(p.fatigue, 0);
      assert.equal(p.injury, 0);
    }
  }
}
function signOne(m: Market, p: Player, out: Player) {
  const current = payroll(m.teams[0]);
  const price = signingFee(p);
  const { id } = p.pro!;
  const estimate = projected(m, id, out.pro!.id)!;
  assert.equal(estimate.payroll, current + p.pro!.salary - out.pro!.salary);
  assert.equal(estimate.bonus, m.bonus + price);
  assert.equal(estimate.cost, estimate.bonus + Math.max(0, estimate.payroll - 30000));
  assert.equal(estimate.remaining, m.funds - estimate.cost);
  assert.ok(sign(m, id, out.pro!.id));
  assert.deepEqual(finances(m), estimate);
  const won = allPlayers(m.teams[0]).find((x) => x.pro!.id === id)!;
  assert.equal(won.number, out.number);
  assert.equal(won.name, p.name);
  assert.equal(sign(m, id, out.pro!.id), false);
}

test('順位の逆順で2巡。CPUの先行指名、編成・契約の試算、再読み込み後のFAを記録する', () => {
  const s = newPennant(2026, 202);
  s.teams.forEach((t, i) => {
    t.wins = 70 + [0, 1, 6, 8, -2, -4][i];
    t.losses = 140 - t.wins;
  });
  s.teams[0].hook = 'late';
  const untouched = structuredClone(s);
  const m = openMarket(s, 2026, 60000);
  assert.deepEqual(m, openMarket(s, 2026, 60000));
  assert.deepEqual(
    m.order,
    standings(s)
      .reverse()
      .map((t) => t.id),
  );
  assert.equal(m.round, 1);
  assert.equal(m.moves.filter((move) => move.kind === '1巡目').length, m.order.indexOf(0));
  const owner = m.teams[0],
    first = m.draft.find((p) => !isPitcher(p))!;
  const bad = owner.pitchers[0].pro!.id;
  assert.equal(projected(m, first.pro!.id, bad), undefined);
  assert.equal(sign(m, first.pro!.id, bad), false);
  const old = owner.batters[0];
  signOne(m, first, old);
  assert.equal(owner.batters[0].position, old.position);
  assert.equal(m.round, 2);
  assert.ok(!m.draft.some((p) => p.name === first.name));
  assert.ok(
    !targets(
      m,
      m.draft.find((p) => !isPitcher(p))!,
    ).some((p) => p.name === first.name),
  );
  const resumed: Market = JSON.parse(JSON.stringify(m));
  const second = m.draft.find(isPitcher)!;
  const release = targets(m, second)[0];
  for (const state of [m, resumed]) signOne(state, second, release);
  assert.deepEqual(m, resumed);
  assert.equal(m.round, 3);
  assert.equal(pass(m), false);
  for (const round of ['1巡目', '2巡目']) {
    assert.deepEqual(
      m.moves.filter((x) => x.kind === round).map((x) => x.team),
      m.order,
    );
  }
  const free = m.fa[0],
    backup = m.fa[1];
  signOne(m, free, targets(m, free)[0]);
  assert.equal(m.fa.length, 0);
  assert.equal(sign(m, backup.pro!.id, targets(m, backup)[0].pro!.id), false);
  const chosen = m.moves.filter((x) => ['1巡目', '2巡目', 'FA'].includes(x.kind)).map((x) => x.in);
  assert.equal(new Set(chosen).size, chosen.length);
  assert.deepEqual(s, untouched);
  const next = newPennant(2027, s.seed);
  assert.equal(applyMarket(m, next), finances(m).cost);
  assert.equal(next.teams[0].hook, 'late');
  validRosters(next.teams);
  assert.deepEqual(next.teams, m.teams);
  next.teams[0].batters[0].ab++;
  assert.equal(m.teams[0].batters[0].ab, 0);
});

test('資金ゼロで高額契約が集中しても、退団と育成昇格で赤字を回避して次年度へ進める', () => {
  const s = newPennant(2026, 80);
  for (const p of allPlayers(s.teams[0])) {
    p.contact = p.power = p.speed = p.control = 95;
    p.velocity = 158;
  }
  const retired = s.teams[0].pitchers[0];
  retired.pro!.age = 40;
  const m = openMarket(s, 2026, 0);
  assert.ok(m.moves.some((x) => x.kind === '引退' && x.out === retired.name));
  assert.ok(m.moves.some((x) => x.kind === '契約満了' && !x.team));
  assert.ok(finances(m).payroll <= 30000);
  const before = structuredClone(m);
  const d = m.draft[0],
    out = targets(m, d)[0];
  assert.ok(projected(m, d.pro!.id, out.pro!.id)!.remaining < 0);
  assert.equal(sign(m, d.pro!.id, out.pro!.id), false);
  assert.deepEqual(m, before);
  assert.ok(pass(m));
  autoMarket(m);
  assert.equal(m.round, 3);
  assert.equal(m.moves.filter((x) => !x.team && x.kind === '見送り').length, 2);
  const next = newPennant(2027, s.seed);
  assert.equal(applyMarket(m, next), 0);
  validRosters(next.teams);
});

test('旧10試合制と世代交代を繰り返した全6球団の人数・背番号・選手ID・守備位置を維持', () => {
  let s = createSeason(421);
  const openingNames = s.teams.flatMap(allPlayers).map((p) => p.name);
  advance(s, 10);
  for (let year = 2026; year < 2050; year++) {
    const m = openMarket(s, year, 40000);
    const next = newPennant(year + 1, s.seed);
    const cost = applyMarket(m, next);
    assert.ok(cost >= 0 && cost <= 40000);
    validRosters(next.teams);
    assert.deepEqual(
      m.moves.filter((x) => ['1巡目', '2巡目', '見送り'].includes(x.kind)).map((x) => x.team),
      [...m.order, ...m.order],
    );
    s = next;
  }
  assert.ok(s.teams.flatMap(allPlayers).every((p) => !openingNames.includes(p.name)));
});
