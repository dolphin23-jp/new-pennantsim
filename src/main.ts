import '@fontsource/barlow-condensed/latin-900-italic.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './style.css';
import {
  auto,
  createSeason,
  current,
  nextGame,
  pitch,
  setStarter,
  swap,
  type PitchKind,
  type AutoMode,
  type Season,
} from './engine';
import { Field, type Frame, type Point } from './field';
import { header, deck, select, actionLabel, overlay, pitches } from './hud';
import { panel, modal, story, team, type Save } from './panels';
import { episodes } from './story';
import { sound } from './audio';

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
      )
        return data;
    }
  } catch {
    toast('保存データを読み込めませんでした');
  }
  return { season: createSeason(), history: [], audio: true, slow: false, assist: true };
}
const save = load();
let s = save.season;
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    toast('ブラウザに保存できませんでした');
  }
}
const fx = (cue: Parameters<typeof sound>[0]) => {
  if (save.audio) sound(cue);
};
const field = new Field(select<HTMLCanvasElement>('canvas'));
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
let phase: 'ready' | 'gauge' | 'live' | 'replay' = 'ready';
let elapsed = 0,
  travel = 0,
  speed = 0,
  swingAt = Infinity,
  precision = 0;
let kind: PitchKind = pitches[0];
let replay: Season | undefined;
let selected = -1;
let feedbackDuration = 0;
const windup = 850;
function hasEpisode() {
  return !finished() && s.day >= episodes(s, save.history)[save.history.length]?.day;
}
const finished = () => s.day === s.schedule.length - 1 && s.game.over;

function label() {
  const batting = current(s).batting;
  const act = select<HTMLButtonElement>('#act');
  act.disabled = phase === 'replay' || (phase === 'live' && (!batting || swingAt !== Infinity));
  if (phase === 'gauge') select('.helpHint').textContent = '黄色の帯でリリース';
  if (phase === 'live' && batting) select('.helpHint').textContent = '白い輪が縮んだらスイング';
  if (s.game.over) return actionLabel('試合結果', 'ChevronRight');
  if (phase === 'ready')
    actionLabel(!s.game.pitches ? '試合開始' : batting ? '次の一球' : '投球開始', 'Play');
  else if (phase === 'gauge') actionLabel('リリース', 'Crosshair');
  else if (phase === 'live' && batting) actionLabel('スイング', 'Zap');
  else actionLabel(phase === 'live' ? '投球中' : '判定中', 'CircleDot');
}
function refresh() {
  header(save.audio, hasEpisode());
  overlay(s);
  deck(s, f.power, kind);
  label();
  persist();
}
function clearFrame() {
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
  label();
}
function action() {
  if (phase === 'replay') return;
  if (s.game.over) {
    panel('result', save, kind);
    return;
  }
  if (phase === 'ready') {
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
    label();
  }
}
function meter() {
  return 0.5 - 0.5 * Math.cos((elapsed * Math.PI) / (save.slow ? 1450 : 970));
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
  const r = pitch(s, { strike, swing, aim, timing, kind: f.kind, speed, powerSwing: f.power });
  const hit = ['HR', '1B', '2B', '3B', 'GO', 'FO', 'DP', 'SF', 'foul'].includes(r.code);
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
  if (!batting && (hit || r.code === 'miss' || (r.code === 'K' && strike))) swingAt = elapsed - 65;
  if (hit) {
    f.hit = 0;
    f.homer = r.code === 'HR';
    f.grounder = r.code === 'GO' || r.code === 'DP';
    const pull = batting ? limit(delta / 160, -1, 1) : Math.random() * 2 - 1;
    f.direction =
      r.code === 'foul'
        ? pull > 0
          ? 1.8
          : -1.8
        : limit(0.82 * pull + 0.56 * (Math.random() - 0.5), -0.98, 0.98);
    fx('bat');
  } else fx('catch');
  if (r.runs || (f.hit === 0 && ['1B', '2B', '3B'].includes(r.code))) fx('crowd');
  const info = [
    f.kind + '　' + speed + ' km/h',
    bad,
    r.halfOver && !r.over ? 'チェンジ' : '',
  ].filter(Boolean);
  report(
    r.label + (r.runs ? '　+' + r.runs + '点' : ''),
    info.join('　'),
    r.halfOver ? 2050 : 1450,
  );
  phase = 'replay';
  if (swingAt !== Infinity) swingAt -= elapsed;
  elapsed = 0;
  overlay(s);
  label();
  persist();
}
const keys = new Set<string>();
let now = performance.now(),
  clock = 0;
