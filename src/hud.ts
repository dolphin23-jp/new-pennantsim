import { current, type Season, type Team } from './engine';
import { entryLabel } from './entry';
import { icon, portrait } from './art';
export const select = <T extends HTMLElement = HTMLElement>(q: string) =>
  document.querySelector<T>(q)!;
const btn = (name: string, label: string, classes = '') =>
  '<button data-action="' + name + '" class="' + classes + '">' + label + '</button>';
export const pitches = [
  'ストレート',
  'スライダー',
  'フォーク',
  'カーブ',
  'チェンジアップ',
] as const;

export type Screen =
  | 'choose'
  | 'playoffs'
  | 'home'
  | 'front'
  | 'roster'
  | 'calendar'
  | 'records'
  | 'bench'
  | 'play'
  | 'market';
export function header(music: boolean, screen: Screen) {
  const nav = (id: Screen, title: string, key: Parameters<typeof icon>[0]) =>
    btn(id, icon(key, 19) + title, screen === id ? 'active' : '');
  select('nav').innerHTML =
    screen === 'choose'
      ? '<strong class="chooseLabel">球団選択</strong>'
      : screen === 'play' || screen === 'bench'
        ? nav('home', 'ペナント', 'LayoutDashboard') +
          nav('bench', '監督采配', 'ClipboardList') +
          nav('play', '自操作', 'Gamepad2') +
          btn('log', icon('ListOrdered', 18) + '試合記録')
        : nav('home', 'ペナント', 'LayoutDashboard') +
          nav('front', '球団経営', 'Building2') +
          (screen === 'market'
            ? nav('market', 'オフシーズン', 'Handshake')
            : nav('roster', '選手・編成', 'Users')) +
          nav('calendar', '日程・結果', 'CalendarDays') +
          nav('records', '成績', 'Trophy');
  select('#tools').innerHTML = [
    ['sound', music ? '音を消す' : '音を出す', icon(music ? 'Volume2' : 'VolumeX', 22)],
    ['help', '遊び方', icon('CircleHelp', 22)],
    ['settings', '設定', icon('Settings', 22)],
  ]
    .map(
      ([name, label, svg]) =>
        '<button data-action="' +
        name +
        '" aria-label="' +
        label +
        '" title="' +
        label +
        '">' +
        svg +
        '</button>',
    )
    .join('');
}
function scoreRow(t: Team, n: number, atBat: boolean) {
  return (
    '<div class="club" style="--club:' +
    t.color +
    '"><b>' +
    t.logo +
    '</b><span>' +
    t.city +
    '</span><em>' +
    (atBat ? '◀' : '') +
    '</em><strong>' +
    n +
    '</strong></div>'
  );
}
function count(type: string, n: number) {
  return (
    '<div>' +
    type +
    Array.from(
      { length: type === 'B' ? 3 : 2 },
      (_, i) => '<i class="' + (i < n ? type : '') + '"></i>',
    ).join('') +
    '</div>'
  );
}
export const stadiums = [
  '横浜ベイパーク',
  '東京スタジアム',
  '大阪スタジアム',
  '札幌パーク',
  '名古屋球場',
  '福岡スタジアム',
  '神戸ハーバー球場',
  '広島リバーパーク',
  '京都みやこ球場',
  '仙台スタジアム',
  '千葉マリンパーク',
  '埼玉ドーム',
];
export function gameLabel(s: Season) {
  const f = s.schedule[s.day][0];
  return f.round ? f.round + '　' : f.interleague ? '交流戦　' : '';
}
export function overlay(s: Season) {
  const { away, home, batting } = current(s);
  const g = s.game;
  const stadium = stadiums[home.clubId ?? home.id];
  select('#overlay').innerHTML = `
 <button class="score" data-action="log" aria-label="スコアと試合記録">
 <div class="inning"><span>${g.over ? '終了' : g.inning + '回' + (g.top ? '表' : '裏')}</span>
 <div class="bases">${g.bases.map((n, i) => '<i title="' + (i + 1) + '塁" class="' + (n ? 'lit' : '') + '"></i>').join('')}</div>
 </div>
 <div class="clubs">${scoreRow(away, g.runs[0], g.top)}${scoreRow(home, g.runs[1], !g.top)}</div>
 <div class="counts">${count('B', g.balls)}${count('S', g.strikes)}${count('O', g.outs)}</div></button>
 <div class="location"><button class="orbit" data-action="tour" aria-label="球場カメラ" title="球場カメラ">${icon('Camera', 19)}</button>${icon('Sun', 18)}<span>${gameLabel(s) || s.schedule[s.day][0].date}</span><span>${stadium}</span></div>
 ${g.over ? '' : btn('appear', icon('Gamepad2', 18) + entryLabel(s) + icon('ChevronDown', 14), 'appearBtn')}
 <div class="simMenu"><button class="sim highlights" data-action="reel">${icon('Clapperboard', 18)}リプレイ</button><button class="sim training" data-action="practice">${icon('Crosshair', 18)}守備・走塁練習</button>
 <button class="sim" data-action="${g.over ? 'result' : 'auto'}">${icon(g.over ? 'Trophy' : 'FastForward', 19)}${g.over ? '試合結果' : 'オート進行'}${icon('ChevronDown', 16)}</button></div>
 <div class="helpHint">${icon(batting ? 'MousePointer2' : 'Crosshair', 16)}${batting ? 'カーソル移動' : 'コース指定'}<kbd>← ↑ ↓ →</kbd></div>`;
}
export function grade(value: number) {
  const rank =
    value >= 90
      ? 'S'
      : value >= 80
        ? 'A'
        : value >= 70
          ? 'B'
          : value >= 60
            ? 'C'
            : value >= 50
              ? 'D'
              : 'E';
  return '<b class="grade g' + rank + '">' + rank + '</b>';
}
export function deck(s: Season, power: boolean, kind: string) {
  const { batter, pitcher, batting, order, pitchCount, relieving } = current(s);
  const offense = s.game.top ? current(s).away : current(s).home;
  const defense = s.game.top ? current(s).home : current(s).away;
  const b = s.buffs;
  const batterStats =
    'ミート ' +
    grade(batter.contact + (batting ? b.contact : 0)) +
    '<i></i>パワー ' +
    grade(batter.power + (batting ? b.power : 0)) +
    '<i></i>走力 ' +
    grade(batter.speed);
  const pitcherStats =
    '最速 <strong>' +
    pitcher.velocity +
    '</strong> km/h<i></i>制球 ' +
    grade(pitcher.control + (batting ? 0 : b.control)) +
    '<i></i><strong>' +
    pitchCount +
    '</strong> 球';
  const player = (isBatter: boolean) => {
    const p = isBatter ? batter : pitcher;
    const team = isBatter ? offense : defense;
    return `<section class="player ${isBatter ? 'hitter' : 'thrower'}" style="--club:${team.color}">
   ${portrait(team.id === 0, !isBatter, p.number, team.clubId ?? team.id)}
   <div class="playerInfo"><div class="tag"><span>${isBatter ? '打者' : '投手'}</span>${isBatter ? order + '番　' + batter.position : relieving ? '救援' : '先発'}<em>#${p.number}</em></div>
   <div class="name">${p.name}</div>
   <div class="stats">${isBatter ? batterStats : pitcherStats}</div></div></section>`;
  };
  select('#console').innerHTML =
    player(true) +
    `<div class="commands">
 ${s.game.over ? '' : batting ? `<div class="modes">${btn('meet', icon('Crosshair', 17) + 'ミート', power ? '' : 'on')}${btn('power', icon('Zap', 17) + '強振', power ? 'on' : '')}</div>` : `<button data-action="kind" class="kind">${kind} ${icon('ChevronDown', 15)}</button>`}
 <button class="primary" data-action="act" id="act"></button>
 </div>` +
    player(false);
}
export function actionLabel(
  text: string,
  button: 'Play' | 'Zap' | 'CircleDot' | 'ChevronRight' | 'Crosshair',
) {
  select('#act').innerHTML = icon(button, 22) + '<span>' + text + '</span><kbd>SPACE</kbd>';
}
