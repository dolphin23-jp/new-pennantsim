import assert from 'node:assert/strict';
import test from 'node:test';
import { newPennant } from '../src/pennant';
import { allPlayers, board, honors, payroll } from '../src/ledger';
import { openOffice, skip, offseason } from '../src/office';
import { autoMarket, finances, openMarket, sign, targets } from '../src/market';

test('率のタイトルは規定に到達した選手が対象。控えも対象に含め、同率なら連名', () => {
  const s = newPennant(2026, 1);
  const t = s.teams[0];
  t.wins = 10;
  const [starter, short] = t.batters,
    bench = t.reserves![0];
  Object.assign(starter, { pa: 31, ab: 30, hits: 12 });
  Object.assign(bench, { pa: 32, ab: 30, hits: 12 });
  Object.assign(short, { pa: 30, ab: 28, hits: 18 });
  const [eligible, relief] = t.pitchers;
  Object.assign(eligible, { outs: 30, er: 3 });
  Object.assign(relief, { outs: 29, er: 0 });
  assert.deepEqual(
    board(s, 0).map((x) => x.p),
    [starter, bench],
  );
  assert.deepEqual(
    board(s, 4).map((x) => x.p),
    [eligible],
  );
  const hitters = honors(s).find((line) => line.startsWith('首位打者'))!;
  assert.ok(hitters.includes(starter.name) && hitters.includes(bench.name));
});

test('ドラフト途中で再読込しても開幕確認と実際の契約が一致し、今季の記録は不変', () => {
  const s = newPennant(2026, 150);
  const o = openOffice();
  skip(o, s, 140);
  const completed = structuredClone(s);
  const m = (o.plan = openMarket(s, o.year, o.funds));
  const rookie = m.draft[0],
    out = targets(m, rookie)[0];
  assert.ok(sign(m, rookie.pro!.id, out.pro!.id));
  const preview = structuredClone(m);
  autoMarket(preview);
  const saved = JSON.parse(JSON.stringify(o)) as typeof o;
  const next = offseason(saved, s);
  assert.deepEqual(s, completed);
  assert.deepEqual(next.teams, preview.teams);
  assert.equal(saved.funds, finances(preview).remaining);
  assert.equal(payroll(next.teams[0]), finances(preview).payroll);
  assert.ok(!saved.plan);
  const archive = saved.books[0];
  assert.equal(archive.awards!.length, 8);
  assert.deepEqual(
    archive.roster!.map((p) => p.id),
    allPlayers(completed.teams[0]).map((p) => p.pro!.id),
  );
  assert.ok(!archive.roster!.some((p) => p.id === rookie.pro!.id));
  assert.ok(allPlayers(next.teams[0]).some((p) => p.pro!.id === rookie.pro!.id));
  assert.deepEqual(archive.moves, preview.moves);
});
