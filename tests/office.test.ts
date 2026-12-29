import assert from 'node:assert/strict';
import test from 'node:test';
import { auto, createSeason, nextGame, pitch } from '../src/engine';
import {
  account,
  completeGame,
  fund,
  grant,
  chooseSponsor,
  setPrice,
  tickets,
  sponsors,
  estimate,
  offseason,
  openOffice,
  price,
  skip,
} from '../src/office';
import { newPennant, reportAt, reports, yearResults } from '../src/pennant';

test('手動試合は終了時のみ入金し、セーブ再開や連戦への切り替えで再入金しない', () => {
  const s = newPennant(2026, 15);
  const o = openOffice();
  pitch(s, { aim: 0, timing: 0, strike: true });
  completeGame(o, s);
  assert.deepEqual(o, openOffice());
  auto(s, 'game');
  completeGame(o, s);
  assert.deepEqual(o, { ...openOffice(), funds: 30065, income: 65, lastReceipt: 65, accounted: 1 });

  const saved = JSON.parse(JSON.stringify({ s, o }));
  completeGame(saved.o, saved.s);
  account(saved.o, saved.s, reportAt(saved.s, 0)!);
  assert.deepEqual(saved.o, o);
  assert.deepEqual(
    skip(saved.o, saved.s, 2).map((r) => r.day),
    [1, 2],
  );
  assert.equal(saved.o.funds, 30195);
  assert.equal(saved.o.spectators, 0);
  assert.equal(saved.o.accounted, 3);
});

test('週末の加算は土日のみ。スタンド増設はホームの動員と収入にのみ影響する', () => {
  const s = newPennant(2026, 12);
  const o = openOffice();
  const expanded = openOffice();
  const same = structuredClone(s);
  assert.ok(fund(expanded, same, 'seats'));
  skip(o, s, 3);
  skip(expanded, same, 3);
  assert.equal(expanded.spectators, 0);
  assert.equal(expanded.income, o.income);
  for (const extra of [0, 4400, 4400]) {
    const before = o.spectators;
    const [report] = skip(o, s, 1);
    assert.equal(report.home, 0);
    const [expandedReport] = skip(expanded, same, 1);
    assert.deepEqual(expandedReport, {
      ...report,
      gate: { spectators: report.gate!.spectators + 3000, income: report.gate!.income + 54 },
    });
    const { wins, losses } = s.teams[0];
    const expected = 16800 + Math.round((8500 * (wins + 2)) / (wins + losses + 4)) + extra;
    assert.equal(o.spectators - before, expected);
    assert.equal(o.lastReceipt, 65 + Math.round(expected * 0.018));
    assert.equal(expanded.lastReceipt - o.lastReceipt, 54);
  }
  assert.equal(expanded.spectators - o.spectators, 9000);
  assert.equal(expanded.funds - o.funds, -11500 + 3 * 54);
});

test('投資は段階ごとに値上がりし、予算不足、上限到達、試合中には決済しない', () => {
  const s = newPennant(2026, 32);
  const o = openOffice();
  assert.ok(fund(o, s, 'contact'));
  assert.equal(price(o, 'contact'), 10500);
  assert.ok(fund(o, s, 'contact'));
  assert.equal(price(o, 'contact'), 14000);
  assert.equal(fund(o, s, 'contact'), false);
  assert.equal(o.funds, 12500);
  assert.equal(o.expenses, 17500);
  assert.equal(s.buffs.contact, 4);

  o.funds += 50000;
  assert.ok(fund(o, s, 'contact'));
  assert.equal(fund(o, s, 'contact'), false);
  assert.ok(fund(o, s, 'power'));
  assert.ok(fund(o, s, 'control'));
  assert.equal(o.expenses, 47500);
  assert.equal(o.funds, 32500);
  assert.deepEqual(s.buffs, { contact: 6, power: 2, control: 2 });
  assert.equal(s.seed, 32);
  const before = structuredClone(o);
  pitch(s, { aim: 0, timing: 0, strike: true });
  assert.equal(fund(o, s, 'seats'), false);
  auto(s, 'game');
  assert.equal(fund(o, s, 'seats'), false);
  assert.deepEqual(o, before);
});

