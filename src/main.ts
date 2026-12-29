import { changeLineup } from './personnel';
import { prepareClubs } from './academy';
import { openMarket } from './market';
import '@fontsource/barlow-condensed/latin-900-italic.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './style.css';
import './play.css';
import { LivePlay, fair, type RunCommand } from './live';
import { drills, practiceList, startHud, updateHud } from './playHud';
import {
  auto,
  manage,
  availableRelievers,
  pitchingRole,
  started,
  type Tactic,
  createSeason,
  current,
  nextGame,
  pitch,
  previewPitch,
  finishPlay,
  type PitchInput,
  setStarter,
  swap,
  type PitchKind,
  type AutoMode,
  type Season,
} from './engine';
import type { Frame, Point } from './field';
import type { Tour } from './world';
import { icon } from './art';
import { View } from './view';
import { Desk } from './desk';
import { newLeague, finished } from './pennant';
import { finishPostGame, simulatePost } from './postseason';
import { button } from './widgets';
import { makeLeagueTeams } from './data/clubs';
import { skip, openOffice, completeGame, offseason, readyForMarket, expandLeague } from './office';
import { type Screen, header, deck, select, actionLabel, overlay, pitches } from './hud';
import { introduce, announce, clearPresentation } from './presentation';
import { playable, enterGame, validEntry, skipOtherSide, exhausted, type Entry } from './entry';
import { entryMenu, batterMenu, afterTurn, entryHeadline } from './entryUI';
import { page, panel, modal, story, result, type Save } from './panels';
import { episodes } from './story';
import { sound, muteSound } from './audio';
import { battingLoad, Clip, contactPoint, releaseTime, smooth, slideProgress } from './broadcast';
import { longBall } from './trajectory';
import { Replay, hitStats } from './replay';

const KEY = 'pennant-ace-v1';
let warning = 0;
function toast(text: string) {
  const box = select('#toast');
  box.textContent = text;
  box.classList.add('show');
  clearTimeout(warning);
  warning = window.setTimeout(() => box.classList.remove('show'), 2700);
}
function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data: Save = JSON.parse(raw, (_, value) => {
        if (typeof value === 'string' && /[<>"'&]/.test(value))
          throw new Error('Invalid save text');
        return value;
      });
      if (
        data.season.game.pitchCounts &&
        current(data.season).pitcher &&
        Array.isArray(data.history)
      ) {
        if (!data.office) {
          data.office = openOffice();
          data.office.accounted = data.season.day;
        }
        if (data.season.schedule.length === 140 && !data.season.teams[0].reserves)
          prepareClubs(data.season, data.office.year);
        return data;
      }
    }
  } catch {
    toast('保存データを読み込めませんでした');
  }
  return {
    picking: true,
    season: newLeague(),
    office: openOffice(),
    history: [],
    audio: true,
    slow: false,
    assist: true,
  };
}
const save = load();
let s = save.season;
// The regular season stays frozen while the desk or broadcast works on
// the live postseason game. Persist only the canonical save.
const activeSave = (): Save => (s === save.season ? save : { ...save, season: s });
const desk = new Desk();
let screen: Screen = 'home';
function persist() {
  completeGame(save.office, save.season);
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    toast('ブラウザに保存できませんでした');
  }
}
const fx = (cue: Parameters<typeof sound>[0]) => {
  if (save.audio) sound(cue);
};
let field: View;
if (save.fixedCamera === undefined && matchMedia('(prefers-reduced-motion: reduce)').matches)
  save.fixedCamera = true;

let clip: Clip | undefined, lastClip: Clip | undefined, reel: Replay | undefined;
let lastBounce = 0,
  sliding = false,
  homerCall = false;
function leaveReel() {
  document.body.classList.remove('replaying');
  reel = undefined;
  refresh();
}

const center = () => ({ x: 0, y: 0 });
const f: Frame = {
  aim: center(),
  power: false,
  wind: 0,
  swing: 0,
  flight: -1,
  target: center(),
  kind: 'ストレート',
  hit: -1,
  homer: false,
  direction: 0,
  grounder: false,
  showTarget: true,
};
const gauge = select('#gauge'),
  needle = select('#gauge i'),
  feedback = select('#feedback');
const limit = (x: number, low = 0, high = 1) => Math.max(low, Math.min(high, x));
let play: LivePlay | undefined;
let drill = -1;
let pendingInput: PitchInput | undefined;
const followThrough = 0.25;
let phase: 'field' | 'settled' | 'ready' | 'gauge' | 'live' | 'replay' = 'ready';
let elapsed = 0,
  travel = 0,
  speed = 0,
  swingAt = Infinity,
  precision = 0;
let kind: PitchKind = pitches[0];
let replay: Season | undefined;

