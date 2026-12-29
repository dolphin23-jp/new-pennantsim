import { makeTeams } from './data/clubs';

/** All state is JSON-safe. Team 0 is the user. Score tuples are [away, home]. */
export interface Player {
  name: string;
  number: number;
  position: string;
  contact: number;
  power: number;
  speed: number;
  control: number;
  velocity: number;
  ab: number;
  hits: number;
  hr: number;
  rbi: number;
  outs: number;
  k: number;
  er: number;
  pitches: number;
}

export interface Team {
  id: number;
  name: string;
  city: string;
  code: string;
  logo: string;
  color: string;
  wins: number;
  losses: number;
  draws: number;
  batters: Player[];
  pitchers: Player[];
  starter: number;
}

export type Score = [number, number];

export interface Fixture {
  away: number;
  home: number;
  date: string;
  runs: Score | null;
  /** Hits by the protagonist against his high-school rival. */
  duelHits?: number;
}

export interface Game {
  inning: number;
  top: boolean;
  outs: number;
  balls: number;
  strikes: number;
  pitches: number;
  pitchCounts: Score;
  /** User's bullpen. Only present after the first pitching change. */
  relief?: {
    used: number[];
    startPitches: number;
    facedBatter: boolean;
    /** Opposing jersey -> pitcher responsible until that runner leaves. */
    inherited: Record<number, number>;
  };
  /** Jersey numbers at first, second and third. */
  bases: (number | null)[];
  order: Score;
  runs: Score;
  hits: Score;
  lines: [number[], number[]];
  over: boolean;
  log: string[];
  lastKind: PitchKind | null;
  repeatCount: number;
}

export interface Season {
  teams: Team[];
  day: number;
  seed: number;
  schedule: Fixture[][];
  game: Game;
  buffs: { contact: number; power: number; control: number };
}

export type PitchKind = 'ストレート' | 'カーブ' | 'スライダー' | 'フォーク' | 'チェンジアップ';

export interface PitchInput {
  strike: boolean;
  swing?: boolean;
  powerSwing?: boolean;
  /** 0..1. Higher values are better for the player, both batting and pitching. */
  timing: number;
  aim: number;
  kind?: PitchKind;
  speed?: number;
}

export type ResultCode =
  | 'ball'
  | 'strike'
  | 'miss'
  | 'foul'
  | 'K'
  | 'BB'
  | 'HR'
  | '3B'
  | '2B'
  | '1B'
  | 'FO'
  | 'GO'
  | 'DP'
  | 'SF'
  | 'SH'
  | 'SB'
  | 'CS'
  | 'relief';

export interface Result {
  label: string;
  code: ResultCode;
  runs: number;
  atBatOver: boolean;
  halfOver: boolean;
  over: boolean;
}

/** Final state of one live ball. Runs exclude scores erased by a force out.
 * A batter can earn a single and still be tagged out trying for second. */
export interface PlayOutcome {
  bases: Game['bases'];
  runs: number;
  outs: number;
  hitBases: 0 | 1 | 2 | 3;
  caught: boolean;
  label: string;
}

/** One match every Wednesday and Saturday. Rotate the other five clubs around
 * club 0, then reverse the fixtures to give each pair both home advantages. */
function makeSchedule(): Fixture[][] {
  return Array.from({ length: 10 }, (_, day) => {
    const date = new Date(Date.UTC(2026, 3, 4 + Math.ceil(day * 3.5)));
    const weekday = '日月火水木金土'[date.getUTCDay()];
    const label = `${date.getUTCMonth() + 1}月${date.getUTCDate()}日(${weekday})`;
    const team = (offset: number) => 1 + ((day + 5 + offset) % 5);
    return [0, 1, 2].map((offset) => {
      const a = offset === 0 ? 0 : team(-offset);
      const b = team(offset);
      const reverse = offset === 0 ? day % 2 === 1 : day >= 5;
      return { away: reverse ? b : a, home: reverse ? a : b, date: label, runs: null };
    });
  });
}

function makeGame(): Game {
  return {
    inning: 1,
    top: true,
    outs: 0,
    balls: 0,
    strikes: 0,
    pitches: 0,
    pitchCounts: [0, 0],
    bases: [null, null, null],
    order: [0, 0],
    runs: [0, 0],
    hits: [0, 0],
    lines: [[0], []],
    over: false,
    log: [],
    lastKind: null,
    repeatCount: 0,
  };
}

