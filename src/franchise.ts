import { leagueSchedule } from './league';
import { type Team } from './engine';
import { makeLeagueTeams } from './data/clubs';
import { icon, portrait } from './art';
import { button } from './widgets';
import { stadiums } from './hud';
export const leagueName = (n?: number) =>
  n === 0 ? 'セ・リーグ' : n === 1 ? 'パ・リーグ' : n === 2 ? '交流戦' : 'リーグ';
export const stadium = (t: Team) => stadiums[t.clubId ?? t.id];
export const heroLogo = (t: Team) => {
  const id = t.clubId ?? t.id;
  const shape = [
    'M0 19h79l-4 7H6zm10 11h63l-4 7H17zm12 11h42l-5 7H28z',
    'M1 10l76 8-7 9H21zm19 17l49 4-6 7H31zm10 13h35l-9 7H41z',
    'M19 9h63L77 51 45 73 14 51Z',
    'M20 6l21 12h18L80 6 87 39 50 75 13 39Z',
    'M12 8h75L75 61 50 75 19 61Z',
    'M52 0H85L60 28H84L23 78 40 42H16Z',
    'M0 32 20 37 10 30 7 49 50 76 93 49 90 30 80 37 100 32 93 55 50 80 7 55Z',
    'M1 35 45 0 96 20 88 52 45 78 3 53 41 45Z',
    'M6 9 29 21 50 0 71 21 94 9 80 54 50 78 20 54Z',
    'M0 5 50 19 100 5 92 28 75 40 89 37 79 51 50 76 21 51 11 37 25 40 8 28Z',
    'M0 34Q13 9 45 23T98 19Q84 66 48 70T0 34Z',
    'M8 10H92L82 22H96L54 77 8 40Z',
  ][id];
  const primary = ['#007ee9', '#ed3049', '#ed6b15', '#6e48cd', '#008f80', '#de9b05'][id] ?? t.color;
  return `<svg viewBox="-5 -7 110 93" aria-hidden="true" class="crest">
 <g stroke-linejoin="round" fill="${primary}" stroke="#fff" stroke-width="4"><path d="${shape}"/>
 ${id < 2 ? '<path d="' + shape + '" transform="translate(100 0) scale(-1 1)"/>' : ''}
 <path d="M50 7L82 20 77 52 50 72 23 52 18 20Z" fill="#0c2348" stroke-width="3"/>
 <path d="M50 12L77 23 72 50 50 66 28 50 23 23Z" stroke="${primary}" fill="none" stroke-width="2.5"/>
 <g transform="skewX(-10)" stroke="#071a3b" stroke-width="4" style="paint-order:stroke"><text x="55" y="54" fill="white" font-size="57" text-anchor="middle" font-family="Barlow Condensed" font-weight="800">${t.logo}</text></g>
 <path d="M50 57l1.5 3.2 3.5.1-2.7 2.1.9 3.4-3.2-2-3.2 2 .9-3.4-2.7-2.1 3.5-.1Z" fill="#ffd54c" stroke="none"/></g></svg>`;
};

const clubs = makeLeagueTeams();
const opening = leagueSchedule(clubs, 2026)[0];
export function chooser(choice: number, fresh: boolean) {
  const t = clubs[choice];
  const game = opening.find((f) => f.away === choice || f.home === choice)!;
  const visiting = game.away === choice;
  const opponent = clubs[visiting ? game.home : game.away];
  const slugger = [...t.batters].sort((a, b) => b.power - a.power)[0],
    ace = t.pitchers[0];
  const member = (p: typeof ace, arm: boolean) =>
    `<div>${portrait(true, arm, p.number, choice)}<span><small>${arm ? 'エース' : '主砲'}　#${p.number}</small><b>${p.name}</b>${arm ? p.velocity + ' km/h' : 'パワー ' + p.power}</span></div>`;
  const league = (
    n: number,
  ) => `<section class="clubChoices paper"><h2><i>${n ? 'P' : 'C'}</i>${leagueName(n)}<small>${n ? 'PACIFIC' : 'CENTRAL'}</small></h2>
  ${clubs
    .filter((c) => c.league === n)
    .map(
      (c) =>
        `<button style="--club:${c.color}" data-action="pickClub-${c.id}" aria-pressed="${c === t}">${heroLogo(c)}<span>${c.city}<b>${c.name.slice(c.city.length)}</b></span>${icon(c === t ? 'Check' : 'ChevronRight', 18)}</button>`,
    )
    .join('')}</section>`;
  return `<div class="pickTitle"><div><h1>オーナーになる球団を選択</h1><p>12球団・2リーグ制　年間143試合を戦い、日本一へ。</p></div>
  ${fresh ? `<div class="playStyles"><span>${icon('FastForward', 18)}自動進行</span><span>${icon('ClipboardList', 18)}監督采配</span><span>${icon('Gamepad2', 18)}自操作</span></div>` : button('home', icon('ChevronLeft', 16) + '現在のシーズンに戻る', 'go')}</div>
  <div class="pickGrid">${league(0)}${league(1)}
  <section class="signClub" style="--club:${t.color}"><div class="pickHero"><div class="pickYear">2026 <span>SEASON</span></div>${heroLogo(t)}<div><small>${leagueName(t.league)}</small><h2>${t.name}</h2><span>${icon('MapPin', 16)}${stadium(t)}</span></div></div>
  <div class="openingMatch"><span>開幕戦</span> ${game.date}　vs ${opponent.city}　${visiting ? 'ビジター' : 'ホーム'}</div>
  <div class="clubStars">${member(slugger, false)}${member(ace, true)}</div>
  ${button('startClub', 'この球団で始める' + icon('ChevronRight'), 'go yellow')}</section></div>`;
}
