import { Personnel } from './personnel';
import { Winter, movementRows } from './winter';
import { stats, headlines, operations, objective } from './reports';
import { sponsors, chooseSponsor, setPrice, tickets } from './office';
import { honors } from './ledger';
import { money, format, title, button, mark } from './widgets';
import { icon, portrait } from './art';
import {
  current,
  started,
  winningPercentage,
  tactics,
  type Season,
  type Team,
  type Fixture,
} from './engine';
import { select, gameLabel, type Screen } from './hud';
import { type Save, page, modal, lines } from './panels';
import { leagueTable, interleagueTable, finished, yearResults, reportAt } from './pennant';
import {
  projects,
  readyForMarket,
  average,
  era,
  grant,
  price,
  fund,
  skip,
  leaders,
  type Project,
  type Office,
} from './office';
import './desk.css';
import './club.css';
import './league.css';
import './seasonUI.css';
import { handsLine, turningPoint } from './finalScore';
import { momentLabel } from './moments';
import { heroLogo, leagueName, chooser, stadium } from './franchise';
import { postBoard, postScore, archivePost } from './playoffUI';

const pct = (t: Team) =>
  t.wins + t.losses ? winningPercentage(t).toFixed(3).replace(/^0/, '') : '—';
const record = (t: Team) => t.wins + '勝 ' + t.losses + '敗 ' + t.draws + '分';
const pctGame = (n: number) => (n > 0 ? '+' + n : String(n));
const resultLabel = (f: Fixture) => {
  if (!f.runs) return '';
  const diff = (f.runs[0] - f.runs[1]) * (f.away === 0 ? 1 : -1);
  return diff > 0 ? '勝' : diff < 0 ? '敗' : '分';
};
const opponent = (s: Season, f: Fixture) => s.teams[f.away || f.home];
const score = (s: Season, f: Fixture) =>
  s.teams[f.away].city + '　' + (f.runs?.join(' − ') ?? ' VS ') + '　' + s.teams[f.home].city;