export function createSeason(seed = Math.floor(Math.random() * 2 ** 32)): Season {
  return {
    teams: makeTeams(),
    day: 0,
    schedule: makeSchedule(),
    game: makeGame(),
    seed: seed >>> 0,
    buffs: { contact: 0, power: 0, control: 0 },
  };
}

// Keep random state inside the save so continuing a game won't reroll a play.
function roll(s: Season) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 2 ** 32;
}

function matchup(s: Season, fixture: Fixture) {
  const { top, order } = s.game;
  const away = s.teams[fixture.away];
  const home = s.teams[fixture.home];
  const offense = top ? away : home;
  const defense = top ? home : away;
  const index = order[top ? 0 : 1];
  return {
    away,
    home,
    batter: offense.batters[index],
    pitcher: defense.pitchers[defense.starter],
    batting: offense.id === 0,
    order: index + 1,
    pitchCount:
      s.game.pitchCounts[top ? 1 : 0] - (defense.id === 0 ? (s.game.relief?.startPitches ?? 0) : 0),
  };
}

export function current(s: Season) {
  return matchup(s, s.schedule[s.day][0]);
}

/** An announced walk can open a game before the first actual pitch. */
export function started(s: Season) {
  return !!(s.game.pitches || s.game.log.length || s.game.relief);
}

export function swap(s: Season, i: number, j: number): boolean {
  const order = s.teams[0].batters;
  if (started(s) || !order[i] || !order[j] || i === j) return false;
  [order[i], order[j]] = [order[j], order[i]];
  return true;
}

export function setStarter(s: Season, i: number): boolean {
  if (started(s) || !s.teams[0].pitchers[i]) return false;
  s.teams[0].starter = i;
  return true;
}

export function nextGame(s: Season) {
  if (!s.game.over || s.day + 1 >= s.schedule.length) return;
  s.day++;
  if (s.game.relief) s.teams[0].starter = s.game.relief.used[0];
  for (const team of s.teams) team.starter = (team.starter + 1) % team.pitchers.length;
  // Retain the original rotation for legacy ten-game saves.
  if (s.schedule.length === 10 && s.schedule[s.day][0].away === 1) s.teams[1].starter = 0;
  s.game = makeGame();
}

export function winningPercentage(t: Team) {
  return t.wins / Math.max(1, t.wins + t.losses);
}

/** Adapted from pennant-sim's season.ts. Draws do not count towards win
 * percentage. Ties break by wins, run differential and then original club order. */
export function standings(s: Season): Team[] {
  const margin = s.teams.map(() => 0);
  for (const fixture of s.schedule.flat()) {
    if (!fixture.runs) continue;
    const diff = fixture.runs[0] - fixture.runs[1];
    margin[fixture.away] += diff;
    margin[fixture.home] -= diff;
  }
  return s.teams
    .slice()
    .sort(
      (a, b) =>
        winningPercentage(b) - winningPercentage(a) ||
        b.wins - a.wins ||
        margin[b.id] - margin[a.id],
    );
}

