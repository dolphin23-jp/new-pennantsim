import assert from 'node:assert/strict';
import test from 'node:test';
import { allPlayers, payroll } from '../src/ledger';
import { autoMarket, finances, openMarket } from '../src/market';
import {
  chooseSponsor,
  completeGame,
  expandLeague,
  grant,
  offseason,
  openOffice,
  readyForMarket,
  setPrice,
  skip,
  sponsors,
} from '../src/office';
import { interleagueTable, leagueTable, newLeague, newPennant, yearResults } from '../src/pennant';
import { simulatePost } from '../src/postseason';

test('12球団で3シーズン。所属リーグの順位賞金、スポンサー、短期決戦、ドラフトと年鑑を通して確認', () => {
  const office = openOffice();
  let s = newLeague(11, office.year, 1102);
  const clubs = s.teams.map((t) => t.clubId);
  for (let year = 2026; year <= 2028; year++) {
    const start = office.funds;
    assert.ok(chooseSponsor(office, s, 0));
    assert.ok(setPrice(office, s, 0));
    assert.ok(!readyForMarket(office, s));
    const games = skip(office, s, 143);
    assert.equal(games.length, 143);
    assert.equal(office.accounted, 143);
    assert.equal(
      office.income,
      games.reduce((sum, g) => sum + g.gate!.income, 0),
    );
    assert.equal(
      office.spectators,
      games.reduce((sum, g) => sum + g.gate!.spectators, 0),
    );
    assert.ok(office.spectators >= sponsors[0].goal);
    assert.equal(office.reward, sponsors[0].amount);
    const rank = leagueTable(s).findIndex((t) => t.id === 0) + 1;
    assert.equal(office.bonus, grant(rank));
    const funds = start + office.income + office.bonus + sponsors[0].amount;
    completeGame(office, s);
    assert.equal(office.funds, funds);

    const standings = yearResults(s);
    const exchange = interleagueTable(s)[0].id;
    const post = office.post!;
    assert.ok(!readyForMarket(office, s));
    assert.equal(offseason(office, s), s);
    simulatePost(post, 'stage');
    assert.ok(!readyForMarket(office, s));
    simulatePost(post, 'all');
    assert.ok(post.champion !== undefined);
    assert.equal(post.champion, post.series.at(-1)!.winner);
    assert.ok(readyForMarket(office, s));
    assert.deepEqual(yearResults(s), standings);

    const plan = (office.plan = openMarket(s, year, office.funds));
    autoMarket(plan);
    const turns = plan.moves.filter((m) => ['1巡目', '2巡目', '見送り'].includes(m.kind));
    assert.equal(new Set(plan.order).size, 12);
    assert.deepEqual(
      turns.map((m) => m.team),
      [...plan.order, ...plan.order],
    );
    for (const [i, id] of plan.order.entries()) {
      const team = plan.teams[id];
      assert.equal(team.league, (year + i + 1) % 2);
      assert.equal(standings.find((row) => row.team === id)!.rank, 6 - Math.floor(i / 2));
      const cap = id === 0 ? 30000 + funds : 55500 + Math.round((7000 * i) / 11);
      assert.ok(payroll(team) <= cap);
      assert.equal(allPlayers(team).length, 22);
    }
    const budget = finances(plan);
    assert.ok(budget.remaining >= 0);
    const next = offseason(office, s);
    assert.equal(office.year, year + 1);
    assert.equal(office.funds, funds - budget.cost);
    assert.equal(office.accounted, 0);
    assert.equal(office.post, undefined);
    assert.equal(office.plan, undefined);
    assert.equal(office.partner, undefined);
    assert.equal(office.reward, undefined);
    const [book] = office.books;
    assert.equal(book.year, year);
    assert.equal(book.champion, post.champion);
    assert.equal(book.exchange, exchange);
    assert.deepEqual(book.playoff, post.series);
    assert.deepEqual(book.standings, standings);
    assert.deepEqual(book.winter, budget);
    assert.deepEqual(book.moves, plan.moves);
    assert.deepEqual(next.teams, plan.teams);
    assert.deepEqual(
      next.teams.map((t) => t.clubId),
      clubs,
    );
    assert.equal(new Set(next.teams.flatMap(allPlayers).map((p) => p.pro!.id)).size, 264);
    assert.equal(next.schedule.length, 143);
    s = next;
  }
  assert.deepEqual(
    office.books.map((b) => b.year),
    [2028, 2027, 2026],
  );
});

test('旧6球団の記録とオフの補強を残して翌春に12球団へ移行する', () => {
  const office = openOffice();
  const s = newPennant(office.year, 606);
  skip(office, s, 140);
  assert.equal(office.post, undefined);
  assert.ok(readyForMarket(office, s));
  const legacyNext = offseason(office, s);
  assert.equal(office.books[0].standings.length, 6);
  const next = expandLeague(legacyNext, office.year);
  assert.equal(next.seed, legacyNext.seed);
  assert.equal(next.schedule.length, 143);
  assert.equal(next.teams.length, 12);
  assert.equal(leagueTable(next, 0).length, 6);
  assert.equal(leagueTable(next, 1).length, 6);
  for (const old of legacyNext.teams) {
    const team = next.teams[old.id];
    assert.equal(team.clubId, old.id);
    assert.equal(team.name, old.name);
    assert.deepEqual(allPlayers(team), allPlayers(old));
  }
  assert.equal(new Set(next.teams.flatMap(allPlayers).map((p) => p.pro!.id)).size, 264);
  assert.equal(expandLeague(next, office.year), next);
  assert.ok(chooseSponsor(office, next, 1));
  assert.equal(skip(office, next, 1)[0].day, 0);
  assert.equal(office.accounted, 1);
});