const dates = (s: Season) => [...new Set(s.schedule.map(([f]) => monthOf(f)))];
const monthOf = (f: Fixture) => parseInt(f.date);
const dayOf = (f: Fixture) => parseInt(f.date.split('月')[1]);
const compact = (f: Fixture) => f.date.replace('月', '/').replace('日', '');
const resultTag = (result: string) => `<i class="outcome" data-result="${result}">${result}</i>`;
function intro(s: Season, o: Office) {
  const team = s.teams[0];
  const played = team.wins + team.losses + team.draws;
  const place = leagueTable(s).findIndex((t) => t.id === 0) + 1;
  const total = s.schedule.length;
  const interleague = s.schedule.findIndex(([f]) => f.interleague);
  const stage = o.post
    ? o.post.champion !== undefined
      ? '全日程終了'
      : 'ポストシーズン'
    : s.schedule[s.day][0].interleague
      ? '交流戦'
      : played === 0
        ? '開幕戦'
        : played === total
          ? '公式戦終了'
          : 'レギュラーシーズン';
  return `<div class="mast" style="--club:${team.color}">
 <div class="clubname">${heroLogo(team)}<div><small>${o.year} シーズン　${team.league === undefined ? '旧シーズン' : leagueName(team.league)}　${button('choose', '球団選択' + icon('ChevronDown', 13), 'swapOwner')}</small><h1>${team.name}</h1></div></div>
 <div class="summary"><div class="pl"><strong>${played ? place : '–'}</strong> 位</div><div>${record(team)}<small>勝率 ${pct(team)}　 残り ${s.schedule.length - played}試合</small></div></div>
 <button class="seasonMeter" data-action="${o.post ? 'playoffs' : 'calendar'}"><span>${stage}<b>${played} / ${total} 試合</b></span><i>${interleague >= 0 ? '<em style="left:' + (100 * interleague) / total + '%;width:' + (100 * 18) / total + '%"></em>' : ''}<b style="width:${(100 * played) / total}%"></b></i></button>
 ${button('front', icon('Wallet', 20) + '<span>球団資金<b>' + money(o.funds) + '</b></span>' + icon('ChevronRight', 16), 'balance')}
 </div>`;
}
function matchup(s: Season, o: Office) {
  if (o.post) return postBoard(s, o.post, true);
  const { home, away } = current(s);
  const f = s.schedule[s.day][0],
    g = s.game;
  const live = started(s) && !g.over,
    done = finished(s);
  const club = (t: Team) => {
    const pitcher = t.pitchers[t.starter];
    return `<div class="franchise" style="--club:${t.color}">
    <div class="crestFrame">${heroLogo(t)}</div>
    <b>${t.name}</b>
    ${done ? '<small>' + record(t) + '</small>' : `<div class="starterBand">${portrait(t.id === 0, true, pitcher.number, t.clubId ?? t.id)}<div><small>${live ? '登板中' : '予告先発'}　${pitcher.velocity} km/h</small><strong>${pitcher.name}</strong></div></div>`}</div>`;
  };
  const rival = opponent(s, f);
  const previous = s.schedule
    .slice(0, s.day)
    .map(([x]) => x)
    .filter((x) => opponent(s, x).id === rival.id);
  const wins = previous.filter((x) => resultLabel(x) === '勝').length;
  const losses = previous.filter((x) => resultLabel(x) === '敗').length;
  const draw = previous.length - wins - losses;
  const context = live
    ? momentLabel(s)
    : !previous.length
      ? '今季初対戦'
      : wins + '勝 ' + losses + '敗' + (draw ? ' ' + draw + '分' : '');
  const remaining = s.schedule.length - s.day;
  return `<section class="nextGame matchPreview" style="--visitor:${away.color};--host:${home.color}">
  <div class="park"><div class="kickoff">
    <span class="stage">${done ? '公式戦終了' : live ? '試合中' : f.interleague ? '交流戦' : s.day === 0 ? '開幕戦' : remaining === 1 ? '最終戦' : '次の試合'}</span>
    <strong>${f.date}</strong><span>第${s.day + 1}戦</span>
    <span>${icon('MapPin', 15)}${stadium(s.teams[f.home])}</span>
  </div>
  <div class="faceoff">${club(away)}
    <div class="versusMark"><small>${!done && !live && previous.length ? '対戦成績' : ''}${!done ? '<b>' + context + '</b>' : ''}</small><em>${live || done ? g.runs.join('−') : 'VS'}</em>
    <span>${live ? g.inning + '回' + (g.top ? '表' : '裏') + ' ' + g.outs + '死' : done ? '試合終了' : away.id === 0 ? 'ビジター' : 'ホーム'}</span></div>
    ${club(home)}</div>
  </div>
  <div class="nextActions">
  ${
    done
      ? button('year-review', icon('Trophy') + 'シーズン総括', 'go') +
        button('market', 'オフシーズン' + icon('ChevronRight', 17), 'go yellow')
      : '<div class="fast">' +
        button(
          'skip-1',
          icon('FastForward', 20) + (live ? '試合を任せる' : '1試合進める'),
          'go yellow',
        ) +
        '<button class="go yellow" aria-label="まとめて進める" title="まとめて進める" data-action="skipmenu" ' +
        (remaining < 2 ? 'disabled' : '') +
        '>' +
        icon('ChevronDown', 20) +
        '</button></div>' +
        button('bench', icon('ClipboardList', 19) + '監督采配', 'go') +
        button('play', icon('Gamepad2', 20) + (live ? '操作再開' : '自操作'), 'go directPlay') +
        button('appear', icon('Zap', 18) + '出番を選ぶ', 'go focusPlay')
  }
  </div></section>`;
}
function ranks(s: Season, full = false, view: number | undefined = s.teams[0].league) {
  const teams = view === 2 ? interleagueTable(s) : leagueTable(s, view);
  const league = leagueName(view);
  const exchange = s.schedule.filter(([f]) => f.interleague);
  const games = exchange.filter(([f]) => f.runs).length;
  const label = view === 2 && games === 18 ? '交流戦優勝　' + teams[0].name : league + '順位表';

  const switches =
    !full && view !== undefined
      ? '<div class="tableSwitch">' +
        [0, 1]
          .map((n) => button('watch-' + n, n ? 'パ' : 'セ', view === n ? 'active' : ''))
          .join('') +
        '</div>'
      : '';
  const lead = teams[0].wins - teams[0].losses;
  const counts = yearResults(view === 2 ? { ...s, schedule: exchange } : s);
  const diff = teams.map((t) => counts.find((r) => r.team === t.id)!);
  return `<section class="paper ranks ${view !== undefined && view !== 2 ? 'hasCS' : ''}">${title('Trophy', label, full ? '' : 'records', '成績一覧', switches)}
  <div class="scrollTable"><table><thead><tr><th>順位</th><th>球団</th><th>勝</th><th>敗</th><th>分</th><th>勝率</th><th>差</th>${full ? '<th>得点</th><th>失点</th><th>得失点差</th>' : ''}</tr></thead>
  <tbody>${teams.map((t, i) => `<tr class="${t.id === 0 ? 'ourClub' : ''}"><td>${t.wins + t.losses + t.draws ? i + 1 : '–'}</td><td>${mark(t)}${full ? t.name : t.city}</td><td>${t.wins}</td><td>${t.losses}</td><td>${t.draws}</td><td>${pct(t)}</td><td>${i && t.wins + t.losses + t.draws ? ((lead - t.wins + t.losses) / 2).toFixed(1) : '—'}</td>${full ? '<td>' + diff[i].runsScored + '</td><td>' + diff[i].runsAllowed + '</td><td>' + pctGame(diff[i].runsScored - diff[i].runsAllowed) + '</td>' : ''}</tr>`).join('')}</tbody>
  </table></div>
  ${full && view !== undefined && view !== 2 ? '<p>上位3球団がクライマックスシリーズに進出。優勝球団はファイナルから出場します。</p>' : ''}
  ${full && view === 2 ? '<p>全12球団の交流戦成績　' + games + ' / 18試合　' + exchange[0][0].date + ' 〜 ' + exchange.at(-1)![0].date + '</p>' : ''}
 </section>`;
}
function fixtures(s: Season, offset: number) {
  const first = Math.max(0, Math.min(s.day + offset, s.schedule.length - 7));
  return `<section class="paper fixtures">${title('CalendarDays', '試合日程', 'calendar', '全日程を見る')}
 <div class="seven">${button('prevweek', icon('ChevronLeft'), 'slideweek', !first)}
 ${s.schedule
   .slice(first, first + 7)
   .map(([f], i) => {
     const rival = opponent(s, f);
     return button(
       'date-' + (first + i),
       '<small>' +
         compact(f) +
         '</small><b>' +
         mark(rival) +
         rival.city +
         '</b>' +
         (f.runs
           ? '<span>' + resultTag(resultLabel(f)) + ' ' + f.runs.join(' − ') + '</span>'
           : '<span>' + (f.home === 0 ? 'ホーム' : 'ビジター') + '</span>'),
       'matchday ' + (f.interleague ? 'cross ' : '') + (first + i === s.day ? 'today' : ''),
     );
   })
   .join(
     '',
   )}${button('nextweek', icon('ChevronRight'), 'slideweek', first + 7 >= s.schedule.length)}</div></section>`;
}
function latest(s: Season, start: number) {
  const end = s.day - (s.game.over ? 0 : 1);
  if (end < 0) return '';
  const f = s.schedule[end][0];
  const from = start < 0 ? end : start;
  const results = s.schedule.slice(from, end + 1).map(([x]) => resultLabel(x));
  const oldRank = from ? reportAt(s, from)?.beforeRank : undefined;
  const rank = reportAt(s, end)?.rank;
  const rankChange = oldRank && rank && rank !== oldRank ? oldRank + '位 → ' + rank + '位　' : '';
  const income = results.reduce((sum, _, i) => sum + (reportAt(s, from + i)?.gate?.income ?? 0), 0);
  const recapInfo = income
    ? '<span class="revenue">' + rankChange + '収入 ＋' + money(income) + '</span>'
    : '';
  const play = results.length === 1 ? f.keyPlay : undefined;
  const moment = play
    ? `<span class="keyPlay"><strong>${play.inning}回${play.top ? '表' : '裏'}　${play.call}</strong> ${play.name}　${play.label}</span>`
    : '';
  const summary =
    results.length === 1
      ? '前の試合'
      : results.length +
        '試合　' +
        ['勝', '敗', '分'].map((v) => results.filter((r) => r === v).length + v).join(' ');
  return button(
    'recap-' + from + '-' + end,
    '<b>' +
      summary +
      '</b><span>' +
      resultTag(resultLabel(f)) +
      ' ' +
      score(s, f) +
      '</span>' +
      (f.handsOn
        ? '<small class="userCredit">' +
          icon('Gamepad2', 16) +
          '自操作 ' +
          f.handsOn.pitches +
          '球</small>'
        : '') +
      moment +
      recapInfo +
      '<small>結果詳細 ' +
      icon('ChevronRight', 15) +
      '</small>',
    'paper latest ' + (start >= 0 ? 'freshResult' : '') + (f.handsOn ? ' liveResult' : ''),
  );
}
function notes(save: Save) {
  const { season: s, office: o } = save;
  const { star, ace } = leaders(s.teams[0]);
  const played = s.day || s.game.over;
  return `<div class="links">
 ${button('roster', icon('Users', 22) + '<span>選手・編成<small>' + (played ? star.name + '　' + star.rbi + '打点 / ' + ace.name + '　' + ace.k + '奪三振' : '打順・先発投手を決める') + '</small></span>' + icon('ChevronRight', 16), 'paper')}
 ${button('front', icon('Building2', 22) + '<span>球団経営<small>主催試合の観客動員　' + format(o.spectators) + '人</small></span>' + icon('ChevronRight', 16), 'paper')}
 ${button('story', icon('BookOpen', 22) + '<span>球団だより<small>選手たちのサイドストーリー</small></span>' + icon('ChevronRight', 16), 'paper')}
 </div>`;
}
function finances(s: Season, o: Office) {
  const disable = started(s) || s.game.over;
  return `<section class="paper finance">${title('Wallet', '今季の収支')}
  <div class="sums">${['運営収入', '強化費', '順位報奨金', '観客動員'].map((label, i) => '<div><small>' + label + '</small><b>' + [money(o.income), money(o.expenses), money(o.bonus), format(o.spectators) + '人'][i] + '</b></div>').join('')}</div>
  <p>試合ごとに分配金65万円、主催試合ではさらに観客1人あたり${tickets[o.ticket ?? 1].price}円が球団資金に加わります。シーズン終了時には順位に応じて3,500万円〜1億8,000万円を受け取れます。</p>
 </section>
 ${operations(s, o)}
 <section class="paper">${title('Building2', '球団への投資')}
 <p>${disable ? (s.game.over ? '翌年に進むと投資できます。' : '試合中です。次の試合前に投資できます。') : 'コーチとトレーニングの契約は今季限り。スタンドと残った資金は翌年も引き継ぎます。'}</p>
 <div class="upgrades">${(Object.keys(projects) as Project[])
   .map((k) => {
     const project = projects[k],
       level = o.levels[k],
       cost = price(o, k),
       max = level >= 3;
     return `<article><div>${icon(project.icon, 24)}<b>${project.title}</b><em>Lv. ${level} / 3</em></div>
 <span>${project.desc}　+${k === 'seats' ? format(level * 3000) + '人' : level * 2}</span>
 ${button('fund-' + k, max ? '最大レベル' : (k === 'seats' ? '+3,000人' : '+2') + '　' + money(cost) + (cost > o.funds ? '　資金不足' : ''), 'go', max || disable || cost > o.funds)}</article>`;
   })
   .join('')}</div></section>
 <section class="paper">${title('Trophy', '順位報奨金')}<div class="sums">${leagueTable(s)
   .map((_, i) => '<div><small>' + (i + 1) + '位</small><b>' + money(grant(i + 1)) + '</b></div>')
   .join('')}</div></section>`;
}
function roster(s: Season, selected: number) {
  const team = s.teams[0],
    locked = started(s);
  const rate = (v: number, b: number) =>
    b ? '<strong class="up">' + Math.min(99, v + b) + '</strong>' : v;
  return `<section class="paper lineup">${title('Users', '打順・野手成績', 'records', 'リーグ成績')}
 <p>${locked ? '現在の試合の編成は確定しています。次の試合前に変更できます。' : selected < 0 ? '入れ替える打者を2人選んでください。' : '次に、' + team.batters[selected].name + ' と打順を入れ替える選手を選んでください。'}　青い能力値は強化後の数値です。</p>
 <div class="scrollTable"><table><thead><tr><th>打順</th><th>選手</th><th>守備</th><th>ミート</th><th>パワー</th><th>走力</th><th>打率</th><th>安打</th><th>本塁打</th><th>打点</th></tr></thead>
 <tbody>${team.batters.map((p, i) => `<tr class="${i === selected ? 'ourClub' : ''}"><td>${i + 1}</td><td>${button('swap-' + i, p.name, 'playerName', locked)}</td><td>${p.position}</td><td>${rate(p.contact, s.buffs.contact)}</td><td>${rate(p.power, s.buffs.power)}</td><td>${p.speed}</td><td>${average(p)}</td><td>${p.hits}</td><td>${p.hr}</td><td>${p.rbi}</td></tr>`).join('')}</tbody></table></div></section>
 <section class="paper lineup">${title('CircleDot', '先発ローテーション')}<div class="scrollTable"><table>
 <thead><tr><th>起用</th><th>投手</th><th>球速</th><th>制球</th><th>防御率</th><th>投球回</th><th>奪三振</th><th>自責点</th></tr></thead>
 <tbody>${team.pitchers.map((p, i) => `<tr class="${i === team.starter ? 'ourClub' : ''}"><td>${i === team.starter ? (locked ? (s.game.over ? '最終登板' : '登板中') : '先発') : '—'}</td><td>${button('arm-' + i, p.name, 'playerName', locked)}</td><td>${p.velocity} km/h</td><td>${rate(p.control, s.buffs.control)}</td><td>${era(p)}</td><td>${Math.floor(p.outs / 3)}.${p.outs % 3}</td><td>${p.k}</td><td>${p.er}</td></tr>`).join('')}</tbody></table></div><p>投手名を選ぶと先発を変更できます。試合ごとに次の投手へローテーションします。投手交代は監督采配から行えます。</p></section>`;
}
function calendar(s: Season, o: Office, month: number) {
  const months = dates(s);
  const range = s.schedule.map(([f], i) => ({ f, i })).filter(({ f }) => monthOf(f) === month);
  const last = new Date(Date.UTC(o.year, month, 0)).getUTCDate();
  const start = new Date(Date.UTC(o.year, month - 1, 1)).getUTCDay();
  const games = range.map(({ f }) => resultLabel(f));
  const info = ['勝', '敗', '分']
    .map((label) => games.filter((x) => x === label).length + label)
    .join(' ');
  return `<section class="paper calendar">
 <div class="strip"><h2>${icon('CalendarDays')}日程・結果</h2>${o.post ? button('playoffs', 'ポストシーズン' + icon('ChevronRight', 16), 'more') : button('date-' + s.day, '本日の対戦 ' + icon('ChevronRight', 16), 'more')}</div>
 <div class="monthSwitch">${months.map((m) => button('month-' + m, m + '月', month === m ? 'active' : '')).join('')}<span>${month}月の成績　${info}</span></div>
 <div class="gridDays">${Array.from('日月火水木金土', (d) => '<strong>' + d + '</strong>').join('')}
 ${'<div></div>'.repeat(start)}
 ${Array.from({ length: last }, (_, j) => {
   const slot = range.find(({ f }) => dayOf(f) === j + 1);
   if (!slot) return '<div><small>' + (j + 1) + '</small></div>';
   const { f, i } = slot,
     t = opponent(s, f);
   return button(
     'date-' + i,
     '<small>' +
       (j + 1) +
       (f.interleague ? '<em>交流戦</em>' : '') +
       '</small><b>' +
       mark(t) +
       t.city +
       '</b><span>' +
       (f.runs
         ? resultTag(resultLabel(f)) + ' ' + f.runs.join('−')
         : f.home === 0
           ? 'ホーム'
           : 'ビジター') +
       '</span>',
     (f.handsOn ? 'controlled ' : '') +
       (f.interleague ? 'cross ' : '') +
       (s.day === i ? 'today' : ''),
   );
 }).join('')}</div>
 <p>日付を選ぶと、試合結果の確認や指定日までの自動進行ができます。スコアはビジター、ホームの順です。</p></section>`;
}
function records(
  s: Season,
  o: Office,
  index: number,
  view: number | undefined = s.teams[0].league,
) {
  return (
    (s.teams.length === 12
      ? '<div class="leagueTabs">' +
        [0, 1, 2]
          .map((i) => button('league-' + i, leagueName(i), view === i ? 'active' : ''))
          .join('') +
        (o.post ? button('playoffs', 'ポストシーズン' + icon('ChevronRight', 16)) : '') +
        '</div>'
      : '') +
    ranks(s, true, view) +
    stats(s, index, view) +
    '<section class="paper">' +
    title('Flag', '歴代シーズン') +
    (o.books.length
      ? o.books
          .map((b, i) => {
            const t = b.standings.find((r) => r.team === 0)!;
            return button(
              'book-' + i,
              '<b>' +
                b.year +
                '年</b>' +
                s.teams[0].city +
                '　' +
                t.rank +
                '位　' +
                t.wins +
                '勝 ' +
                t.losses +
                '敗 ' +
                t.draws +
                '分' +
                icon('ChevronRight', 17),
              'archive',
            );
          })
          .join('')
      : '<p>翌年へ進むと、ここに今季の順位と選手成績が残ります。</p>') +
    '</section>'
  );
}
function bench(s: Season) {
  const { batter, pitcher, batting, home, away, order, pitchCount } = current(s);
  const g = s.game,
    offense = g.top ? away : home,
    defense = g.top ? home : away;
  const last = g.log.at(-1);
  const hitter = batting ? '攻撃' : '守備';
  const matchup = (bat: boolean) => {
    const t = bat ? offense : defense,
      p = bat ? batter : pitcher;
    return (
      '<div class="duelist">' +
      portrait(t.id === 0, !bat, p.number, t.clubId ?? t.id) +
      '<div><small>' +
      t.city +
      '　' +
      (bat ? order + '番　' + p.position : '投手　' + pitchCount + '球') +
      '</small><b>' +
      p.name +
      '</b><span>' +
      (bat ? '打率 ' + average(p) + '　' + p.hr + '本' : '防御率 ' + era(p) + '　' + p.k + 'K') +
      '</span></div></div>'
    );
  };
  return `<section class="park benchHead">
 <div class="inningInfo">${gameLabel(s)}${g.inning}回${g.top ? '表' : '裏'}　${offense.city}の攻撃</div>
 <div class="scoreline">${heroLogo(away)}<span>${away.city}</span><b>${g.runs[0]} − ${g.runs[1]}</b><span>${home.city}</span>${heroLogo(home)}</div>
 <div class="liveCount"><div class="bases">${g.bases.map((n) => '<i class="' + (n ? 'lit' : '') + '"></i>').join('')}</div><b>B ${g.balls}　S ${g.strikes}　O ${g.outs}</b></div>
 <small>${
   g.bases
     .map((n, i) =>
       n
         ? '一二三'[i] +
           '塁　' +
           [...offense.batters, ...(offense.reserves ?? [])].find((x) => x.number === n)?.name
         : '',
     )
     .filter(Boolean)
     .join('　 /　 ') || '走者なし'
 }</small></section>
 <div class="benchGrid">
 <section class="paper tactics">${title('ClipboardList', '監督采配　' + hitter, 'play', '自操作')}
 <div class="contest">${matchup(true)}<em>VS</em>${matchup(false)}</div>
 <div class="takeOver"><span>${momentLabel(s)}</span>${button('take-once', icon('Gamepad2', 18) + 'この打席を操作') + button('appear', icon('Zap', 16) + '出番を選ぶ')}</div>
 <div class="recentPlay">${last ?? '指示を選ぶと試合が始まります。'}</div>
 <div class="signs">${tactics(s)
   .map((t) =>
     button(
       'tactic-' + t.id,
       '<b>' +
         t.label +
         '</b><small>' +
         (t.disabled ?? (t.id === 'relief' && s.teams[0].reserves ? '救援投手を選択' : t.detail)) +
         '</small>',
       '',
       !!t.disabled,
     ),
   )
   .join('')}</div>
 <div class="benchActions">${button('sim-half', '攻守交代まで', 'go')}${button('sim-game', '試合終了まで', 'go')}</div>
 </section>
 <section class="paper logs">${title('ListOrdered', '試合経過', 'log', '全打席')}
 <div class="scrollTable">${lines(s)}</div>
 <div class="call" aria-live="polite">${last ?? '指示を選ぶと試合が始まります。'}</div>
 ${g.log
   .slice(-6, -1)
   .reverse()
   .map((t) => '<div class="history">' + t + '</div>')
   .join('')}
 </section></div>`;
}

