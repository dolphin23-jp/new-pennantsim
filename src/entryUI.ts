import { handsLine } from './finalScore';
import { current, started, type Season } from './engine';
import { page } from './panels';
import { heroLogo } from './franchise';
import { icon, portrait, type Icon } from './art';
import { button } from './widgets';
import { atMoment, momentLabel } from './moments';
import { entryLabel, modeNames, type Entry } from './entry';
import { batterAverage } from './ledger';
import './entry.css';

function score(s: Season) {
  const { home, away, batting } = current(s);
  const g = s.game;
  const half = g.inning + '回' + (g.top ? '表' : '裏');
  const runners = g.bases.map((v, i) => (v === null ? '' : '一二三'[i])).join('');
  const where = !runners ? '走者なし' : runners.length === 3 ? '満塁' : runners + '塁';
  return `<div class="entryScore"><div>${heroLogo(away)}${away.city}</div>
  <div><small>${half}　${batting ? '攻撃' : '守備'}</small><b>${g.runs.join(' − ')}</b><small>${g.outs}死 ${where}　${g.balls}B ${g.strikes}S</small></div>
  <div>${heroLogo(home)}${home.city}</div></div>`;
}
export function entryMenu(s: Season) {
  const { batter, pitcher, batting } = current(s);
  const live = started(s);
  const now = live ? 'ここから' : '試合開始から';
  const options: [Entry['mode'], Icon, string][] = [
    ['chance', 'Zap', atMoment(s, 'chance') ? '今がチャンス！' : '攻撃で走者が得点圏に'],
    ['danger', 'Crosshair', atMoment(s, 'danger') ? '今がピンチ！' : '守備で走者が得点圏に'],
    ['offense', 'TrendingUp', '守備の回は自動進行'],
    ['defense', 'CircleDot', '攻撃の回は自動進行'],
    ['once', 'Gamepad2', batting ? batter.name + 'で打つ' : pitcher.name + 'で投げる'],
    ['late', 'FastForward', '終盤は攻守とも操作'],
  ];
  page(
    '自操作の出番を選ぶ',
    `<div class="entryMenu">
    ${score(s)}
    ${button('take-free', icon('Play', 17) + now + '全打席を操作' + icon('ChevronRight', 18), 'primary full')}
    <div class="entryGrid">${options
      .filter(([mode]) => mode !== 'late' || s.game.inning < 7)
      .map(([mode, key, sub]) =>
        button(
          'take-' + mode,
          `<span>${icon(key, 18)}${modeNames[mode]}</span><small>${sub}</small>`,
          s.game.entry?.mode === mode ? 'isFocus' : '',
        ),
      )
      .join('')}
    ${button('pickBatter', `<span>${icon('Users', 18)}選手を指定${icon('ChevronRight', 16)}</span><small>自球団の好きな打者でプレイ</small>`, 'selectBatter')}</div>
    <p>選んだ場面まで自動で進みます。出番が来なければ、そのまま試合終了です。</p></div>`,
  );
}
export function batterMenu(s: Season) {
  const team = s.teams[0];
  page(
    '出番を選ぶ　打者指定',
    `<div class="batterPick"><p>選んだ選手の次の打席まで進みます。打席が回らず試合が終わることもあります。</p>
 ${team.batters
   .map((p, i) =>
     button(
       'take-batter-' + p.number,
       `<b>${i + 1}</b>${portrait(true, false, p.number, team.clubId ?? team.id)}
  <span>${p.name}<small>#${p.number}　${p.position}</small></span><em>${atMoment(s, 'batter', p.number) ? '打席中' : '打率 ' + batterAverage(p)}<small>${p.hr}本　${p.rbi}打点</small></em>${icon('ChevronRight', 16)}`,
     ),
   )
   .join('')}
 ${button('appear', '出番の選択に戻る', 'row')}</div>`,
  );
}
export function afterTurn(s: Season, e: Entry, firstLog = -1) {
  const next =
    e.mode === 'batter' ? '次の打席まで進める' : '次の' + modeNames[e.mode] + 'まで進める';
  page(
    '出番終了',
    `<div class="entryMenu">
 <div class="appearanceLog">${s.game.log.slice(firstLog).join('<br>')}</div>
 ${score(s)}
 ${handsLine(s.game.handsOn)}
 ${e.mode === 'once' ? '' : button('take-' + e.mode + (e.mode === 'batter' ? '-' + e.jersey : ''), icon('FastForward', 18) + next, 'primary full')}
 ${button('take-free', icon('Gamepad2', 18) + 'ここから全打席を操作', 'row')}
 ${button('bench', icon('ClipboardList', 18) + '監督采配に戻る', 'row')}
 ${button('sim-game', icon('FastForward', 18) + '試合終了まで任せる', 'row')}
 <p>${e.mode === 'once' ? '' : '次の出番がなければ試合終了です。'}閉じるとこのまま操作を続けます。</p></div>`,
  );
}
export function entryHeadline(s: Season) {
  return s.game.entry?.mode === 'batter'
    ? entryLabel(s)
    : started(s)
      ? momentLabel(s)
      : 'プレイボール';
}
