import { title, button, mark, format, money } from './widgets';
import { icon } from './art';
import { type Team, type Season, started } from './engine';
import { readyForMarket, type Office, sponsors, tickets, estimate, progress } from './office';
import { interleagueTable, type GameReport, reports, finished } from './pennant';
import { allPlayers, board, awards, payroll, pitcherEra, batterAverage, innings } from './ledger';
import { salary } from './academy';

function leagueLeaders(s: Season, index: number, league?: number) {
  const spec = awards[index],
    data = board(s, index, league);
  let rank = 1;
  const lineup = data
    .slice(0, 12)
    .map(({ t, p, val }, i) => {
      if (data[i - 1]?.val !== val) rank = i + 1;
      return `<tr class="${t.id === 0 ? 'ourClub' : ''}"><td>${rank}</td><td>${mark(t)}${p.name}</td>${
        spec.arm
          ? '<td>' +
            pitcherEra(p) +
            '</td><td>' +
            (p.wins ?? 0) +
            '</td><td>' +
            (p.losses ?? 0) +
            '</td><td>' +
            p.k +
            '</td><td>' +
            (p.saves ?? 0) +
            '</td><td>' +
            (p.holds ?? 0) +
            '</td><td>' +
            innings(p.outs) +
            '</td>'
          : '<td>' +
            batterAverage(p) +
            '</td><td>' +
            p.hr +
            '</td><td>' +
            p.rbi +
            '</td><td>' +
            (p.sb ?? 0) +
            '</td><td>' +
            p.hits +
            '</td><td>' +
            (p.bb ?? 0) +
            '</td><td>' +
            (p.pa ?? p.ab) +
            '</td>'
      }</tr>`;
    })
    .join('');
  return `<section class="paper lineup board">${title('Trophy', '個人タイトル　' + spec.title)}
 <div class="segments">${awards.map((a, i) => button('board-' + i, a.metric, i === index ? 'active' : '')).join('')}</div>
 ${index === 0 ? '<p>規定打席は消化試合数の3.1倍を四捨五入して計算します。</p>' : index === 4 ? '<p>投球回が消化試合数以上の投手が対象です。</p>' : ''}
 ${lineup ? '<div class="scrollTable"><table><thead><tr>' + ['順位', '選手', ...(spec.arm ? ['防御率', '勝', '敗', '奪三振', 'S', 'H', '回'] : ['打率', '本', '打点', '盗塁', '安打', '四球', '打席'])].map((label) => '<th class="' + (spec.metric.startsWith(label) || (label === '勝' && index === 5) || (label === 'S' && index === 7) ? 'up' : '') + '">' + label + '</th>').join('') + '</tr></thead><tbody>' + lineup + '</tbody></table></div>' : '<p>該当する選手はまだいません。</p>'}
 </section>`;
}
function rankTrend(history: GameReport[], city: string) {
  const w = 700,
    y = (n: number) => 10 + (n - 1) * 20;
  const x = (i: number) => (w * i) / Math.max(1, history.length - 1);
  const last = history.at(-1)!;
  const points = history.map(({ rank }, i) => x(i) + ',' + y(rank)).join(' ');
  return `<section class="paper graph">${title('ChartNoAxesCombined', city + 'の順位推移')}
 <div><aside>${[1, 2, 3, 4, 5, 6].map((i) => '<small>' + i + '位</small>').join('')}</aside>
 <svg viewBox="-5 0 710 120" preserveAspectRatio="none" role="img" aria-label="最高${Math.min(...history.map((r) => r.rank))}位、現在${last.rank}位">
 <defs><linearGradient id="underRank" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3585ff" stop-opacity=".25"/><stop offset="1" stop-color="#3585ff" stop-opacity=".02"/></linearGradient></defs>
 ${[1, 2, 3, 4, 5, 6].map((i) => '<path d="M0 ' + y(i) + 'H700" stroke="#dce5f5" stroke-dasharray="3 3"/>').join('')}
 <polygon points="0,120 ${points} ${x(history.length - 1)},120" fill="url(#underRank)"/>
 <polyline points="${points}" fill="none" vector-effect="non-scaling-stroke" stroke="#0867d9" stroke-width="2.5" stroke-linejoin="round"/>
 <circle cx="${x(history.length - 1)}" cy="${y(last.rank)}" r="4" fill="#084faf"/>
 </svg></div><footer>第${history[0].day + 1}戦<span>第${last.day + 1}戦</span></footer></section>`;
}
function headToHead(s: Season, league?: number) {
  return `<section class="paper opponents">${title('Flag', '対戦成績')}
 ${s.teams
   .slice(1)
   .filter((t) => t.league === league)
   .map((t) => {
     const games = s.schedule
       .map((d) => d[0])
       .filter((f) => f.runs && (f.away === t.id || f.home === t.id));
     const w = games.filter(
       (g) => g.runs![g.home === 0 ? 1 : 0] > g.runs![g.home === 0 ? 0 : 1],
     ).length;
     const d = games.filter((g) => g.runs![0] === g.runs![1]).length,
       l = games.length - w - d;
     return (
       '<div>' +
       mark(t) +
       t.city +
       '<i><b style="width:' +
       (100 * w) / (games.length || 1) +
       '%"></b><u style="width:' +
       (100 * l) / (games.length || 1) +
       '%"></u></i>' +
       w +
       '勝 ' +
       l +
       '敗 ' +
       d +
       '分</div>'
     );
   })
   .join('')}</section>`;
}
export function stats(s: Season, index: number, league?: number) {
  const history = reports(s);
  return (
    (history.length
      ? '<div class="reportGrid">' +
        rankTrend(history, s.teams[0].city) +
        headToHead(s, league === 2 ? 1 - s.teams[0].league! : league) +
        '</div>'
      : '') + (league === 2 ? '' : leagueLeaders(s, index, league))
  );
}
export function objective(o: Office, t: Team, i: number) {
  const target = sponsors[i];
  const value = progress(o, t, i);
  return (
    '<span>' +
    target.desc +
    '　' +
    format(target.goal) +
    target.unit +
    '</span><i class="objective"><b style="width:' +
    Math.min(100, (value * 100) / target.goal) +
    '%"></b></i><small>現在 ' +
    format(value) +
    target.unit +
    '　／　達成報酬 ' +
    money(target.amount) +
    '</small>'
  );
}
export function operations(s: Season, o: Office) {
  const t = s.teams[0],
    locked = s.day >= 10 || started(s) || s.game.over;
  const players = allPlayers(t);
  const next = players.reduce((n, p) => n + salary(p), 0);
  const canChange = !s.game.over && !started(s);
  const f = s.schedule
    .slice(s.day)
    .map((d) => d[0])
    .find((f) => f.home === 0 && !f.runs);
  const week = f ? /\([土日]\)$/.test(f.date) : false;
  const ticket = o.ticket ?? 1;
  return `<section class="paper">${title('Ticket', 'チケット方針')}
 <p>主催試合での観客1人あたりの球団収入を決めます。${f ? '次の主催試合（' + f.date + '・対' + s.teams[f.away].city + '）の動員と収入の予測です。' : '今季の主催試合は終了しました。'}</p>
 <div class="policyTiles">${tickets
   .map((v, i) => {
     const { spectators, income } = estimate(o, t, week, i);
     return button(
       'pricing-' + i,
       '<b>' +
         v.name +
         '　' +
         v.price +
         '円</b><small>' +
         (f ? format(spectators) + '人　' + money(income) : '設定終了') +
         '</small>',
       ticket === i ? 'chosen' : '',
       !f || !canChange,
     );
   })
   .join('')}</div></section>
 ${
   t.reserves
     ? `<section class="paper">${title('Handshake', 'スポンサー契約')}
 <p>${o.partner === undefined ? (locked ? '今季の契約受付は終了しました。' : '第10戦の開始前までに1社を選べます。目標を達成すると最終戦の後に報酬が入ります。') : finished(s) ? '今季の契約報酬　' + money(o.reward ?? 0) : '今季の契約が確定しました。達成報酬はシーズン終了時に入ります。'}</p>
 <div class="policyTiles">${sponsors.map((v, i) => button('partner-' + i, '<b>' + v.name + (o.partner === i ? '　契約中' : '') + '</b>' + objective(o, t, i), o.partner === i ? 'chosen' : '', locked || o.partner !== undefined)).join('')}</div></section>
 <section class="paper">${title('Wallet', '契約更改の見通し', readyForMarket(o, s) ? 'market' : 'roster', readyForMarket(o, s) ? 'オフシーズン' : '選手一覧')}
 <div class="sums"><div><small>今季の年俸</small><b>${money(payroll(t))}</b></div><div><small>来季の予想年俸</small><b>${money(next)}</b></div><div><small>球団の負担見込</small><b>${money(Math.max(0, next - 30000))}</b></div></div>
 <p>全員と契約を更新した場合の試算です。親会社は年俸を3億円まで補助します。資金が足りない場合はオフに契約を終了する選手が出ます。</p></section>`
     : ''
 }`;
}
export function headlines(s: Season, o: Office) {
  const t = s.teams[0];
  if (!t.reserves) return '';
  const history = reports(s),
    last = history.at(-1);
  const injured = t.reserves.filter((p) => p.injury);
  const lead = injured[0];
  const news = lead
    ? lead.name + 'が離脱中　復帰まで' + lead.injury + '試合'
    : last?.notices?.at(-1);
  const early = s.day < 10 && o.partner === undefined;
  const exchange = s.schedule[s.day][0].interleague || s.schedule[s.day - 1]?.[0].interleague;
  const table = exchange ? interleagueTable(s) : [];
  const rank = table.findIndex((team) => team.id === 0);
  const il = table[rank];
  const report = il
    ? s.schedule[s.day][0].interleague
      ? '交流戦　' +
        (il.wins + il.losses + il.draws
          ? rank + 1 + '位　' + il.wins + '勝 ' + il.losses + '敗 ' + il.draws + '分'
          : '全18試合が開幕')
      : '交流戦優勝　' + table[0].name
    : undefined;
  const msg =
    report ??
    news ??
    (early
      ? 'スポンサー契約は第10戦の開始前まで'
      : finished(s)
        ? readyForMarket(o, s)
          ? 'オフシーズンの契約更改と戦力補強へ'
          : 'クライマックスシリーズ・日本シリーズへ'
        : o.partner !== undefined
          ? sponsors[o.partner].name +
            '　' +
            format(progress(o, t, o.partner)) +
            sponsors[o.partner].unit +
            ' / ' +
            format(sponsors[o.partner].goal) +
            sponsors[o.partner].unit
          : t.city + 'の順位推移と対戦成績を確認');
  return (
    '<section class="paper news">' +
    button(
      report
        ? 'exchange'
        : news
          ? 'roster'
          : early
            ? 'front'
            : finished(s)
              ? readyForMarket(o, s)
                ? 'market'
                : 'playoffs'
              : o.partner !== undefined
                ? 'front'
                : 'records',
      icon(report ? 'Trophy' : news ? 'HeartPulse' : 'Handshake', 19) +
        '<b>球団レポート</b><span>' +
        msg +
        '</span>' +
        icon('ChevronRight', 16),
    ) +
    '<div><small>' +
    (last ? '直近10試合' : '登録選手') +
    '</small>' +
    (last
      ? history
          .slice(-10)
          .map((r) =>
            button(
              'date-' + r.day,
              r.result,
              'formDot ' + (r.result === '勝' ? 'won' : r.result === '敗' ? 'lost' : ''),
            ),
          )
          .join('')
      : '野手13人　投手9人') +
    '</div></section>'
  );
}
