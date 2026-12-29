import { icon, portrait } from './art';
import { current, type Fixture, type HandsOn, type Game, type Season, type Team } from './engine';
import { heroLogo, leagueName, stadium } from './franchise';
import { gameLabel } from './hud';
import type { Save } from './panels';
import { leagueTable, reportAt } from './pennant';
import { currentSeries, finishPostGame } from './postseason';
import { button, mark } from './widgets';
import './finalScore.css';

export function handsLine(h?: HandsOn) {
  if (!h) return '';
  const totals = [
    h.batting ? h.hits + '安打 ' + h.rbi + '打点' : '',
    h.pitching ? h.strikeouts + '奪三振' : '',
  ].filter(Boolean);
  return `<div class="handsLine">${icon('Gamepad2', 18)}自操作 ${h.pitches}球<span>${totals.join('　')}</span></div>`;
}

export function turningPoint(s: Season, f: Fixture) {
  const play = f.keyPlay;
  if (!play) return '';
  const { inning, top, number, name, label, runs, call } = play;
  const team = s.teams[top ? f.away : f.home];
  return `<section class="boxMoment" style="--club:${team.color}">
      ${portrait(team.id === 0, false, number, team.clubId ?? team.id)}
      <div><small>${inning}回${top ? '表' : '裏'}　${team.city}　<strong>${call}</strong></small>
        <div><b>${name}</b> ${label}</div></div>
      <strong>＋${runs}点</strong>
    </section>`;
}

function stakes({ season: s, office: o }: Save) {
  const t = s.teams[0];
  if (s.postseason) {
    if (o.post?.live !== s) return '';
    // The save commits this game when leaving the result. Preview on a copy
    // to show advancement now, including the CS advantage and draw rules.
    const preview = structuredClone(o.post);
    const series = currentSeries(preview);
    if (!series || !finishPostGame(preview)) return '';
    const us = series.high === 0 ? 0 : 1;
    const draws = series.games.filter((g) => g.runs[0] === g.runs[1]).length;
    const status =
      series.winner === undefined
        ? 'シリーズ成績'
        : series.winner !== 0
          ? series.stage === 'japan'
            ? '準優勝'
            : '敗退'
          : series.stage === 'japan'
            ? '日本一！'
            : series.stage === 'first'
              ? 'ファイナル進出'
              : '日本シリーズ進出';
    return `<b>${status}</b><span>${series.wins[us]}勝 ${series.wins[1 - us]}敗 ${draws}分${series.stage === 'final' ? '（1位に1勝）' : ''}</span>`;
  }
  const last = s.day === s.schedule.length - 1;
  const report = reportAt(s, s.day);
  const rank = report?.rank ?? leagueTable(s).findIndex((team) => team.id === 0) + 1;
  const prev = s.day && report && report.beforeRank !== rank ? report.beforeRank + '位 → ' : '';
  const place =
    last && rank === 1
      ? '優勝！'
      : prev + rank + '位' + (last && rank <= 3 && o.post ? '　CS進出' : '');
  return `<b>${leagueName(t.league)}${last && rank !== 1 ? ' 最終' : ''}　${place}</b><span>${t.wins}勝 ${t.losses}敗 ${t.draws}分</span>`;
}

function controls(g: Game) {
  const live = g.handsOn;
  if (!live?.pitches) return '';
  return `<div class="boxControl"><b>${icon('Gamepad2', 18)}自操作</b><div>
  ${live.batting ? `<span>打撃 ${live.batting}球　${live.hits}安打 ${live.rbi}打点</span>` : ''}
  ${live.pitching ? `<span>投球 ${live.pitching}球　${live.strikeouts}奪三振</span>` : ''}
  </div></div>`;
}

function otherGames(s: Season) {
  const other = s.schedule[s.day].slice(1).filter((f) => f.runs);
  return other.length
    ? `<details class="boxOther"><summary>他球場の結果　${other.length}試合${icon('ChevronDown', 15)}</summary>
  ${other.map((f) => `<div>${mark(s.teams[f.away])}${s.teams[f.away].city} <b>${f.runs!.join(' − ')}</b> ${s.teams[f.home].city}${mark(s.teams[f.home])}</div>`).join('')}</details>`
    : '';
}

export function finalScore(save: Save, lines: string, note = '') {
  const s = save.season,
    g = s.game,
    f = s.schedule[s.day][0],
    d = f.pitching;
  const { away, home } = current(s);
  const diff = (g.runs[0] - g.runs[1]) * (away.id === 0 ? 1 : -1);
  const result = diff > 0 ? '勝利！' : diff < 0 ? '敗戦' : '引き分け';
  const crest = (t: Team) => `<div class="boxClub">${heroLogo(t)}<b>${t.name}</b></div>`;
  const score = (i: number) =>
    `<b class="${g.runs[i] > g.runs[1 - i] ? 'leading' : ''}">${g.runs[i]}</b>`;
  const pitchers = d?.win
    ? `<div class="boxPitch"><span><i>勝</i>${d.win}</span>${d.loss ? '<span><i>敗</i>' + d.loss + '</span>' : ''}${d.save ? '<span><i>S</i>' + d.save + '</span>' : ''}</div>`
    : '';
  const label = gameLabel(s) + (s.postseason ? '' : '第' + (s.day + 1) + '戦　');
  const next = s.postseason
    ? 'ポストシーズンに戻る'
    : s.day === s.schedule.length - 1
      ? 'シーズン総括へ'
      : 'ペナントに戻る';
  return {
    heading: label + '試合終了',
    content: `<article class="boxFinal">
    <section class="boxBanner" style="--away:${away.color};--home:${home.color}">
     ${crest(away)}
     <div class="boxOutcome"><strong>${result}</strong><div role="img" aria-label="${away.city} ${g.runs[0]}対${g.runs[1]} ${home.city}">${score(0)}<i></i>${score(1)}</div><small>${g.inning > 9 ? '延長' + g.inning + '回' : f.date}</small></div>
     ${crest(home)}
    </section>
    <div class="boxStanding">${stakes(save)}</div>
    <div class="boxBody">${note ? `<p class="boxNote">${note}</p>` : ''}
      ${turningPoint(s, f)}
      ${controls(g)}
      <div class="scrollTable">${lines}</div>
      ${pitchers}
      <div class="boxBottom"><span>${icon('MapPin', 14)}${stadium(home)}</span>${otherGames(s)}</div>
    </div>
    <footer>${button('log', icon('ListOrdered', 18) + '試合記録')}${button(s.postseason ? 'playoffs' : 'home', next + icon('ChevronRight', 18), 'primary')}</footer>
    </article>`,
  };
}
