import { portrait } from './art';
import { current, scoreCall, type Season, type Team } from './engine';
import { heroLogo } from './franchise';
import { batterAverage, pitcherEra } from './ledger';
import './presentation.css';

let ribbon: HTMLElement | undefined;
let removeAt = 0;

// Keep the broadcast layer independent of the HUD redraw after each live pitch.
export function clearPresentation() {
  window.clearTimeout(removeAt);
  ribbon?.remove();
  ribbon = undefined;
}

function show(team: Team, kind: string, html: string, duration: number) {
  clearPresentation();
  const main = document.querySelector('main');
  if (!main) return;
  ribbon = document.createElement('div');
  ribbon.className = 'broadcast ' + kind;
  ribbon.setAttribute('role', 'status');
  ribbon.style.setProperty('--tint', team.color);
  ribbon.style.setProperty('--duration', duration + 'ms');
  ribbon.innerHTML = html;
  main.append(ribbon);
  removeAt = window.setTimeout(clearPresentation, duration);
}

const inning = ({ game }: Season) => game.inning + '回' + (game.top ? '表' : '裏');

export function introduce(s: Season, headline?: string) {
  if (s.game.over) return clearPresentation();
  const { batter, pitcher, order, batting, relieving, pitchCount } = current(s);
  const team = s.teams[0];
  const player = batting ? batter : pitcher;
  const role = batting ? order + '番 ' + batter.position : (relieving ? '救援' : '先発') + '投手';
  const stats = batting
    ? [
        ['打率', batterAverage(batter)],
        ['本塁打', batter.hr],
        ['打点', batter.rbi],
      ]
    : [
        ['防御率', pitcherEra(pitcher)],
        ['奪三振', pitcher.k],
        ['球数', pitchCount],
      ];
  const g = s.game;
  const occupied = g.bases.map((n, i) => (n === null ? '' : '一二三'[i])).join('');
  const bases = occupied.length === 3 ? '満塁' : occupied ? occupied + '塁' : '走者なし';
  const text = headline || (g.outs ? g.outs + '死' : '無死') + '　' + bases;
  show(
    team,
    'atPlate',
    `
    <div class="airCaption"><strong>${inning(s)}　${batting ? '打撃' : '投球'}</strong><span></span></div>
    <div class="airPlayer">
      ${portrait(true, !batting, player.number, team.clubId ?? team.id)}
      <div><div class="airName"><b>${player.number}</b>${player.name}<small>${role}</small></div>
      <div class="airStats">${stats.map(([k, v]) => '<span>' + k + ' <b>' + v + '</b></span>').join('')}</div></div>
      ${heroLogo(team)}
    </div>`,
    3600,
  );
  const title = ribbon?.querySelector('.airCaption span');
  if (title) title.textContent = text;
}

export function announce(
  s: Season,
  before: Season,
  label: string,
  runs: number,
  halfOver: boolean,
) {
  if (!runs && !halfOver) return;
  const { away, home, batter } = current(before);
  const scoring = before.game.top ? away : home;
  const next = s.game.top ? away : home;
  const homer = label === 'ホームラン' || label === 'HR';
  const team = runs ? scoring : next;
  const title = runs ? scoreCall(before.game, runs) : s.game.over ? '試合終了' : inning(s);
  const detail = runs
    ? (homer ? ['', 'ソロ', '2ラン', '3ラン', '満塁弾'][runs] + '　' : '') + batter.name
    : s.game.over
      ? '最終スコア'
      : next.city + 'の攻撃';
  show(
    team,
    runs ? 'airScore' : 'airChange',
    `
    <div class="airCaption"><strong>${title}</strong><span>${detail}</span></div>
    <div class="airBoard">${heroLogo(away)}${away.city}
    <b class="${runs && before.game.top ? 'airPoint' : ''}">${s.game.runs[0]}</b><i>−</i>
    <b class="${runs && !before.game.top ? 'airPoint' : ''}">${s.game.runs[1]}</b>
    ${home.city}${heroLogo(home)}</div>`,
    runs ? 2350 : 1850,
  );
}