function finishSummary(s: Season, o: Office) {
  const rank = leagueTable(s).findIndex((t) => t.id === 0) + 1;
  const { star, ace } = leaders(s.teams[0]);
  const action = readyForMarket(o, s)
    ? `<p>次はドラフトとFA交渉です。来季の年俸のうち3億円を超えた分と、新しい選手の契約金を支払います。更新費用が足りない場合は契約満了の選手が出ます。</p>
 ${button('market', 'オフシーズンへ' + icon('ChevronRight'), 'primary full')}
 ${button('reviewWinter', '編成を任せて来季へ' + icon('ChevronRight'), 'row')}`
    : `<p>${rank === 1 ? '優勝のアドバンテージ1勝を持ち、CSファイナルから出場します。' : rank <= 3 ? 'クライマックスシリーズ進出！ ファーストステージから日本一に挑みます。' : '今季はCS圏外です。両リーグの短期決戦を見届けましょう。'}</p>${button('playoffs', 'ポストシーズンへ' + icon('ChevronRight'), 'primary full')}`;
  return `<div class="final"><h3>${rank === 1 ? 'リーグ優勝！' : 'リーグ第' + rank + '位'}</h3>${record(s.teams[0])}</div>
 <p>チーム最多打点　${star.name}　${star.rbi}打点<br>チーム最多奪三振　${ace.name}　${ace.k}奪三振<br>順位報奨金　${money(o.bonus)}<br>スポンサー報酬　${money(o.reward ?? 0)}<br>契約更改前の資金　${money(o.funds)}</p>
 ${o.post ? '<p>交流戦優勝　' + interleagueTable(s)[0].name + (o.post.champion !== undefined ? '<br>日本一　' + s.teams[o.post.champion].name : '') + '</p>' : ''}
 ${action}
 <h4>個人タイトル</h4>${honors(s)
   .map((line) => '<div class="log">' + line + '</div>')
   .join('')}`;
}
function showDate(s: Season, day: number) {
  const f = s.schedule[day][0],
    report = reportAt(s, day);
  const topic = '<div class="final">' + score(s, f) + '</div>';
  if (f.runs) {
    const gate = report?.gate;
    const earnings = gate
      ? '<p>試合収入　' +
        money(gate.income) +
        (gate.spectators ? '　観客動員　' + format(gate.spectators) + '人' : '') +
        '</p>'
      : '';
    const sheet = report
      ? lines({
          ...s,
          day,
          game: {
            ...s.game,
            over: true,
            lines: report.lines,
            runs: report.runs,
            hits: report.hits,
          },
        })
      : '';
    page(
      f.date + (f.interleague ? '　交流戦' : '') + '　第' + (day + 1) + '戦',
      topic +
        turningPoint(s, f) +
        sheet +
        handsLine(f.handsOn) +
        (report ? '<p>試合後の順位　' + report.rank + '位</p>' : '') +
        (f.pitching?.win
          ? '<p>勝利　' +
            f.pitching.win +
            '　／　敗戦　' +
            f.pitching.loss +
            (f.pitching.save ? '<br>セーブ　' + f.pitching.save : '') +
            (f.pitching.holds.length ? '<br>ホールド　' + f.pitching.holds.join('、') : '') +
            '</p>'
          : '') +
        earnings +
        (report?.notices?.length
          ? '<h4>選手の動き</h4><p>' + report.notices.join('<br>') + '</p>'
          : '') +
        '<h4>他球場の結果</h4>' +
        s.schedule[day]
          .slice(1)
          .map((x) => '<p>' + score(s, x) + '</p>')
          .join(''),
    );
  } else {
    const count = day - s.day + 1;
    page(
      f.date + (f.interleague ? '　交流戦' : '') + '　第' + (day + 1) + '戦',
      topic +
        '<p>' +
        stadium(s.teams[f.home]) +
        '　' +
        (f.home === 0 ? 'ホーム' : 'ビジター') +
        '</p>' +
        (count > 1
          ? button(
              'skip-' + (count - 1),
              'この試合の直前まで　' + (count - 1) + '試合進める',
              'row',
            ) +
            button(
              'datePlay-' + day,
              icon('Gamepad2', 18) + (count - 1) + '試合進めてこの試合を自操作',
              'row profilePlay',
            )
          : button('bench', '監督采配', 'row') +
            button('play', '自操作', 'row') +
            button('appear', icon('Zap', 18) + '出番を選ぶ', 'row profilePlay')) +
        button('skip-' + count, 'この試合を含めて ' + count + '試合進める', 'primary full'),
    );
  }
}
function recap(s: Season, start: number, end: number) {
  if (start === end) return showDate(s, start);
  page(
    '試合結果　第' + (start + 1) + '〜' + (end + 1) + '戦',
    s.schedule
      .slice(start, end + 1)
      .map(([f], i) =>
        button(
          'date-' + (start + i),
          resultTag(resultLabel(f)) + compact(f) + '　' + score(s, f) + icon('ChevronRight', 16),
          'row',
        ),
      )
      .join(''),
  );
}