const descriptions: Record<ResultCode, string> = {
  ball: 'ボール',
  strike: 'ストライク',
  miss: '空振り',
  foul: 'ファウル',
  K: '三振',
  BB: 'フォアボール',
  HR: 'ホームラン',
  '3B': 'スリーベース',
  '2B': 'ツーベース',
  '1B': 'ヒット',
  FO: 'フライアウト',
  GO: 'ゴロアウト',
  DP: 'ダブルプレー',
  SF: '犠牲フライ',
  SH: '送りバント成功',
  SB: '盗塁成功',
  CS: '盗塁失敗',
  relief: '投手交代',
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const rating = (value: number, bonus: number) => Math.min(99, value + bonus);

/** Keep the original atBat.ts pipeline (contact -> flight -> hit -> bases).
 * Input quality changes the odds of a line drive and carrying over the wall.
 * The original batted-ball hit rates are the reference at neutral quality. */
function battedBall(
  s: Season,
  quality: number,
  power: number,
  speed: number,
  tactic?: Tactic,
): ResultCode {
  const { outs, bases } = s.game;
  const edge = quality - 0.5;
  const flight = roll(s);
  const groundBias = tactic === 'ground' ? 0.18 : tactic === 'power' ? -0.07 : 0;
  const ground = flight < 0.45 - 0.48 * edge + groundBias;
  const line = !ground && flight < 0.64 + 0.15 * edge + groundBias;
  const homer = 0.069 * Math.exp((power - 70) / 36 + edge * 5);
  if (!ground && roll(s) < homer * (line ? 0.45 : 1)) return 'HR';

  const hitRate = ground ? 0.191 : line ? 0.604 : 0.147;
  // The condensed roster has no errors or defensive ratings. The +5pp
  // adjustment keeps CPU batting average near .250 across a season.
  if (roll(s) < hitRate + 0.05 + 0.64 * edge) {
    const extra = roll(s);
    const quickness = (speed - 65) / 900;
    const triple = (ground ? 0.004 : line ? 0.019 : 0.026) + quickness * 0.5;
    const double = (ground ? 0.024 : line ? 0.195 : 0.275) + quickness;
    if (extra < triple) return '3B';
    if (extra < triple + double) return '2B';
    return '1B';
  }
  if (ground) {
    return outs < 2 && bases[0] && roll(s) < 0.43 - (speed - 70) / 200 ? 'DP' : 'GO';
  }
  return outs < 2 && bases[2] && roll(s) < 0.38 ? 'SF' : 'FO';
}

type Matchup = ReturnType<typeof matchup>;

function resolvePitch(s: Season, play: Matchup, input?: PitchInput, tactic?: Tactic): ResultCode {
  const { game: g, buffs } = s;
  const { batter, pitcher, away, home } = play;
  const contact = rating(batter.contact, play.batting ? buffs.contact : 0);
  if (tactic === 'walk') return 'BB';
  const swingBonus =
    tactic === 'contact'
      ? -18
      : tactic === 'power'
        ? 14
        : input?.powerSwing === undefined
          ? 0
          : input.powerSwing
            ? 15
            : -5;
  const power = play.batting ? rating(batter.power, buffs.power) + swingBonus : batter.power;
  const userPitching = (g.top ? home : away).id === 0;
  const control = rating(pitcher.control, userPitching ? buffs.control : 0);
  const attackZone = tactic === 'strikeout' ? -0.105 : tactic === 'ground' ? 0.095 : 0;
  const strike = input?.strike ?? roll(s) < 0.52 + (control - 75) / 400 + attackZone;
  if (tactic === 'bunt') {
    if (!strike) return 'ball';
    const attempt = roll(s);
    if (attempt < 0.72 + (contact - 70) / 220) return 'SH';
    return attempt < 0.91 ? 'foul' : 'FO';
  }
  const edge = (contact - 72) / 240 - (pitcher.velocity - 150) / 165 - (control - 75) / 360;
  let quality: number;

  if (input && play.batting) {
    if (!input.swing) return strike ? 'strike' : 'ball';
    const timing = clamp(input.timing);
    const aim = clamp(input.aim);
    if (timing < 0.15 || aim < 0.12) return 'miss';
    quality = clamp(0.6 * timing + 0.4 * aim + edge - (strike ? 0 : 0.17));
    if (quality < 0.26) return 'miss';
    if (quality < 0.43 || roll(s) < 0.48 - 0.58 * quality) return 'foul';
  } else {
    // Pitch location is final (including any misses). A well-timed breaking
    // ball draws more chases, while repeating a pitch makes it easier to hit.
    let deception = 0;
    if (input) {
      const kind = input.kind ?? 'ストレート';
      g.repeatCount = kind === g.lastKind ? g.repeatCount + 1 : 1;
      g.lastKind = kind;
      deception =
        (0.7 * clamp(input.timing) + 0.3 * clamp(input.aim) - 0.5) * 0.46 -
        Math.min(0.18, (g.repeatCount - 1) * 0.06);
      if (!strike && kind !== 'ストレート') deception += 0.09;
    }
    // A chase pitch increases misses but risks falling behind in the count.
    // A low strike invites weak grounders, but puts the ball in play earlier.
    const chase = tactic === 'strikeout' ? 0.085 : deception;
    const approach =
      tactic === 'contact' ? 0.1 : tactic === 'power' ? -0.14 : tactic === 'ground' ? 0.065 : 0;
    const swing = (strike ? 0.63 - chase * 0.25 : 0.21 + chase) + (tactic === 'power' ? 0.09 : 0);
    if (roll(s) >= swing + (g.strikes === 2 ? 0.16 : 0)) return strike ? 'strike' : 'ball';
    if (roll(s) > (strike ? 0.85 : 0.58) + edge - chase + approach) return 'miss';
    if (roll(s) < 0.39) return 'foul';
    quality = clamp(0.52 + edge + (roll(s) - 0.5) * 0.35 - (strike ? 0 : 0.18) - deception);
  }
  return battedBall(s, quality, power, batter.speed, tactic);
}

// Runner speed, forced movement and extra-base rates follow pennant-sim's
// advBases. No extra advance is allowed on an inning-ending ground out.
function advance(s: Season, code: ResultCode, play: Matchup): number {
  const g = s.game;
  const team = g.top ? play.away : play.home;
  const [first, second, third] = g.bases;
  const batter = play.batter.number;
  const score = (jersey: number, chance: number) => {
    const runner = team.batters.find((p) => p.number === jersey)!;
    return roll(s) < (runner.speed >= 72 ? 0.58 : chance);
  };
  let runs = 0;
  switch (code) {
    case 'HR':
      runs = 1 + g.bases.filter(Boolean).length;
      g.bases = [null, null, null];
      break;
    case '3B':
      runs = g.bases.filter(Boolean).length;
      g.bases = [null, null, batter];
      break;
    case '2B': {
      const stop = first && !score(first, 0.43) ? first : null;
      runs = Number(!!third) + Number(!!second) + Number(!!first && !stop);
      g.bases = [null, batter, stop];
      break;
    }
    case '1B': {
      const stop = second && !score(second, 0.45) ? second : null;
      runs = Number(!!third) + Number(!!second && !stop);
      g.bases = [batter, first, stop];
      break;
    }
    case 'BB':
      if (first && second && third) runs = 1;
      g.bases = [batter, first ?? second, first && second ? second : third];
      break;
    case 'SH':
      g.bases = [null, first, second];
      break;
    case 'SF':
      g.bases[2] = null;
      runs = 1;
      break;
    case 'GO':
    case 'DP': {
      if (g.outs + (code === 'DP' ? 2 : 1) === 3) break;
      const loaded = code === 'GO' && first && second && third;
      const scores = third && (loaded || roll(s) < 0.55);
      const advanceSecond = second && (!third || scores) && (first || roll(s) < 0.45);
      const fromFirst = code === 'DP' ? null : first;
      const atSecond = advanceSecond ? fromFirst : (second ?? fromFirst);
      const atThird = advanceSecond ? second : scores ? null : third;
      runs = scores ? 1 : 0;
      g.bases = [null, atSecond, atThird];
      break;
    }
  }
  return runs;
}

function fieldCode(outcome: PlayOutcome): ResultCode {
  if (outcome.hitBases === 3) return '3B';
  if (outcome.hitBases === 2) return '2B';
  if (outcome.hitBases === 1) return '1B';
  if (outcome.caught && outcome.runs > 0) return 'SF';
  if (outcome.outs >= 2) return 'DP';
  return outcome.caught ? 'FO' : 'GO';
}

function settle(s: Season, fixture: Fixture) {
  const g = s.game;
  g.over = true;
  fixture.runs = [...g.runs];
  const away = s.teams[fixture.away];
  const home = s.teams[fixture.home];
  if (g.runs[0] === g.runs[1]) {
    away.draws++;
    home.draws++;
  } else if (g.runs[0] > g.runs[1]) {
    away.wins++;
    home.losses++;
  } else {
    away.losses++;
    home.wins++;
  }
}

function record(
  s: Season,
  fixture: Fixture,
  play: Matchup,
  pitchCode: ResultCode,
  outcome?: PlayOutcome,
  tactic?: Tactic,
): Result {
  const { game: g } = s;
  const { batter, pitcher } = play;
  const side = g.top ? 0 : 1;
  let code = outcome ? fieldCode(outcome) : pitchCode;
  if (tactic !== 'walk') {
    g.pitches++;
    g.pitchCounts[g.top ? 1 : 0]++;
    pitcher.pitches++;
  }
  if (code === 'ball' && ++g.balls === 4) code = 'BB';
  if ((code === 'strike' || code === 'miss') && ++g.strikes === 3) code = 'K';
  if (code === 'foul' && tactic === 'bunt' && g.strikes === 2) code = 'K';
  if (code === 'foul' && g.strikes < 2) g.strikes++;

  const label =
    tactic === 'walk'
      ? '申告敬遠'
      : tactic === 'bunt' && code === 'FO'
        ? 'バント失敗（小フライ）'
        : tactic === 'bunt' && code === 'K'
          ? 'スリーバント失敗'
          : outcome?.label || descriptions[code];
  if (code === 'ball' || code === 'strike' || code === 'miss' || code === 'foul') {
    return { code, label, runs: 0, atBatOver: false, halfOver: false, over: false };
  }

  g.balls = g.strikes = g.repeatCount = 0;
  g.lastKind = null;
  g.order[side] = (g.order[side] + 1) % 9;
  if (code !== 'BB' && code !== 'SF' && code !== 'SH') batter.ab++;
  const inherited = !play.batting && g.relief ? g.bases.slice().reverse() : undefined;
  // Keep the original ten-game growth pace over a full pennant.
  const growth = Math.ceil(s.schedule.length / 10);

  // A live play already moved the runners. Never roll CPU advancement again.
  if (outcome) g.bases = [...outcome.bases];
  let runs = outcome?.runs ?? advance(s, code, play);
  if (code !== 'HR' && !g.top && g.inning === 9) {
    // A non-homer walk-off ends when the winning run crosses.
    runs = Math.min(runs, g.runs[0] - g.runs[1] + 1);
  }
  const hit = code === 'HR' || code === '1B' || code === '2B' || code === '3B';
  if (hit) {
    g.hits[side]++;
    if (play.batting && batter.number === 7 && pitcher.name === '神崎 蓮') {
      fixture.duelHits = (fixture.duelHits ?? 0) + 1;
    }
    if (++batter.hits % (3 * growth) === 0) batter.contact = rating(batter.contact, 1);
    if (code === 'HR') {
      if (++batter.hr % growth === 0) batter.power = rating(batter.power, 1);
    }
  }
  const simulatedOuts = hit || code === 'BB' ? 0 : code === 'DP' ? 2 : 1;
  const outs = Math.min(outcome?.outs ?? simulatedOuts, 3 - g.outs);
  g.outs += outs;
  pitcher.outs += outs;
  if (code === 'K' && ++pitcher.k % (5 * growth) === 0)
    pitcher.control = rating(pitcher.control, 1);
  if (code !== 'DP') batter.rbi += runs;
  if (inherited && g.relief) {
    // The lead runner scores first, including when a reliever gives up a HR.
    // Remove an inherited runner from the ledger on both scoring and outs.
    const pen = g.relief;
    pen.facedBatter = true;
    let scored = 0;
    for (const jersey of inherited) {
      if (!jersey || g.bases.includes(jersey)) continue;
      const index = pen.inherited[jersey];
      if (scored < runs) {
        const charged = index === undefined ? pitcher : s.teams[0].pitchers[index];
        charged.er++;
        scored++;
      }
      delete pen.inherited[jersey];
    }
    pitcher.er += runs - scored;
  } else pitcher.er += runs;
  g.runs[side] += runs;
  g.lines[side][g.inning - 1] += runs;
  g.log.push(
    `${g.inning}回${g.top ? '表' : '裏'}　${batter.name}　${label}${runs ? '　+' + runs + '点' : ''}`,
  );

  const halfOver = completeHalf(s, fixture);
  return { code, label, runs, atBatOver: true, halfOver, over: g.over };
}

// Stealing can end a half-inning without completing a plate appearance.
function completeHalf(s: Season, fixture: Fixture) {
  const g = s.game;
  const walkoff = !g.top && g.inning === 9 && g.runs[1] > g.runs[0];
  const halfOver = g.outs === 3 || walkoff;
  if (halfOver) {
    if (g.relief) g.relief.inherited = {};
    g.balls = g.strikes = g.repeatCount = 0;
    g.lastKind = null;
  }
  if (walkoff || (g.outs === 3 && g.inning === 9 && (!g.top || g.runs[1] > g.runs[0]))) {
    settle(s, fixture);
  } else if (halfOver) {
    if (!g.top) g.inning++;
    g.top = !g.top;
    g.outs = 0;
    g.bases = [null, null, null];
    g.lines[g.top ? 0 : 1].push(0);
  }
  return halfOver;
}

export type AutoMode = 'atBat' | 'half' | 'game';

interface Delivery {
  input: PitchInput;
  outcome?: PlayOutcome;
}

function simulate(
  s: Season,
  fixture: Fixture,
  mode: AutoMode,
  delivery?: Delivery,
  tactic?: Tactic,
): Result {
  if (s.game.over) {
    return {
      code: 'strike',
      label: '試合終了',
      runs: 0,
      atBatOver: true,
      halfOver: true,
      over: true,
    };
  }
  let result: Result;
  do {
    const play = matchup(s, fixture);
    const code = resolvePitch(s, play, delivery?.input, tactic);
    result = record(s, fixture, play, code, delivery?.outcome, tactic);
    if (delivery || (mode === 'atBat' && result.atBatOver) || (mode === 'half' && result.halfOver))
      break;
  } while (!result.over);
  return result;
}

// A match and the two out-of-town results are committed on the same action.
// CPU fixtures share club records, never the user's live count or training bonuses.
function playUser(s: Season, mode: AutoMode, delivery?: Delivery, tactic?: Tactic) {
  const [fixture, ...others] = s.schedule[s.day];
  const result =
    tactic === 'steal' ? attemptSteal(s, fixture) : simulate(s, fixture, mode, delivery, tactic);
  if (result.over) {
    for (const match of others) {
      if (match.runs) continue;
      const cpu = { ...s, game: makeGame() };
      simulate(cpu, match, 'game');
      s.seed = cpu.seed;
    }
  }
  return result;
}

/** Resolve one live pitch. */
export function pitch(s: Season, input: PitchInput) {
  return playUser(s, 'atBat', { input });
}

/** Plan the trajectory without committing a pitch, standings or RNG changes. */
export function previewPitch(s: Season, input: PitchInput): ResultCode {
  return pitch(structuredClone(s), input).code;
}

/** Reproduce the previewed delivery, substituting the live field result. */
export function finishPlay(s: Season, input: PitchInput, play: PlayOutcome): Result {
  return playUser(s, 'atBat', { input, outcome: play });
}

/** Fast-forward from the current count. Returns the final pitch's result. */
export function auto(s: Season, mode: AutoMode) {
  return playUser(s, mode);
}

export type Tactic =
  'auto' | 'contact' | 'power' | 'bunt' | 'steal' | 'ground' | 'strikeout' | 'walk' | 'relief';
export interface TacticOption {
  id: Tactic;
  label: string;
  detail: string;
  disabled?: string;
}

function theft(s: Season) {
  const [first, second, third] = s.game.bases;
  const from = second && !third ? 1 : first && !second ? 0 : -1;
  if (from < 0) return;
  const runner = s.teams[0].batters.find((b) => b.number === s.game.bases[from])!;
  const { pitcher } = current(s);
  const rate = clamp(
    0.67 + (runner.speed - 70) * 0.008 - (pitcher.control - 75) * 0.002 - from * 0.15,
  );
  return { from, runner, rate, to: from ? '三塁' : '二塁' };
}

function nextArm(s: Season) {
  const team = s.teams[0];
  return team.pitchers.findIndex((_, i) => i !== team.starter && !s.game.relief?.used.includes(i));
}

/** Actions shown to the manager and validated again on execution. */
export function tactics(s: Season): TacticOption[] {
  const g = s.game;
  if (g.over) return [];
  const options: TacticOption[] = [
    { id: 'auto', label: 'おまかせ', detail: 'この打席を選手に任せる' },
  ];
  if (current(s).batting) {
    const [first, second, third] = g.bases;
    const attempt = theft(s);
    options.push(
      { id: 'contact', label: 'ミート重視', detail: '長打よりも確実性を優先する' },
      { id: 'power', label: '強振', detail: '三振を恐れず長打を狙う' },
      {
        id: 'bunt',
        label: '送りバント',
        detail: g.strikes === 2 ? 'ファウルで三振' : 'アウトと引き換えに進塁',
        disabled:
          g.outs === 2
            ? '二死では送れません'
            : third
              ? '三塁に走者がいます'
              : !first && !second
                ? '一・二塁の走者が必要です'
                : undefined,
      },
      {
        id: 'steal',
        label: '盗塁',
        detail: attempt
          ? attempt.runner.name +
            'が' +
            attempt.to +
            'へ（成功率' +
            Math.round(attempt.rate * 100) +
            '％）'
          : '次の塁を狙う',
        disabled: attempt ? undefined : '二塁か三塁を狙える走者が必要です',
      },
    );
  } else {
    const arm = s.teams[0].pitchers[nextArm(s)];
    const faced = g.relief
      ? g.relief.facedBatter
      : g.inning > 1 || g.outs > 0 || g.bases.some(Boolean) || g.hits[g.top ? 0 : 1] > 0;
    options.push(
      { id: 'ground', label: '打たせて取る', detail: '低めでゴロを誘い、四球を減らす' },
      { id: 'strikeout', label: '三振狙い', detail: '四球のリスクを取って空振りを誘う' },
      {
        id: 'walk',
        label: '申告敬遠',
        detail: g.bases.every(Boolean) ? '満塁のため押し出しで失点' : '打者を歩かせて次と勝負',
      },
      {
        id: 'relief',
        label: '投手交代',
        detail: arm
          ? arm.name +
            '（' +
            arm.velocity +
            ' km/h・制球' +
            rating(arm.control, s.buffs.control) +
            '）'
          : '救援を送る',
        disabled: !arm
          ? '登板可能な投手がいません'
          : !faced
            ? '最初の打者との対戦後に交代できます'
            : undefined,
      },
    );
  }
  return options;
}

// A break for the next bag on a pickoff move, before the next pitch. Even a
// caught stealing for out three leaves this batter due up in the next inning.
function attemptSteal(s: Season, fixture: Fixture): Result {
  const { runner, from, rate, to } = theft(s)!;
  const { game: g } = s;
  const code = roll(s) < rate ? 'SB' : 'CS';
  const label = to + 'への' + descriptions[code];
  g.bases[from] = null;
  if (code === 'SB') g.bases[from + 1] = runner.number;
  else {
    g.outs++;
    current(s).pitcher.outs++;
  }
  g.log.push(`${g.inning}回${g.top ? '表' : '裏'}　${runner.name}　${label}`);
  const halfOver = completeHalf(s, fixture);
  return { label, code, runs: 0, atBatOver: false, halfOver, over: g.over };
}

function substitute(s: Season): Result {
  const { game: g } = s;
  const team = s.teams[0],
    index = nextArm(s);
  const used = g.relief?.used ?? [];
  const inherited = g.relief?.inherited ?? {};
  for (const jersey of g.bases) if (jersey) inherited[jersey] ??= team.starter;
  used.push(team.starter);
  g.relief = { used, startPitches: g.pitchCounts[g.top ? 1 : 0], facedBatter: false, inherited };
  const label = '投手交代　' + team.pitchers[team.starter].name + ' → ' + team.pitchers[index].name;
  team.starter = index;
  g.repeatCount = 0;
  g.lastKind = null;
  g.log.push(`${g.inning}回${g.top ? '表' : '裏'}　${label}`);
  return { label, code: 'relief', runs: 0, atBatOver: false, halfOver: false, over: false };
}

/** Settle one plate appearance or one base/bench instruction. No queued
 * tactics leak into a later manual pitch, fast-forward or out-of-town game. */
export function manage(s: Season, id: Tactic): Result | undefined {
  const option = tactics(s).find((t) => t.id === id);
  if (!option || option.disabled) return;
  if (id === 'auto') return auto(s, 'atBat');
  if (id === 'relief') return substitute(s);
  return playUser(s, 'atBat', undefined, id);
}