let feedbackDuration = 0;
const windup = 850;
function stopIntro() {
  clearPresentation();
  field?.endWalkUp();
}
function walkUp(headline = entryHeadline(s)) {
  if (s.game.over) return;
  introduce(s, headline);
  field.walkUp(current(s).batting);
}
function label() {
  const batting = current(s).batting;
  const act = select<HTMLButtonElement>('#act');
  act.disabled = phase === 'replay' || (phase === 'live' && (!batting || swingAt !== Infinity));
  if (phase === 'gauge') select('.helpHint').textContent = '黄色の帯でリリース';
  if (phase === 'live' && batting) select('.helpHint').textContent = '白い輪が縮んだらスイング';
  if (s.game.over) return actionLabel('試合結果', 'ChevronRight');
  if (phase === 'ready')
    actionLabel(!started(s) ? '試合開始' : batting ? '次の一球' : '投球開始', 'Play');
  else if (phase === 'gauge') actionLabel('リリース', 'Crosshair');
  else if (phase === 'live' && batting) actionLabel('スイング', 'Zap');
  else actionLabel(phase === 'live' ? '投球中' : '判定中', 'CircleDot');
}
function applyCamera() {
  field.moving = !save.fixedCamera;
  field.fromMound = !(save.platePitch ?? save.fixedCamera) && !current(replay ?? s).batting;
}
function refresh() {
  persist();
  document.body.classList.toggle('in-office', screen !== 'play');
  header(save.audio, screen);
  if (screen !== 'play') {
    desk.draw(activeSave(), screen);
    return;
  }
  field ??= new View(canvas);
  applyCamera();
  overlay(s);
  deck(s, f.power, kind);
  label();
}
function clearFrame() {
  play = undefined;
  clip = undefined;
  lastBounce = 0;
  sliding = homerCall = false;
  f.ready = 0;
  f.reset = 0;
  document.body.classList.remove('closeup', 'longBall', 'delivering');
  pendingInput = undefined;
  drill = -1;
  f.departure = undefined;
  document.body.classList.remove('inplay');
  phase = 'ready';
  elapsed = 0;
  f.hit = -1;
  f.homer = false;
  f.flight = -1;
  f.wind = 0;
  f.swing = 0;
  f.aim = center();
  f.target = center();
  gauge.hidden = true;
  swingAt = Infinity;
  replay = undefined;
  turnEnded = false;
}
function report(title: string, sub: string, duration = 1150) {
  feedback.innerHTML = '<b>' + title + '</b><span>' + sub + '</span>';
  feedback.className = 'appear';
  feedbackDuration = duration;
}
function randomTarget(): Point {
  const rad = Math.random() * Math.PI * 2;
  const r = Math.random() < 0.71 ? Math.sqrt(Math.random()) * 0.94 : 1.07 + Math.random() * 0.3;
  const factor = r / Math.max(Math.abs(Math.cos(rad)), Math.abs(Math.sin(rad)));
  return { x: Math.cos(rad) * factor, y: Math.sin(rad) * factor };
}
function launch() {
  phase = 'live';
  elapsed = 0;
  const { batting, pitcher } = current(s);
  if (batting) {
    f.kind = Math.random() < 0.53 ? pitches[0] : pitches[1 + Math.floor(Math.random() * 4)];
    f.target = randomTarget();
  } else {
    f.kind = kind;
    const error =
      (1 - precision) * 1.15 + (100 - Math.min(99, pitcher.control + s.buffs.control)) * 0.004;
    f.target = {
      x: limit(f.aim.x + (Math.random() * 2 - 1) * error, -1.5, 1.5),
      y: limit(f.aim.y + (Math.random() * 2 - 1) * error, -1.5, 1.5),
    };
  }
  speed =
    pitcher.velocity - [0, 14, 12, 27, 24][pitches.indexOf(f.kind)] - Math.floor(Math.random() * 6);
  travel = ((save.slow ? 1180 : 800) * 150) / speed;
  f.showTarget = save.assist;
  f.speed = speed;
  document.body.classList.add('delivering');
  if (!batting) {
    // Preview the CPU decision without advancing the count or the RNG.
    const edge = Math.max(Math.abs(f.target.x), Math.abs(f.target.y));
    const next = previewPitch(s, {
      strike: edge <= 1,
      aim: limit(Math.max(Math.abs(f.aim.x), Math.abs(f.aim.y))),
      timing: precision,
      kind: f.kind,
      speed,
    });
    if (fair(next) || ['miss', 'HR', 'foul'].includes(next) || (next === 'K' && edge <= 1))
      swingAt = windup + travel - 86;
  }
  label();
}
function action() {
  if (play || phase === 'replay') return;
  if (s.game.over) {
    panel('result', activeSave(), kind);
    return;
  }
  if (phase === 'ready') {
    stopIntro();
    fx('click');
    feedback.className = '';
    elapsed = 0;
    if (current(s).batting) launch();
    else {
      phase = 'gauge';
      gauge.hidden = false;
      label();
    }
  } else if (phase === 'gauge') {
    precision = 1 - Math.abs(meter() - 0.5) * 2;
    gauge.hidden = true;
    launch();
  } else if (current(s).batting && swingAt === Infinity) {
    swingAt = elapsed;
    fx('swing');
    label();
  }
}
function meter() {
  return 0.5 - 0.5 * Math.cos((elapsed * Math.PI) / (save.slow ? 1450 : 970));
}
function homerOverlay(state: Season, clip: Clip) {
  overlay(state);
  select('#overlay').insertAdjacentHTML(
    'beforeend',
    '<div class="batData"><strong>' +
      current(clip.season).batter.name +
      '</strong>' +
      hitStats(clip) +
      '</div>',
  );
}
function contact() {
  const { batting } = current(s);
  const strike = Math.max(Math.abs(f.target.x), Math.abs(f.target.y)) <= 1;
  const swing = swingAt !== Infinity;
  const delta = swingAt - (windup + travel - 60);
  const aimError = Math.hypot(f.target.x - f.aim.x, f.target.y - f.aim.y);
  const timing = batting
    ? limit(1 - Math.max(0, Math.abs(delta) - 34) / (f.power ? 195 : 267))
    : precision;
  const aim = batting
    ? limit(1 - Math.max(0, aimError - 0.16) / (f.power ? 0.62 : 1.04))
    : limit(Math.max(Math.abs(f.aim.x), Math.abs(f.aim.y)));
  replay = structuredClone(s);
  document.body.classList.remove('delivering');
  const input = { strike, swing, aim, timing, kind: f.kind, speed, powerSwing: f.power };
  const code = previewPitch(s, input);
  if (fair(code)) {
    const pull = batting ? limit(delta / 160, -1, 1) : Math.random() * 2 - 1;
    f.hit = 0;
    f.grounder = code === 'GO' || code === 'DP';
    f.direction = limit(0.82 * pull + 0.56 * (Math.random() - 0.5), -0.98, 0.98);
    swingAt = elapsed - 142;
    pendingInput = input;
    play = new LivePlay(s, code, f.direction, contactPoint(f.target), !save.manualDefense);
    clip = new Clip(replay, play.trajectory, f.kind, speed, { ...f.target });
    clip.record(play);
    fx(play.ground ? 'tap' : 'bat');
    phase = 'field';
    f.departure = play.ball;
    return;
  }
  const r = pitch(s, input);
  commitTurn(r.atBatOver);
  const hit = r.code === 'HR' || r.code === 'foul';
  const bad = !batting
    ? precision > 0.86
      ? 'ナイスピッチ！'
      : precision < 0.42
        ? 'リリース失敗'
        : ''
    : swing
      ? aim < 0.15
        ? 'コース外れ'
        : timing < 0.67
          ? delta < 0
            ? '早い'
            : '遅い'
          : timing > 0.87 && aim > 0.75
            ? 'ジャスト！'
            : ''
      : '';

  if (hit) {
    f.hit = 0;
    f.homer = r.code === 'HR';
    f.grounder = false;
    const pull = batting ? limit(delta / 160, -1, 1) : Math.random() * 2 - 1;
    f.direction =
      r.code === 'foul'
        ? pull > 0
          ? 1.8
          : -1.8
        : limit(0.82 * pull + 0.56 * (Math.random() - 0.5), -0.98, 0.98);
    swingAt = elapsed - 142;
    const flight = longBall(
      f.homer ? 'HR' : 'foul',
      f.direction,
      batting ? (timing + aim) / 2 : 0.67,
      contactPoint(f.target),
    );
    clip = new Clip(replay, flight, f.kind, speed, { ...f.target }, f.homer);
    clip.label = r.label;
    lastClip = clip;
    fx(f.homer ? 'bat' : 'tap');
  } else fx('catch');
  if (r.runs && !f.homer) fx('crowd');
  const info = [
    f.kind + '　' + speed + ' km/h',
    bad,
    r.halfOver && !r.over ? 'チェンジ' : '',
  ].filter(Boolean);
  if (!f.homer)
    report(
      r.label + (r.runs ? '　+' + r.runs + '点' : ''),
      info.join('　'),
      r.halfOver ? 2050 : 1450,
    );
  phase = 'replay';
  if (swingAt !== Infinity) swingAt -= elapsed;
  elapsed = 0;
  if (f.homer && clip) {
    document.body.classList.add('longBall');
    homerOverlay(replay, clip);
  } else {
    overlay(s);
    if (r.runs || r.halfOver) announce(s, replay, r.label, r.runs, r.halfOver);
  }
  label();
  persist();
}
function enterDrill(id: number) {
  stopIntro();
  clearFrame();
  modal.close();
  const d = drills[id];
  drill = id;
  const practice = createSeason(9331);
  practice.game.top = d.batting;
  practice.game.bases = d.base
    ? [null, null, null].map((_, i) => (i === d.base - 1 ? 6 : null))
    : [null, null, null];
  replay = practice;
  play = new LivePlay(practice, d.code, d.direction);
  clip = new Clip(practice, play.trajectory, 'ストレート', 145, center(), false, true);
  clip.record(play);
  phase = 'field';
  feedback.className = '';
  startHud(play, id, practice);
}
function endDrill() {
  modal.close();
  clearFrame();
  refresh();
  feedback.className = '';
}
function settlePlay(p: LivePlay) {
  const outcome = p.result();
  if (clip) {
    clip.label = outcome.label;
    lastClip = clip;
  }
  if (drill >= 0) {
    const ok =
      drill === 0
        ? outcome.outs === 1
        : drill === 1
          ? outcome.caught
          : drill === 2
            ? outcome.outs === 2
            : drill === 3
              ? outcome.hitBases >= 2
              : outcome.runs > 0;
    const advice = [
      '黄色の円をタップすると野手がそこまで走ります。捕球前に一塁を押して送球を予約できます。',
      '落下点に入ると自動捕球。三塁の走者を刺すには、本塁への送球を予約します。',
      '最初に二塁、その送球が始まったら一塁を押して連続送球。',
      '進塁を一度押し、一塁を回って二塁を狙います。返球が速ければ帰塁を選べます。',
      '三塁走者を選び、進塁を押します。捕球前でもタッチアップを予約できます。',
    ];
    page(
      drills[drill].title,
      '<div class="final"><h3>' +
        (ok ? '練習成功！' : '練習結果') +
        '</h3>' +
        outcome.label +
        '　' +
        outcome.runs +
        '得点</div><p>' +
        advice[drill] +
        '</p><button class="row" data-action="drill-' +
        drill +
        '">もう一度</button><button class="row" data-action="practice">練習を選び直す</button><button class="primary full" data-action="endDrill">試合に戻る</button>',
    );
    phase = 'settled';
    return;
  }
  const r = finishPlay(s, pendingInput!, outcome);
  commitTurn(r.atBatOver);
  if (replay && (r.runs || r.halfOver)) announce(s, replay, r.label, r.runs, r.halfOver);
  if (r.runs || outcome.outs > 1) fx('cheer');
  else if (outcome.hitBases) fx('crowd');
  if (field.moving && field.threeD && clip) {
    document.body.classList.add('closeup');
    select('#overlay').innerHTML =
      '<div class="batData"><strong><em>REPLAY</em>' +
      current(clip.season).batter.name +
      '</strong>' +
      hitStats(clip) +
      '</div>';
  }
  const sub = [f.kind + '　' + speed + ' km/h', r.halfOver && !r.over ? 'チェンジ' : '']
    .filter(Boolean)
    .join('　');
  report(r.label + (r.runs ? '　+' + r.runs + '点' : ''), sub, 1800);
  phase = 'settled';
  elapsed = 0;
  persist();
}
function stepPlay(p: LivePlay, dt: number) {
  // Keep the ball in flight through the cut to the field camera.
  const atPlate = drill < 0 && p.elapsed < followThrough;
  const dir = (arrow: string, key: string) =>
    Number(keys.has('Arrow' + arrow) || keys.has('Key' + key));
  const prev = p.stage;
  p.update(
    dt * (save.slow ? 0.68 : 1),
    dir('Right', 'D') - dir('Left', 'A'),
    dir('Down', 'S') - dir('Up', 'W'),
  );
  clip!.record(p);
  if (p.stage === 'chase' && p.ball.y < 0.12 && p.elapsed - lastBounce > 0.26) {
    const rebound = p.trajectory.at(p.elapsed + 0.09);
    if (rebound.y > p.ball.y + 0.025) {
      lastBounce = p.elapsed;
      fx('bounce');
    }
  }
  const skidding = p.runners.some((r) => slideProgress(r) > 0.16);
  if (skidding && !sliding) fx('slide');
  sliding = skidding;
  if (atPlate) {
    f.hit = p.elapsed;
    f.departure = p.ball;
    if (p.elapsed < followThrough) return;
    startHud(p, -1, s);
  }
  if (prev !== p.stage) {
    if (p.stage === 'throw') fx('throw');
    else if (prev === 'throw' || prev === 'chase') fx('catch');
  }
  updateHud(p);
  if (p.done) settlePlay(p);
}
const keys = new Set<string>();
let now = performance.now(),
  clock = 0;