function tick(time: number) {
  const dt = Math.min(65, time - now);
  now = time;
  requestAnimationFrame(tick);
  if (modal.open || document.hidden) return;
  elapsed += dt;
  clock += dt;
  if (feedbackDuration > 0 && (feedbackDuration -= dt) <= 0) feedback.className = '';
  const batting = current(replay ?? s).batting;
  if (phase === 'ready' || (phase === 'live' && batting && swingAt === Infinity)) {
    const dir = (key: string) => Number(keys.has('Arrow' + key));
    f.aim.x = limit(f.aim.x + (dir('Right') - dir('Left')) * dt * 0.0035, -1.43, 1.43);
    f.aim.y = limit(f.aim.y + (dir('Down') - dir('Up')) * dt * 0.0035, -1.43, 1.43);
  }
  if (phase === 'gauge') needle.style.left = meter() * 100 + '%';
  if (phase === 'live') {
    f.wind = limit((elapsed / windup) * 0.7);
    if (elapsed >= windup) {
      if (f.flight < 0) fx('throw');
      f.flight = limit((elapsed - windup) / travel);
    }
    if (elapsed >= windup + travel + 65) contact();
  }
  if (phase === 'replay') {
    if (f.hit >= 0) f.hit = elapsed / (f.homer ? 1050 : 650);
    if (elapsed > (f.homer && f.hit >= 0 ? 1220 : 710)) {
      clearFrame();
      refresh();
      if (s.game.over) panel('result', save, kind);
    }
  }
  f.swing = limit((elapsed - swingAt) / 220);
  field.draw(replay ?? s, f, clock / 1000);
}
function show(name: string) {
  if (name === 'sound' || name === 'audio') {
    save.audio = !save.audio;
    fx('click');
    header(save.audio, hasEpisode());
    persist();
    if (name === 'audio') panel('settings', save, kind);
    return;
  }
  if (name === 'act') {
    action();
    return;
  }
  fx('click');
  if (name === 'close' || name === 'play') {
    modal.close();
    return;
  }
  if (name === 'slow' || name === 'assist') {
    save[name] = !save[name];
    persist();
    panel('settings', save, kind);
    return;
  }
  if (name === 'help' || name === 'settings' || name === 'log') {
    panel(name, save, kind);
    return;
  }
  if (phase !== 'ready' && name !== 'reset' && name !== 'restart') {
    toast('一球の判定後に操作できます');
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
    case 'order':
      if (selected < 0) selected = +a;
      else {
        swap(s, selected, +a);
        selected = -1;
        refresh();
      }
      team(s, selected);
      return;
    case 'starter':
      setStarter(s, +a);
      refresh();
      selected = -1;
      team(s);
      return;
    case 'read':
      story(save, +a);
      return;
    case 'pick': {
      if (save.history.length !== +a || finished()) return;
      const episode = episodes(s, save.history)[+a];
      if (s.day < episode.day) return;
      s.buffs[episode.choices[+b][1]] += 4;
      save.history.push(+b);
      refresh();
      story(save, +a);
      return;
    }
    case 'restart':
      save.season = s = createSeason();
      save.history = [];
      f.power = false;
      kind = pitches[0];
      clearFrame();
      modal.close();
      feedback.className = '';
      refresh();
      return;
    case 'next':
      nextGame(s);
      clearFrame();
      modal.close();
      refresh();
      if (hasEpisode()) story(save);
      return;
    case 'sim': {
      modal.close();
      const r = auto(s, a as AutoMode);
      clearFrame();
      refresh();
      if (r.over) {
        feedback.className = '';
        panel('result', save, kind);
      } else report(a === 'half' ? 'チェンジ' : r.label, s.game.log.at(-1) ?? '', 1900);
      return;
    }
    default:
      selected = -1;
      panel(name, save, kind);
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
  if (e.code.startsWith('Arrow')) {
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
function move(e: PointerEvent) {
  if (phase !== 'ready' && !(phase === 'live' && current(s).batting && swingAt === Infinity))
    return;
  const point = field.locate(e.clientX, e.clientY);
  if (Math.abs(point.x) > 2 || Math.abs(point.y) > 2) return;
  f.aim = { x: limit(point.x, -1.43, 1.43), y: limit(point.y, -1.43, 1.43) };
}
canvas.onpointermove = move;
canvas.onpointerdown = (e) => {
  move(e);
  canvas.setPointerCapture(e.pointerId);
  if ((phase === 'live' && current(s).batting) || phase === 'gauge') action();
};
modal.addEventListener('click', (e) => {
  if (e.target !== modal) return;
  const rect = modal.getBoundingClientRect();
  if (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  )
    modal.close();
});
refresh();
requestAnimationFrame(tick);
if (s.game.over) panel('result', save, kind);