test('旧セーブは再開後の試合分のみ精算し、全10試合の成績を残して翌年へ移行', () => {
  const s = createSeason(27);
  for (let i = 0; i < 4; i++) {
    auto(s, 'game');
    nextGame(s);
  }
  const o = openOffice();
  o.accounted = s.day;
  assert.equal(skip(o, s, 1)[0].day, 4);
  assert.equal(o.income, 65);
  assert.equal(skip(o, s, 99).length, 5);
  assert.equal(reports(s).length, 6);
  assert.equal(o.accounted, 10);
  assert.equal(o.bonus, grant(reportAt(s, 9)!.rank));
  assert.equal(o.funds, 30000 + o.income + o.bonus);
  const next = offseason(o, s);
  assert.equal(next.schedule.length, 140);
  assert.deepEqual(o.books[0].standings, yearResults(s));
  for (const row of o.books[0].standings) assert.equal(row.wins + row.losses + row.draws, 10);
});

test('最終戦の順位賞金は一度のみ。翌年は残高とスタンドを引き継ぎ、収支とコーチ効果をリセット', () => {
  const s = newPennant(2026, 99);
  const o = openOffice();
  assert.ok(fund(o, s, 'seats'));
  assert.ok(fund(o, s, 'contact'));
  skip(o, s, 139);
  assert.equal(offseason(o, s), s);
  assert.equal(o.books.length, 0);
  assert.equal(o.bonus, 0);
  const previous = o.funds;
  auto(s, 'game');
  completeGame(o, s);
  const rank = yearResults(s).find((row) => row.team === 0)!.rank;
  assert.equal(o.bonus, [18000, 12000, 9000, 6000, 4500, 3500][rank - 1]);
  assert.equal(o.funds, previous + o.lastReceipt + o.bonus);
  assert.equal(o.funds, 30000 + o.income + o.bonus - o.expenses);
  const { funds: beforeWinter, spectators } = o;
  assert.equal(
    reports(s).reduce((total, g) => total + g.gate!.income, 0),
    o.income,
  );
  assert.equal(
    reports(s).reduce((total, g) => total + g.gate!.spectators, 0),
    spectators,
  );
  assert.deepEqual(skip(o, s, 1), []);
  completeGame(o, s);
  const next = offseason(o, s);
  assert.equal(o.books.length, 1);
  const [book] = o.books;
  assert.equal(book.year, 2026);
  const funds = beforeWinter - book.winter!.cost;
  assert.equal(book.winter!.cost, Math.max(0, book.winter!.payroll - 30000) + book.winter!.bonus);
  assert.equal(book.funds, funds);
  assert.equal(book.roster!.length, 22);
  assert.ok(book.awards!.length > 4);
  assert.equal(book.winter!.remaining, funds);
  assert.equal(book.spectators, spectators);
  assert.deepEqual(book.standings, yearResults(s));
  assert.ok(s.teams[0].batters.some((p) => book.star.startsWith(p.name)));
  assert.ok(s.teams[0].pitchers.some((p) => book.ace.startsWith(p.name)));
  const fresh = openOffice(2027);
  fresh.levels.seats = 1;
  assert.deepEqual(o, { ...fresh, funds, books: [book] });
  assert.deepEqual(next.buffs, { contact: 0, power: 0, control: 0 });
  skip(o, next, 1);
  assert.equal(o.funds, funds + 65);
  assert.equal(o.accounted, 1);
});

test('入場料、動員目標とスポンサー報酬は各年の試合と連動して確定する', () => {
  const s = newPennant(2026, 278),
    o = openOffice();
  assert.ok(chooseSponsor(o, s, 0));
  assert.ok(!chooseSponsor(o, s, 1));
  assert.ok(setPrice(o, s, 0));
  const projected = estimate(o, s.teams[0], false);
  assert.ok(projected.spectators > estimate(o, s.teams[0], false, 1).spectators);
  assert.ok(estimate(o, s.teams[0], false, 2).spectators < projected.spectators);
  assert.equal(
    projected.income,
    65 + Math.round((projected.spectators * tickets[0].price) / 10000),
  );
  skip(o, s, 139);
  const before = o.funds;
  skip(o, s, 1);
  assert.ok(o.spectators >= sponsors[0].goal);
  assert.equal(o.reward, sponsors[0].amount);
  assert.equal(o.funds, before + o.lastReceipt + o.bonus + o.reward!);
  completeGame(o, s);
  assert.equal(o.funds, before + o.lastReceipt + o.bonus + o.reward!);
  assert.ok(!setPrice(o, s, 1));
  const fresh = offseason(o, s);
  assert.equal(o.ticket, undefined);
  assert.equal(o.partner, undefined);
  assert.equal(o.reward, undefined);
  skip(o, fresh, 10);
  assert.ok(!chooseSponsor(o, fresh, 0));
});
