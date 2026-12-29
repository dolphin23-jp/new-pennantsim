import { type Team, type Season } from './engine';
import {
  autoMarket,
  finances,
  openMarket,
  pass,
  projected,
  sign,
  signingFee,
  targets,
  type Market,
  type Move,
} from './market';
import { icon } from './art';
import { title, money, button, mark } from './widgets';
import { modal, page } from './panels';
import { type Office } from './office';
import { allPlayers } from './ledger';
import { bars, ratingChip } from './personnel';
import { overall, isPitcher } from './academy';
import { readyForMarket } from './office';

// Scouting reports show a player's preferred field position.
const fieldSpots: Record<string, [number, number]> = {
  投手: [30, 36],
  捕手: [30, 51],
  一塁手: [46, 35],
  二塁手: [38, 23],
  遊撃手: [22, 23],
  三塁手: [14, 35],
  左翼手: [14, 17],
  中堅手: [30, 10],
  右翼手: [46, 17],
  指名打者: [21, 50],
};
function scoutField(position: string) {
  const [x, y] = fieldSpots[position] ?? [30, 45];
  return `<svg class="scoutField" viewBox="0 0 60 60" aria-hidden="true">
 <rect width="60" height="60" rx="10" fill="#0b3155"/>
 <path d="M30 51L4 21Q30 -9 56 21Z" fill="#0d866e" stroke="#bce8dc" stroke-width="1.5"/>
 <path d="M17 36L30 24L43 36L30 49Z" fill="#168666" stroke="#e7b778" stroke-width="4"/>
 <path d="M17 36L30 24L43 36L30 49Z" fill="none" stroke="#fff8e8"/>
 <circle cx="${x}" cy="${y}" r="5" fill="#ffdb30" stroke="white" stroke-width="2"/></svg>`;
}
export function movementRows(teams: Team[], list: Move[]) {
  return list
    .map(
      (x) =>
        `<div class="moveRow ${x.team === 0 ? 'skyMove' : ''}"><b>${mark(teams[x.team])} ${teams[x.team].city}</b><span>${x.kind}</span><strong>${x.in ?? '—'}</strong><small>${x.out ? '退団　' + x.out : ''}</small></div>`,
    )
    .join('');
}
function receipt(m: Market) {
  const f = finances(m);
  return `<div class="receipt"><div><span>球団資金</span><b>${money(m.funds)}</b></div>
 <div><span>来季の年俸総額</span><b>− ${money(f.payroll)}</b></div>
 <div><span>親会社の年俸補助</span><b>＋ ${money(f.subsidy)}</b></div>
 <div><span>新加入の契約金</span><b>− ${money(f.bonus)}</b></div>
 <div><span>来季の残高</span><b>${money(f.remaining)}</b></div></div>`;
}
function finalCheck(m: Market) {
  const copy = structuredClone(m);
  autoMarket(copy);
  const changes = copy.moves.filter((x) => !x.team);
  page(
    copy.year + 1 + '年の開幕へ',
    `<p>${m.round < 3 ? '残ったドラフト指名は球団に任せます。' : ''}${m.fa.length ? '追加のFA契約は行いません。' : ''}以下の編成で開幕すると、今季の日程と個々の試合記録は終了します。</p>
 <h4>${m.teams[0].city}の入退団</h4>${changes.map((x) => '<div class="log">' + x.kind + '　' + (x.in ?? '') + (x.out ? '　／　退団 ' + x.out : '') + '</div>').join('') || '<p>変更なし</p>'}
 ${receipt(copy)}${button('continue-year', 'この編成で開幕する' + icon('ChevronRight'), 'primary full')}${button('close', '戻る', 'row')}`,
  );
}
const group = (m: Market) => (m.round === 3 ? m.fa : m.draft);
function contract(m: Market, i: number, j: number) {
  const p = group(m)[i],
    out = targets(m, p)[j];
  if (!out) return;
  const f = projected(m, p.pro!.id, out.pro!.id);
  if (!f) return;
  const delta = overall(p) - overall(out);
  page(
    m.round === 3 ? 'FA契約の確認' : '第' + m.round + '巡の指名確認',
    `
 <div class="contract"><b>${out.name}<small>${out.pro!.age}歳　総合 ${overall(out)}</small></b>${icon('ChevronRight')}<b>${p.name}<small>${p.pro!.age}歳　総合 ${overall(p)}</small></b></div>
 <p>${out.name}との契約を終了し、背番号${out.number}の枠に${p.name}を迎えます。総合評価は${delta > 0 ? '＋' : ''}${delta}、潜在力は${out.pro!.ceiling}から${p.pro!.ceiling}になります。確定した交代は取り消せません。</p>
 <h4>契約後の見込み</h4><p>新選手の年俸　${money(p.pro!.salary)}<br>今回の契約金　${money(signingFee(p))}<br>来季の年俸総額　${money(f.payroll)}<br>残高　${money(f.remaining)}</p>
 ${button('hire-' + i + '-' + j, '契約を確定する', 'primary full', f.remaining < 0)}${button('offer-' + i, '交代選手を選び直す', 'row')}`,
  );
}
function offer(m: Market, i: number) {
  const p = group(m)[i];
  if (!p) return;
  const t = m.teams[0];
  page(
    p.name + '　' + p.position,
    `<p>${p.pro!.age}歳　総合 ${overall(p)}　潜在力 ${p.pro!.ceiling}<br>年俸 ${money(p.pro!.salary)}　契約金 ${money(signingFee(p))}</p>${bars(p)}
 <h4>契約を終了する選手を選択</h4>
 <p>野手13・投手9人の枠内で、退団選手の役割を引き継ぎます。右端は交代後に残る球団資金です。次の画面で契約を確定します。</p>
 ${targets(m, p)
   .map((out, j) => {
     const f = projected(m, p.pro!.id, out.pro!.id)!;
     const role = t.reserves!.includes(out)
       ? '控え'
       : isPitcher(out)
         ? t.pitchers.indexOf(out) < 6
           ? '先発'
           : '救援'
         : out.position;
     return button(
       'deal-' + i + '-' + j,
       '<span>' +
         out.name +
         '　' +
         role +
         '<small>' +
         out.pro!.age +
         '歳　総合 ' +
         overall(out) +
         '　潜在 ' +
         out.pro!.ceiling +
         '　年俸 ' +
         money(out.pro!.salary) +
         '</small></span><b>' +
         (f.remaining < 0 ? '資金不足' : money(f.remaining)) +
         '</b>',
       'row outgoing',
       f.remaining < 0,
     );
   })
   .join('')}`,
  );
}
function progress(m: Market) {
  const end = m.round === 3 && !m.fa.length;
  const label = end ? '編成完了' : m.round === 3 ? 'FA交渉' : '新人ドラフト　第' + m.round + '巡';
  return `<section class="winterBanner"><div><small>${m.year} OFFSEASON</small><h2>${label}</h2><p>${end ? '新戦力の加入と来季の予算を確認しましょう。' : m.round === 3 ? 'FA補強は1人まで。契約せずに開幕することもできます。' : '今季の下位球団から順に指名します。' + m.teams[0].city + 'は' + (m.order.indexOf(0) + 1) + '番目です。'}</p></div>
 <div class="orderRow">${m.order.map((id, i) => '<span class="' + (id === 0 ? 'onPick' : '') + '"><small>' + (i + 1) + '</small>' + mark(m.teams[id]) + m.teams[id].city + '</span>').join('')}</div></section>`;
}
export class Winter {
  filter = 0;
  draw(m: Market, s: Season) {
    const phase = m.round < 3 ? '指名候補' : 'FA候補';
    const candidates = group(m);
    const staff = allPlayers(s.teams[0]);
    const development = allPlayers(m.teams[0])
      .flatMap((p) => {
        const prev = staff.find((old) => old.pro?.id === p.pro!.id);
        return prev ? [{ p, change: overall(p) - overall(prev), old: overall(prev) }] : [];
      })
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    const selected = m.moves.filter((x) => x.team === 0);
    const upcoming = m.moves.filter(
      (x) => x.team !== 0 && x.kind !== '引退' && x.kind !== '契約満了',
    );
    return (
      progress(m) +
      `<div class="winterGrid">
 <div class="draftList">
 ${
   candidates.length
     ? `<section class="paper">
 <div class="strip"><h2>${icon('ListChecks')}${phase}　${candidates.length}人</h2>
 <div class="segments">${['全員', '野手', '投手'].map((label, i) => button('pool-' + i, label, i === this.filter ? 'active' : '')).join('')}</div></div>
 <p>選手を選んで、今のメンバーと契約条件を比較できます。</p>
 <div class="talentGrid">${
   candidates
     .map((p, i) => {
       const pro = p.pro!;
       if (this.filter && this.filter !== (isPitcher(p) ? 2 : 1)) return '';
       return button(
         'offer-' + i,
         `<span class="scoutHead">${scoutField(p.position)}<span><small>${p.position}　${pro.age}歳</small><b>${p.name}</b></span><span class="scoutPotential">潜在<strong>${pro.ceiling}</strong></span></span>
 <span class="scoutRates">${ratingChip(p)}${isPitcher(p) ? p.velocity + ' km/h　制球 ' + p.control : 'ミート ' + p.contact + '　パワー ' + p.power + '　走力 ' + p.speed}</span>
 <span class="scoutCost">年俸 ${money(pro.salary)}　契約金 ${money(signingFee(p))}${icon('ChevronRight', 14)}</span>`,
         'prospect',
       );
     })
     .join('') || '<p>この区分の候補は残っていません。</p>'
 }</div></section>`
     : ''
 }
 <section class="paper">${title('TrendingUp', '来季の能力変化')}<p>来季も在籍する選手の総合評価です。コーチによる今季限定の強化分は含みません。</p>
 <div class="growthGrid">${development.map(({ p, change, old }) => '<div><span>' + p.name + '</span>' + old + ' → ' + overall(p) + ' <b class="' + (change < 0 ? 'hurt' : 'up') + '">' + (change > 0 ? '＋' : '') + change + '</b></div>').join('')}</div></section></div>
 <div class="draftSide"><section class="paper">${title('Wallet', '契約と予算')}${receipt(m)}
 <p>親会社が年俸のうち最大3億円を負担します。残りの年俸と契約金は球団負担です。</p>
 <div class="winterActs">${m.round < 3 ? button('delegate', '残りの指名を任せる', 'go yellow') + button('passAsk', 'この巡を見送る', 'minor') : ''}
 ${button('reviewWinter', m.round < 3 ? '編成を任せて開幕へ' : '来季の編成を確認する', m.round < 3 ? 'minor' : 'go yellow')}</div></section>
 <section class="paper">${title('Handshake', m.teams[0].city + 'の入退団')}${selected.length ? movementRows(m.teams, selected) : '<p>入退団の発表はありません。</p>'}</section>
 <section class="paper">${title('ListOrdered', '他球団の指名・契約')}${upcoming.length ? movementRows(m.teams, upcoming.slice().reverse()) : '<p>他球団の指名前です。</p>'}</section></div></div>`
    );
  }
  handle(cmd: string, a: string, b: string, s: Season, o: Office) {
    if (!readyForMarket(o, s)) return false;
    if (cmd === 'reviewWinter') {
      o.plan ??= openMarket(s, o.year, o.funds);
      finalCheck(o.plan);
      return true;
    }
    const m = o.plan;
    if (!m) return false;
    switch (cmd) {
      case 'pool':
        this.filter = +a;
        return true;
      case 'offer':
        offer(m, +a);
        return true;
      case 'deal':
        contract(m, +a, +b);
        return true;
      case 'hire': {
        const p = group(m)[+a];
        const out = targets(m, p)[+b];
        if (out && sign(m, p.pro!.id, out.pro!.id)) this.done();
        return true;
      }
      case 'passAsk':
        page(
          '第' + m.round + '巡を見送りますか？',
          '<p>この巡の指名権を使わず、他球団の指名に進みます。</p>' +
            button('passPick', '見送る', 'primary full') +
            button('close', '戻る', 'row'),
        );
        return true;
      case 'passPick':
        pass(m);
        this.done();
        return true;
      case 'delegate': {
        const copy = structuredClone(m);
        autoMarket(copy);
        const moves = copy.moves.slice(m.moves.length).filter((x) => x.team === 0);
        page(
          '球団の指名案',
          '<p>今後のドラフトを球団に任せます。FA交渉はこの後に行えます。</p>' +
            moves
              .map(
                (x) =>
                  '<div class="log">' +
                  x.kind +
                  '　' +
                  (x.in ?? '') +
                  (x.out ? '　／　退団 ' + x.out : '') +
                  '</div>',
              )
              .join('') +
            receipt(copy) +
            button('delegateYes', 'この案で指名を確定', 'primary full') +
            button('close', '戻る', 'row'),
        );
        return true;
      }
      case 'delegateYes':
        autoMarket(m);
        this.done();
        return true;
      default:
        return false;
    }
  }
  private done() {
    modal.close();
    this.filter = 0;
    document.querySelector('#office')!.scrollTop = 0;
  }
}
