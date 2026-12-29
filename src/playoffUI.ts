import { handsLine, turningPoint } from './finalScore';
import { started, type Season } from './engine';
import { currentSeries, type Postseason, type Series } from './postseason';
import { heroLogo, leagueName, stadium } from './franchise';
import { mark, button, title } from './widgets';
import { icon } from './art';
import { lines, page } from './panels';

const stageName = (r: Series) =>
  r.stage === 'japan'
    ? '日本シリーズ'
    : leagueName(r.league) + ' CS ' + (r.stage === 'first' ? 'ファースト' : 'ファイナル');
const isOurs = (r: Series) => r.high === 0 || r.low === 0;
function canPlay(post: Postseason) {
  if (post.series.some((r) => isOurs(r) && r.winner !== undefined && r.winner !== 0)) return false;
  return post.leaders.includes(0) || post.series.some(isOurs);
}
function scoreStrip(s: Season, r: Series) {
  return [r.high, r.low]
    .map((id, i) => {
      const t = s.teams[id];
      return `<div class="seriesTeam ${r.winner === id ? 'qualified' : ''}">${mark(t)}${t.name}${r.winner === id ? icon('Check', 17) : ''}<b>${r.wins[i]} 勝</b></div>`;
    })
    .join('');
}
function seriesCard(s: Season, post: Postseason, round: Series['stage'], league?: number) {
  const index = post.series.findIndex((r) => r.stage === round && r.league === league);
  const r = post.series[index],
    japan = round === 'japan';
  const label = japan ? '日本シリーズ' : round === 'first' ? 'ファースト' : 'ファイナル';
  const note = japan ? '4勝先取' : round === 'first' ? '最大3試合' : '最大6試合・1位に1勝';
  const high = japan ? 'セ・リーグ代表' : s.teams[post.leaders[league!]].name;
  const low = japan ? 'パ・リーグ代表' : 'ファースト勝者';
  return `<div class="seriesCard ${r && r === currentSeries(post) ? 'upNext' : ''}"><h3>${label}<small>${note}</small></h3>
    ${r ? scoreStrip(s, r) : [high, low].map((name) => '<div class="seriesTeam waiting">' + name + '</div>').join('')}
    ${r?.games.length ? '<div class="seriesScores">' + r.games.map((g, i) => button('postScore-' + index + '-' + i, '<small>第' + (i + 1) + '戦</small>' + s.teams[g.away].logo + ' ' + g.runs.join('−') + ' ' + s.teams[g.home].logo)).join('') + '</div>' : ''}
    </div>`;
}
export function postBoard(s: Season, post: Postseason, summary = false) {
  const active = currentSeries(post);
  const live = post.live;
  let hero: string;
  if (active && live) {
    const f = live.schedule[0][0],
      g = live.game;
    const club = (id: number) => {
      const t = live.teams[id];
      return `<div class="franchise">${heroLogo(t)}<b>${t.name}</b><small>${started(live) ? '登板中' : '先発'}　${t.pitchers[t.starter].name}</small></div>`;
    };
    const own = isOurs(active);
    const wins = f.away === active.high ? active.wins : active.wins.slice().reverse();
    hero = `<div class="kickoff"><span class="stage">${stageName(active)}</span><strong>第${active.games.length + 1}戦</strong><span>${f.date}</span><span>${icon('MapPin', 15)}${stadium(s.teams[f.home])}</span></div>
    <div class="faceoff">${club(f.away)}<div class="versusMark"><em>${started(live) ? g.runs.join('−') : 'VS'}</em><span>${started(live) ? g.inning + '回' + (g.top ? '表' : '裏') : wins.join('勝 − ') + '勝'}</span></div>${club(f.home)}</div>
    <div class="postActions">${
      summary
        ? button('year-review', 'シーズン総括', 'go') +
          button('playoffs', 'ポストシーズンへ' + icon('ChevronRight', 17), 'go yellow')
        : `${button('post-game', icon('FastForward', 18) + (started(live) ? '試合終了まで' : '1試合進める'), 'go yellow')}
    ${own ? button('bench', icon('ClipboardList', 18) + '監督采配', 'go') + button('play', icon('Gamepad2', 18) + (started(live) ? '操作再開' : '自操作'), 'go directPlay') + button('appear', icon('Zap', 16) + '出番を選ぶ', 'go focusPlay') : canPlay(post) ? button('post-owner', '自球団の試合まで', 'go') : ''}
    ${active.stage !== 'japan' ? button('post-stage', 'このステージ終了まで', 'go') : ''}
    ${button('post-all', '日本一決定まで', 'go')}`
    }</div>`;
  } else {
    const winner = s.teams[post.champion!];
    hero = `<div class="champion">${heroLogo(winner)}<div><strong>${icon('Trophy', 23)}${post.year}年 日本一</strong><h2>${winner.name}</h2></div></div>
      <div class="postActions">${summary ? button('playoffs', 'ポストシーズン結果', 'go') : button('year-review', 'シーズン総括', 'go')}${button('market', 'オフシーズンへ' + icon('ChevronRight', 18), 'go yellow')}</div>`;
  }
  if (summary) return `<section class="nextGame playoffHero park">${hero}</section>`;
  return `<section class="playoffHero park">${hero}</section>
  <section class="paper bracket">${title('Trophy', 'クライマックスシリーズ・日本シリーズ')}<div class="leaguePath">${[0, 1].map((n) => `<div><h2>${leagueName(n)}</h2>${seriesCard(s, post, 'first', n)}${seriesCard(s, post, 'final', n)}</div>`).join('')}
  <div class="japanPath"><h2>日本一決定戦</h2>${seriesCard(s, post, 'japan')}<p>CSは勝数が並ぶと上位球団が進出します。ファイナルの勝数には優勝球団の1勝を含みます。各試合のスコアから詳細を確認できます。</p></div></div></section>`;
}
export function postScore(s: Season, post: Postseason, n: number, i: number) {
  const r = post.series[n],
    f = r.games[i];
  page(
    stageName(r) + '　第' + (i + 1) + '戦',
    `<div class="final">${s.teams[f.away].city}　${f.runs.join(' − ')}　${s.teams[f.home].city}</div><p>${f.date}　${stadium(s.teams[f.home])}</p><div class="scrollTable">${lines({ ...s, day: 0, schedule: [[f]], game: { ...s.game, over: true, runs: f.runs, hits: f.hits, lines: f.lines } })}</div>
   ${turningPoint(s, f)}${handsLine(f.handsOn)}${f.pitching?.win ? '<p>勝　' + f.pitching.win + '　敗　' + f.pitching.loss + (f.pitching.save ? '　S　' + f.pitching.save : '') + '</p>' : ''}`,
  );
}
export function archivePost(s: Season, series: Series[]) {
  return series.map((r) => `<h4>${stageName(r)}</h4>${scoreStrip(s, r)}`).join('');
}