// UI-only state never changes a saved pitch, lineup or standing.
export class Desk {
  personnel = new Personnel();
  winter = new Winter();
  choice = 0;
  league?: number;
  homeLeague?: number;
  category = 1;
  month = 0;
  offset = 0;
  selected = -1;
  from = -1;
  reset() {
    this.league = this.homeLeague = undefined;
    this.month = this.offset = 0;
    this.personnel = new Personnel();
    this.winter = new Winter();
    this.from = this.selected = -1;
  }
  draw(save: Save, screen: Screen) {
    const { season: s, office: o } = save;
    let body: string;
    switch (screen) {
      case 'choose':
        body = chooser(this.choice, !!save.picking);
        break;
      case 'playoffs':
        body = postBoard(s, o.post!);
        break;
      case 'market':
        body = this.winter.draw(o.plan!, s);
        break;
      case 'front':
        body = finances(s, o);
        break;
      case 'roster':
        body = s.teams[0].reserves
          ? this.personnel.draw(s, this.selected)
          : roster(s, this.selected);
        break;
      case 'records':
        body = records(s, o, this.category, this.league);
        break;
      case 'calendar':
        body =
          (this.from >= 0 ? latest(s, this.from) : '') +
          calendar(s, o, this.month || monthOf(s.schedule[s.day][0]));
        break;
      case 'bench':
        body = bench(s);
        break;
      case 'home':
        body =
          '<div class="homeGrid">' +
          matchup(s, o) +
          ranks(s, false, this.homeLeague) +
          '</div>' +
          latest(s, this.from) +
          headlines(s, o) +
          (o.post ? '' : fixtures(s, this.offset)) +
          notes(save);
        break;
      case 'play':
        return;
    }
    select('#office').innerHTML =
      '<div class="contents">' +
      (screen === 'bench' || screen === 'choose' ? '' : intro(s, o)) +
      body +
      '</div>';
  }
  handle(name: string, save: Save) {
    const { season: s, office: o } = save;
    const [cmd, a, b] = name.split('-');
    const key = a as Project;
    const n = Number(a);
    if (cmd === 'unit') this.selected = -1;
    if (this.personnel.handle(cmd, a, b, save) || this.winter.handle(cmd, a, b, s, o)) return true;
    switch (cmd) {
      case 'pickClub':
        this.choice = n;
        return true;
      case 'watch':
        this.homeLeague = n;
        return true;
      case 'league':
        this.league = n;
        return true;
      case 'postScore':
        postScore(s, o.post!, n, +b);
        return true;
      case 'pricing':
        setPrice(o, s, n);
        return true;
      case 'partner':
        page(
          sponsors[n].name,
          '<p>今季はこの1社と契約します。契約後は変更できません。目標未達の場合は報酬がありません。</p><div class="sponsorDetail">' +
            objective(o, s.teams[0], n) +
            '</div>' +
            button('accept-' + n, '契約する', 'primary full'),
        );
        return true;
      case 'accept':
        chooseSponsor(o, s, n);
        modal.close();
        return true;
      case 'board':
        this.category = n;
        return true;
      case 'date':
        showDate(s, n);
        return true;
      case 'month':
        this.month = n;
        return true;
      case 'recap':
        recap(s, n, Number(b));
        return true;
      case 'nextweek':
      case 'prevweek': {
        const last = s.schedule.length - 7;
        const anchor = Math.min(s.day + this.offset, last);
        this.offset = Math.max(0, Math.min(anchor + (cmd === 'nextweek' ? 7 : -7), last)) - s.day;
        return true;
      }
      case 'skipmenu': {
        const left = s.schedule.length - s.day;
        const il = s.schedule.findIndex(([f]) => f.interleague);
        const until = il - s.day;
        const end = until + s.schedule.filter(([f]) => f.interleague).length;
        const jump =
          il < 0
            ? ''
            : until > 0
              ? button(
                  'skip-' + until,
                  '交流戦の開幕直前まで　' + until + '試合' + icon('ChevronRight', 18),
                  'row',
                )
              : end > 0
                ? button(
                    'skip-' + end,
                    '交流戦終了まで　' + end + '試合' + icon('ChevronRight', 18),
                    'row',
                  )
                : '';
        page(
          'まとめて進める',
          '<p>打順と先発ローテーションに沿って自動で試合を進めます。</p>' +
            [3, 6, 10, 30]
              .filter((i) => i < left)
              .map((i) =>
                button(
                  'skip-' + i,
                  i +
                    '試合進める　' +
                    s.schedule[s.day + i - 1][0].date +
                    'まで' +
                    icon('ChevronRight', 18),
                  'row',
                ),
              )
              .join('') +
            jump +
            button('calendar', '日程から指定' + icon('CalendarDays', 18), 'row') +
            button('skip-' + left, '公式戦終了まで　残り' + left + '試合', 'primary full'),
        );
        return true;
      }
      case 'skip': {
        const list = skip(o, s, n);
        this.from = list[0]?.day ?? -1;
        this.offset = 0;
        this.month = monthOf(s.schedule[s.day][0]);
        modal.close();
        if (finished(s)) page(o.year + '年　シーズン総括', finishSummary(s, o));
        return true;
      }
      case 'fund':
        page(
          projects[key].title,
          '<p>' +
            projects[key].desc +
            (key === 'seats'
              ? 'が毎試合3,000人増え、翌年も引き継がれます。'
              : 'を今季終了まで2上げます。') +
            '</p><p>球団資金　' +
            money(o.funds) +
            ' → ' +
            money(o.funds - price(o, key)) +
            '</p>' +
            button('buy-' + a, money(price(o, key)) + 'で実行', 'primary full'),
        );
        return true;
      case 'buy':
        fund(o, s, key);
        modal.close();
        return true;
      case 'year':
        page(o.year + '年　シーズン総括', finishSummary(s, o));
        return true;
      case 'book': {
        const book = o.books[n];
        page(
          book.year + '年　シーズン記録',
          (book.champion !== undefined
            ? '<div class="final">日本一　' +
              s.teams[book.champion].name +
              '</div><p>交流戦優勝　' +
              s.teams[book.exchange!].name +
              '</p>'
            : '') +
            book.standings
              .map(
                (r) =>
                  (r.rank === 1 && book.standings.length === 12
                    ? '<h4>' + leagueName(s.teams[r.team].league) + '</h4>'
                    : '') +
                  '<div class="log">' +
                  r.rank +
                  '位　' +
                  s.teams[r.team].city +
                  '　' +
                  r.wins +
                  '勝 ' +
                  r.losses +
                  '敗 ' +
                  r.draws +
                  '分</div>',
              )
              .join('') +
            (book.playoff ? archivePost(s, book.playoff) : '') +
            '<h4>' +
            s.teams[0].name +
            '</h4><p>' +
            book.star +
            '<br>' +
            book.ace +
            '</p><p>観客動員　' +
            format(book.spectators) +
            '人<br>繰越資金　' +
            money(book.funds) +
            '</p>' +
            (book.winter
              ? '<h4>オフシーズン</h4><p>来季の年俸　' +
                money(book.winter.payroll) +
                '<br>契約金　' +
                money(book.winter.bonus) +
                '<br>球団の支払い　' +
                money(book.winter.cost) +
                '</p>'
              : '') +
            (book.moves
              ? movementRows(
                  s.teams,
                  book.moves.filter((x) => !x.team),
                )
              : '') +
            (book.awards
              ? '<h4>個人タイトル</h4>' +
                book.awards.map((line) => '<div class="log">' + line + '</div>').join('')
              : '') +
            (book.roster?.length
              ? '<h4>' +
                s.teams[0].city +
                'の選手成績</h4>' +
                book.roster
                  .map(
                    (p) =>
                      '<div class="log">' +
                      p.name +
                      '　' +
                      p.age +
                      '歳　' +
                      money(p.salary) +
                      '<br>' +
                      p.line +
                      '</div>',
                  )
                  .join('')
              : ''),
        );
        return true;
      }
      default:
        return false;
    }
  }
}