let animating = false;
// Save a completed single appearance before its replay starts. A reload
// during the animation must not put the next hitter in the previous role.
let turnEnded = false;
function commitTurn(complete: boolean) {
  turnEnded = complete;
  const mode = s.game.entry?.mode;
  if (complete && mode !== 'offense' && mode !== 'defense') delete s.game.entry;
}
// The live pitch has already been scored. Decide who controls the next
// batter only after the ball and replay have finished.
function finishDelivery() {
  const entry = replay?.game.entry;
  const completed = turnEnded;
  const firstLog = replay?.game.log.length;
  clearFrame();
  if (completed && !s.game.over && entry) {
    if (entry.mode === 'offense' || entry.mode === 'defense') {
      const side = s.game.top ? 0 : 1;
      const before = s.game.runs[side];
      if (skipOtherSide(s)) {
        stopIntro();
        feedback.className = '';
        refresh();
        if (s.game.over) result(activeSave());
        else {
          const runs = s.game.runs[side] - before;
          const headline =
            entry.mode === 'offense'
              ? `自動守備　${runs ? runs + '失点' : '無失点'}`
              : `自動攻撃　${runs}得点`;
          walkUp(headline);
        }
        return;
      }
    } else {
      stopIntro();
      feedback.className = '';
      refresh();
      afterTurn(s, entry, firstLog);
      return;
    }
  }
  refresh();
  if (s.game.over) result(activeSave());
}
function tick(time: number) {
  if (screen !== 'play') {
    animating = false;
    return;
  }
  // A slow device must not skip an input window. Replays are read-only
  // and can use the full elapsed time even when a tracking shot is expensive.
  const dt = Math.max(0, Math.min(reel ? 180 : 65, time - now));
  now = time;
  requestAnimationFrame(tick);
  if (modal.open || document.hidden) return;
  if (reel) {
    reel.tick(dt / 1000);
    return;
  }
  elapsed += dt;
  clock += dt;
  if (feedbackDuration > 0 && (feedbackDuration -= dt) <= 0) feedback.className = '';
  const batting = current(replay ?? s).batting;
  if (!field.tour && (phase === 'ready' || (phase === 'live' && batting && swingAt === Infinity))) {
    const dir = (key: string) => Number(keys.has('Arrow' + key));
    f.aim.x = limit(
      f.aim.x + field.aimDirection * (dir('Right') - dir('Left')) * dt * 0.0035,
      -1.43,
      1.43,
    );
    f.aim.y = limit(f.aim.y + (dir('Down') - dir('Up')) * dt * 0.0035, -1.43, 1.43);
  }
  if (phase === 'gauge') needle.style.left = meter() * 100 + '%';
  if (phase === 'live') {
    const release = elapsed - windup;
    f.wind =
      release < 0
        ? (releaseTime * elapsed) / windup
        : releaseTime + (1 - releaseTime) * limit(release / 490);
    f.ready = battingLoad(release / 1000, (travel + 65) / 1000);
    if (!batting && elapsed >= swingAt && elapsed - dt < swingAt) fx('swing');
    if (elapsed >= windup) {
      if (f.flight < 0) fx('throw');
      f.flight = limit(release / (travel + 65));
    }
    if (elapsed >= windup + travel + 65) contact();
  } else if (phase === 'field' && play) stepPlay(play, dt / 1000);
  if (phase === 'settled' && elapsed > 1050) {
    if (drill >= 0) endDrill();
    else finishDelivery();
  }
  if (phase === 'replay') {
    if (!f.homer) f.reset = limit(elapsed / (clip ? 820 : 690));
    if (clip) {
      const duration = f.homer ? 2380 : 780;
      f.hit = limit(elapsed / duration);
      f.departure = clip.flight.at(f.hit * clip.end);
      if (f.homer && !homerCall && elapsed > duration * 0.76) {
        homerCall = true;
        homerOverlay(s, clip);
        const runs = 1 + clip.season.game.bases.filter(Boolean).length;
        fx('cheer');
        announce(s, clip.season, 'ホームラン', runs, false);
        report('HOME RUN', current(clip.season).batter.name + '　+' + runs + '点', 1680);
        feedback.classList.add('homer');
      }
    } else {
      f.ready = 1 - smooth(elapsed / 530);
      if (elapsed > 115) f.flight = -1;
    }
    if (elapsed > (f.homer ? 3270 : clip ? 840 : 710)) {
      finishDelivery();
    }
  }
  const swingTime = elapsed - swingAt;
  // A miss keeps the swing already in progress. Contact and replays
  // are anchored halfway through the bat arc.
  const anticipation =
    phase === 'live'
      ? limit(windup + travel + 65 - swingAt, 46, 246)
      : phase === 'replay' && !clip
        ? limit(-swingAt, 46, 246)
        : 142;
  f.swing =
    swingTime < anticipation
      ? 0.5 * limit(swingTime / anticipation)
      : 0.5 + 0.5 * limit((swingTime - anticipation) / 315);
  if (clip && field.moving && field.threeD) {
    if (phase === 'settled' && drill < 0 && clip.frames.length) {
      const cut = Math.max(clip.catchAt, clip.lastAction);
      field.film(clip.shot(Math.min(clip.end, cut - 0.54 + 0.00065 * elapsed), '放送席', true));
      return;
    }
    if (phase === 'replay' && f.homer && elapsed > 145) {
      field.film(clip.shot(f.hit * clip.end));
      return;
    }
  }
  field.draw(
    replay ?? s,
    f,
    clock / 1000,
    drill >= 0 || (play && play.elapsed >= followThrough) ? play : undefined,
    clip,
  );
}
function inspect(subject: Tour['subject']) {
  field.tour = {
    subject,
    angle: subject === 'stadium' ? 0.48 : subject === 'pitcher' ? -0.53 : 1.02,
    zoom: 1,
  };
  document.body.classList.add('touring');
  feedback.className = '';
  select('#overlay').innerHTML =
    '<div class="playLabel">球場カメラ</div><button class="playHelp" data-action="resume">試合に戻る ' +
    icon('X', 16) +
    '</button><div class="liveNote">左右にドラッグで回転</div>';
  select('#console').innerHTML =
    '<div class="liveButtons tourControls">' +
    (['stadium', 'batter', 'pitcher'] as const)
      .map(
        (k, i) =>
          '<button data-action="look-' +
          k +
          '" class="' +
          (subject === k ? 'chosen' : '') +
          '">' +
          ['球場', '打者', '投手'][i] +
          '</button>',
      )
      .join('') +
    '<button data-action="zoomOut" aria-label="縮小">−</button><button data-action="zoomIn" aria-label="拡大">＋</button></div>';
}
function exitCamera() {
  field.tour = undefined;
  document.body.classList.remove('touring');
  refresh();
}
function goTo(id: Screen, entry?: Entry | 'free') {
  stopIntro();
  if (screen === 'play' && id !== 'play') delete s.game.entry;
  modal.close();
  keys.clear();
  feedback.className = '';
  clearFrame();
  desk.reset();
  if (save.picking) id = 'choose';
  if (id === 'choose') desk.choice = save.season.teams[0].clubId ?? 0;
  const gameView = id === 'bench' || id === 'play';
  const post = save.office.post;
  if (s.postseason) {
    if (s.game.over) finishPostGame(post!);
    if (id === 'home' || (s.game.over && gameView)) id = 'playoffs';
  }
  s = save.season;
  if (s.game.over) {
    completeGame(save.office, s);
    if (!finished(s)) nextGame(s);
    else if (id === 'bench' || id === 'play') {
      const live = post?.live;
      const match = live?.schedule[0][0];
      if (live && match && (!match.home || !match.away)) s = live;
      else id = post ? 'playoffs' : 'home';
    }
  }
  if (id === 'playoffs' && !save.office.post) id = 'home';
  if (id === 'market') {
    if (!readyForMarket(save.office, s)) id = save.office.post ? 'playoffs' : 'home';
    else save.office.plan ??= openMarket(s, save.office.year, save.office.funds);
  }
  if (id === 'play') {
    if (entry === 'free') delete s.game.entry;
    else if (entry && validEntry(s, entry)) {
      if (!enterGame(s, entry)) {
        // The selected situation never came up. Let the ordinary result
        // path handle this game, with no extra pitches or days.
        screen = 'bench';
        refresh();
        result(activeSave(), exhausted(entry));
        return;
      }
    } else if (s.game.entry && !validEntry(s, s.game.entry)) delete s.game.entry;
    if (!entry && skipOtherSide(s) && s.game.over) {
      screen = 'bench';
      refresh();
      result(activeSave());
      return;
    }
  } else if (id === 'bench') delete s.game.entry;
  screen = id;
  if (id === 'play') {
    select('#office').replaceChildren();
    if (!animating) {
      animating = true;
      now = performance.now();
      requestAnimationFrame(tick);
    }
  }
  refresh();
  if (id === 'play') walkUp();
  select('#office').scrollTop = 0;
}
function show(name: string) {
  if (reel && name !== 'sound') {
    if (reel.control(name)) return;
    leaveReel();
    if (name === 'leaveReel' || name === 'play') return;
  }
  if (phase === 'ready' && name === 'reel' && screen === 'play' && field.threeD) {
    feedback.className = '';
    keys.clear();
    stopIntro();
    reel = new Replay(field, lastClip, fx);
    return;
  }
  if (phase === 'ready' && name === 'tour') {
    stopIntro();
    inspect('stadium');
    return;
  }
  if (field?.tour) {
    if (name.startsWith('look-')) {
      inspect(name.slice(5) as Tour['subject']);
      return;
    }
    if (name === 'zoomIn' || name === 'zoomOut') {
      field.tour.zoom = limit(
        field.tour.zoom * (name === 'zoomIn' ? 0.83 : 1.2),
        0.62,
        field.tour.subject === 'stadium' ? 1.3 : 2.2,
      );
      return;
    }
    exitCamera();
    if (name === 'resume' || name === 'play') return;
  }
  if (name === 'sound' || name === 'audio') {
    save.audio = !save.audio;
    if (!save.audio) muteSound();
    fx('click');
    header(save.audio, screen);
    persist();
    if (name === 'audio') panel('settings', activeSave(), kind);
    return;
  }
  if (name === 'act') {
    action();
    return;
  }
  fx('click');
  if (name === 'endDrill') {
    endDrill();
    return;
  }
  if (name === 'practice' && (phase === 'ready' || drill >= 0)) {
    if (drill >= 0) endDrill();
    practiceList();
    return;
  }
  if (name.startsWith('drill-')) {
    enterDrill(Number(name.split('-')[1]));
    return;
  }
  if (phase === 'field' && play) {
    if (name.startsWith('throw-')) {
      play.queue(+name.split('-')[1]);
      return;
    }
    if (name.startsWith('runner-')) {
      play.selected = name === 'runner-all' ? -1 : +name.split('-')[1];
      return;
    }
    if (['go', 'back', 'hold'].includes(name)) {
      play.command(name as RunCommand);
      return;
    }
  }
  if (name === 'close') {
    if ((screen === 'play' || screen === 'bench') && s.game.over && phase === 'ready')
      return goTo('home');
    if (phase === 'settled' && drill >= 0) {
      endDrill();
      return;
    }
    modal.close();
    return;
  }
  if (name === 'fixedCamera' || name === 'platePitch') {
    if (name === 'platePitch') save.platePitch = !(save.platePitch ?? save.fixedCamera);
    else save.fixedCamera = !save.fixedCamera;
    if (field) applyCamera();
    persist();
    panel('settings', activeSave(), kind);
    return;
  }
  if (name === 'slow' || name === 'assist' || name === 'manualDefense') {
    save[name] = !save[name];
    persist();
    panel('settings', activeSave(), kind);
    return;
  }
  if (name === 'help' || name === 'settings' || name === 'log') {
    panel(name, activeSave(), kind);
    return;
  }
  if (phase !== 'ready') {
    toast('一球の判定後に操作できます');
    return;
  }
  if (name === 'appear' || name === 'pickBatter' || name.startsWith('take-')) {
    const game = s.postseason || !finished(s) ? s : save.office.post?.live;
    if (!game || !playable(game)) return;
    stopIntro();
    if (name === 'appear') return entryMenu(game);
    if (name === 'pickBatter') return batterMenu(game);
    const [, mode, number] = name.split('-');
    if (mode === 'free') return goTo('play', 'free');
    const entry: Entry = {
      mode: mode as Entry['mode'],
      jersey: number === undefined ? undefined : +number,
    };
    if (validEntry(game, entry)) goTo('play', entry);
    return;
  }
  if (name.startsWith('datePlay-')) {
    const day = Number(name.split('-')[1]);
    if (!s.postseason && Number.isInteger(day) && s.day < day && day < s.schedule.length) {
      skip(save.office, s, day - s.day);
      goTo('play', 'free');
    }
    return;
  }
  if (
    [
      'home',
      'front',
      'roster',
      'calendar',
      'records',
      'bench',
      'play',
      'market',
      'choose',
      'playoffs',
    ].includes(name)
  ) {
    const finalReview =
      !s.postseason && finished(s) && name === 'home' && (screen === 'play' || screen === 'bench');
    goTo(name as Screen);
    if (finalReview) desk.handle('year-review', save);
    return;
  }
  if (name === 'exchange') {
    goTo('records');
    desk.league = 2;
    refresh();
    return;
  }
  if (screen !== 'play' && desk.handle(name, activeSave())) {
    if (!modal.open || name.startsWith('skip-')) refresh();
    else persist();
    return;
  }
  const [cmd, a, b] = name.split('-');
  switch (cmd) {
    case 'meet':
    case 'power':
      f.power = cmd === 'power';
      refresh();
      return;
    case 'select':
      kind = pitches[+a];
      modal.close();
      refresh();
      return;
    case 'swap':
      if (desk.selected < 0) desk.selected = +a;
      else {
        if (+a >= 9 || desk.selected >= 9) changeLineup(s, desk.selected, +a);
        else swap(s, desk.selected, +a);
        desk.selected = -1;
      }
      refresh();
      return;
    case 'arm':
      setStarter(s, +a);
      desk.personnel.arm = -1;
      desk.selected = -1;
      refresh();
      return;
    case 'tactic':
      if (screen !== 'bench') return;
      if (a === 'relief' && b === undefined && s.teams[0].reserves) {
        const team = s.teams[0];
        page(
          '救援投手を選択',
          availableRelievers(s)
            .map((i) => {
              const p = team.pitchers[i];
              return (
                '<button class="row" data-action="tactic-relief-' +
                i +
                '"><span>' +
                p.name +
                '</span><small>' +
                pitchingRole(team, i) +
                '　' +
                p.velocity +
                ' km/h　疲労 ' +
                (p.fatigue ?? 0) +
                '</small></button>'
              );
            })
            .join(''),
        );
        return;
      }
      if (!manage(s, a as Tactic, b === undefined ? undefined : +b)) return;
      modal.close();
      refresh();
      if (s.game.over) panel('result', activeSave(), kind);
      return;
    case 'read':
      story(save, +a);
      return;
    case 'pick': {
      if (save.history.length !== +a) return;
      const episode = episodes(s, save.history, save.office.year)[+a];
      if (s.day < episode.day) return;

      save.history.push(+b);
      refresh();
      story(save, +a);
      return;
    }
    case 'post': {
      if (
        !save.office.post ||
        screen !== 'playoffs' ||
        !['game', 'stage', 'owner', 'all'].includes(a)
      )
        return;
      simulatePost(save.office.post, a as 'game' | 'stage' | 'owner' | 'all');
      goTo('playoffs');
      return;
    }
    case 'startClub':
      if (screen !== 'choose') return;
      if (!save.picking) {
        const club = makeLeagueTeams()[desk.choice];
        page(
          '新しいペナントを始める',
          `<p>${club.name}のオーナーとして2026年から始めます。現在の${s.teams[0].name}のセーブと歴代記録は消えます。</p>${button('close', '球団選択に戻る', 'row')}${button('join', '記録を消して始める', 'primary full')}`,
        );
        return;
      }
    // Fresh saves need no overwrite confirmation.
    case 'join':
    case 'continue':
      if (cmd === 'continue') {
        if (!readyForMarket(save.office, s)) return;
        const next = offseason(save.office, s);
        save.season = s = expandLeague(next, save.office.year);
      } else {
        if (screen !== 'choose') return;
        save.season = s = newLeague(desk.choice);
        save.picking = false;
        save.office = openOffice();
      }
      save.history = [];
      lastClip = undefined;
      f.power = false;
      kind = pitches[0];
      goTo('home');
      return;
    case 'sim': {
      stopIntro();
      delete s.game.entry;
      modal.close();
      const r = auto(s, a as AutoMode);
      clearFrame();
      refresh();
      if (r.over) {
        feedback.className = '';
        panel('result', activeSave(), kind);
      } else if (screen === 'play')
        report(a === 'half' ? 'チェンジ' : r.label, s.game.log.at(-1) ?? '', 1900);
      return;
    }
    default:
      panel(name, activeSave(), kind);
  }
}
document.addEventListener('click', (event) => {
  const el = (event.target as Element).closest<HTMLButtonElement>('button[data-action]');
  if (el && !el.disabled) {
    el.blur();
    show(el.dataset.action!);
  }
});
document.addEventListener('keydown', (e) => {
  if (modal.open || e.altKey || e.metaKey || e.ctrlKey) return;
  if (screen !== 'play') {
    if (screen === 'bench' && e.key === 'Escape') goTo('home');
    return;
  }
  if (reel) {
    if (e.code === 'Escape') leaveReel();
    else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      reel.control('toggleReel');
    }
    return;
  }
  if (field?.tour) {
    if (e.code === 'Escape') exitCamera();
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
      field.tour.angle += e.code === 'ArrowLeft' ? -0.15 : 0.15;
    return;
  }
  if (phase === 'field' && play) {
    const k = e.code;
    if (k === 'Escape') {
      show(drill >= 0 ? 'endDrill' : 'help');
      return;
    }
    if (k.startsWith('Arrow') || ['KeyA', 'KeyD', 'KeyS', 'KeyW'].includes(k)) {
      e.preventDefault();
      keys.add(k);
    }
    if (e.repeat) return;
    if (!play.batting && /^(Digit|Numpad)[1-4]$/.test(k)) play.queue(Number(k.at(-1)));
    if (play.batting) {
      if (k === 'Tab') {
        e.preventDefault();
        const ids = [-1, ...play.runners.filter((r) => r.active).map((r) => r.start)];
        play.selected = ids[(ids.indexOf(play.selected) + 1) % ids.length];
      }
      if (k === 'KeyA' || k === 'ArrowLeft') play.command('back');
      if (k === 'KeyS' || k === 'ArrowDown') play.command('hold');
      if (k === 'KeyD' || k === 'ArrowRight') play.command('go');
    }
    return;
  }
  if (e.code.startsWith('Arrow')) {
    field.endWalkUp();
    e.preventDefault();
    keys.add(e.code);
  }
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    if (!e.repeat) action();
  }
  if (e.key === 'Shift' && !e.repeat && current(s).batting && phase === 'ready')
    show(f.power ? 'meet' : 'power');
  if (e.key === 'Escape') show('settings');
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
const canvas = select<HTMLCanvasElement>('canvas');
let lastX = 0;
function move(e: PointerEvent) {
  if (reel) return;
  if (field?.tour) {
    if (e.buttons) field.tour.angle -= (e.clientX - lastX) * 0.009;
    lastX = e.clientX;
    return;
  }
  if (play && !play.batting && e.buttons) {
    play.moveTo(field.ground(e.clientX, e.clientY));
    return;
  }
  if (phase !== 'ready' && !(phase === 'live' && current(s).batting && swingAt === Infinity))
    return;
  if (e.buttons) field.endWalkUp();
  const point = field.locate(e.clientX, e.clientY);
  if (Math.abs(point.x) > 2 || Math.abs(point.y) > 2) return;
  f.aim = { x: limit(point.x, -1.43, 1.43), y: limit(point.y, -1.43, 1.43) };
}
canvas.onpointermove = move;
canvas.onpointerdown = (e) => {
  lastX = e.clientX;
  if (play && !play.batting) play.moveTo(field.ground(e.clientX, e.clientY));
  else move(e);
  canvas.setPointerCapture(e.pointerId);
  if ((phase === 'live' && current(s).batting) || phase === 'gauge') action();
};
modal.addEventListener('cancel', () => {
  if ((screen === 'bench' || screen === 'play') && s.game.over && phase === 'ready') goTo('home');
  if (phase === 'settled' && drill >= 0) endDrill();
});
modal.addEventListener('click', (e) => {
  if (e.target !== modal) return;
  const rect = modal.getBoundingClientRect();
  if (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  )
    show('close');
});
if (save.office.post?.live?.game.over) finishPostGame(save.office.post);
goTo(
  save.picking
    ? 'choose'
    : save.office.post && save.office.post.champion === undefined
      ? 'playoffs'
      : 'home',
);
