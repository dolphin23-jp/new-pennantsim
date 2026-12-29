import { type Season, type ResultCode } from './engine';
import { icon } from './art';
import { select } from './hud';
import { page } from './panels';
import { type LivePlay, positions, baseNames } from './live';
export const drills: {
  title: string;
  tip: string;
  code: ResultCode;
  batting: boolean;
  base: number;
  direction: number;
}[] = [
  {
    title: '内野ゴロをさばく',
    tip: '打球を追って一塁へ送球',
    code: 'GO',
    batting: false,
    base: 0,
    direction: -0.17,
  },
  {
    title: '外野フライを捕る',
    tip: '落下点へ移動して本塁へ返球',
    code: 'FO',
    batting: false,
    base: 3,
    direction: 0.64,
  },
  {
    title: '併殺を狙う',
    tip: '二塁に送球してから一塁へ',
    code: 'DP',
    batting: false,
    base: 1,
    direction: 0.28,
  },
  {
    title: '長打で次の塁へ',
    tip: '進塁と帰塁を使い分ける',
    code: '2B',
    batting: true,
    base: 1,
    direction: -0.2,
  },
  {
    title: 'タッチアップ',
    tip: '捕球後に三塁走者を本塁へ',
    code: 'SF',
    batting: true,
    base: 3,
    direction: -0.77,
  },
];
export function practiceList() {
  page(
    '守備・走塁練習',
    '<p>練習結果はシーズンに反映されません。</p>' +
      drills
        .map(
          (d, i) =>
            '<button class="row" data-action="drill-' +
            i +
            '"><span>' +
            d.title +
            '</span><small>' +
            d.tip +
            '</small>' +
            icon('ChevronRight', 17) +
            '</button>',
        )
        .join(''),
  );
}
const small = (cmd: string, text: string, key: string) =>
  '<button data-action="' + cmd + '">' + text + '<kbd>' + key + '</kbd></button>';
export function startHud(play: LivePlay, drill: number, s: Season) {
  const practice = drill >= 0;
  document.body.classList.add('inplay');
  const fixture = s.schedule[s.day][0];
  const names = s.teams[s.game.top ? fixture.away : fixture.home];
  const role = play.autoField ? 'オート守備' : play.batting ? '走塁' : '守備';
  select('#overlay').innerHTML =
    `<div class="playLabel">${practice ? '練習' : s.game.inning + '回' + (s.game.top ? '表' : '裏')}　${role}</div>
 <button class="playHelp" data-action="${practice ? 'endDrill' : 'help'}">${practice ? '練習終了' : icon('CircleHelp', 18) + ' 操作方法'}</button>
 <div class="liveNote"></div>`;
  if (play.autoField) {
    const [away, home] = s.game.runs;
    const contact = play.ground ? '内野ゴロ' : play.fly ? '外野フライ' : '外野への打球';
    select('#console').innerHTML = `<div class="liveControls autoField">
      <div><small>${names.city}の攻撃</small><b>${s.teams[fixture.away].city} ${away} − ${home} ${s.teams[fixture.home].city}</b></div>
      <div><small>${contact}</small><b class="autoRole"></b></div>
      <div><small>打球速度</small><b>${Math.round(play.trajectory.exitSpeed)} km/h</b></div>
    </div>`;
    updateHud(play);
    return;
  }
  const options = play.runners
    .map(
      (r) =>
        '<button data-action="runner-' +
        r.start +
        '">' +
        baseNames[r.start] +
        ' #' +
        r.jersey +
        '</button>',
    )
    .join('');
  select('#console').innerHTML = `<div class="liveControls">
 <div class="guide"><b>${play.batting ? '走塁指示' : positions[play.primary]}</b><small>${play.batting ? '走者選択　Tab' : '移動　矢印 / WASD / タップ'}</small></div>
 <div class="controlGroup">
 ${
   play.batting
     ? `<div class="runners"><button data-action="runner-all">全員</button>${options}</div>
 <div class="liveButtons">${small('back', '帰塁', 'A')}${small('hold', '次塁で停止', 'S')}${small('go', '進塁', 'D')}</div>`
     : `<div class="throwStatus"></div><div class="liveButtons">${[1, 2, 3, 4].map((n) => small('throw-' + n, baseNames[n], String(n))).join('')}</div>`
 }
 </div>
 <div class="guide teamGuide"><b>${names.city}　攻撃</b><small>${practice ? drills[drill].title : s.game.outs + 'アウト'}</small></div>
 </div>`;
  updateHud(play);
}
export function updateHud(play: LivePlay) {
  const note = select('.liveNote');
  if (play.autoField) {
    const role = select('.autoRole');
    const fielder = positions[play.handler];
    if (role.textContent !== fielder) role.textContent = fielder;
    const status = play.done
      ? play.result().label
      : play.throwTo
        ? baseNames[play.throwTo.base] + 'へ送球中'
        : play.stage === 'chase'
          ? fielder + 'が打球を追う'
          : play.noteTime > 0
            ? play.note
            : fielder + 'がボールを確保';
    if (note.textContent !== status) note.textContent = status;
    return;
  }
  const text =
    play.noteTime > 0
      ? play.note
      : play.batting
        ? play.waitFly
          ? '捕球後にタッチアップ'
          : '進塁でさらに一つ先へ'
        : play.stage === 'chase'
          ? '黄色の円へ移動'
          : play.throwTo
            ? baseNames[play.throwTo.base] + 'へ送球中'
            : '送球先を選択';
  if (note.textContent !== text) note.textContent = text;
  if (!play.batting) {
    const role = select('.liveControls .guide b');
    if (role.textContent !== positions[play.handler]) role.textContent = positions[play.handler];
    const status = select('.throwStatus');
    const label = play.queued
      ? baseNames[play.queued] + 'へ送球予約'
      : '送球先を選択　捕球前でも予約できます';
    if (status.textContent !== label) status.textContent = label;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.liveButtons button')) {
      btn.classList.toggle('chosen', btn.dataset.action === 'throw-' + play.tagBase);
    }
  } else {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.runners button')) {
      const id = btn.dataset.action!.split('-')[1];
      btn.classList.toggle('chosen', id === (play.selected < 0 ? 'all' : String(play.selected)));
      btn.disabled = id !== 'all' && !play.runners.some((r) => r.start === +id && r.active);
    }
  }
}
