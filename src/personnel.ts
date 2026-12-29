import { type Season, type Player, type Team, started, pitchingRole } from './engine';
import {
  overall,
  training,
  focusLabels,
  promote,
  isPitcher,
  setFocus,
  type Focus,
} from './academy';
import { icon, portrait } from './art';
import { button, title, money } from './widgets';
import { innings, allPlayers, batterAverage as avg, pitcherEra as era, payroll } from './ledger';
import { modal, page, type Save } from './panels';
import type { Office } from './office';

const energy = (p: Player) => {
  const n = p.fatigue ?? 0;
  return p.injury
    ? '<strong class="hurt">離脱 ' + p.injury + '戦</strong>'
    : '<span class="restMeter ' +
        (n >= 70 ? 'danger' : n >= 50 ? 'tired' : '') +
        '"><i style="--rest:' +
        (100 - n) +
        '%"></i>' +
        (100 - n) +
        '</span>';
};
export const ratingChip = (p: Player) =>
  '<span class="ratingChip ' +
  (overall(p) >= 80 ? 'golden' : overall(p) >= 70 ? 'blue' : '') +
  '">' +
  overall(p) +
  '</span>';
const profile = (p: Player, t: Team) =>
  button(
    'person-' + p.number,
    portrait(true, isPitcher(p), p.number, t.clubId ?? t.id) +
      '<span>' +
      p.name +
      '<small>#' +
      p.number +
      '　' +
      p.pro!.age +
      '歳</small></span>',
    'profileBtn',
  );
const line = (p: Player) =>
  isPitcher(p)
    ? (p.games ?? 0) +
      '登板　' +
      innings(p.outs) +
      '回　防 ' +
      era(p) +
      '　' +
      (p.wins ?? 0) +
      '勝 ' +
      (p.losses ?? 0) +
      '敗　' +
      (p.holds ?? 0) +
      'H ' +
      (p.saves ?? 0) +
      'S　' +
      p.k +
      '奪三振'
    : (p.games ?? 0) +
      '試合　' +
      p.ab +
      '打数 ' +
      p.hits +
      '安打　打率 ' +
      avg(p) +
      '　' +
      p.hr +
      '本 ' +
      p.rbi +
      '打点　' +
      (p.sb ?? 0) +
      '盗塁';
export function bars(p: Player) {
  const values = isPitcher(p)
    ? [
        ['球速', p.velocity + ' km/h', (p.velocity - 120) * 2],
        ['制球', p.control, p.control],
      ]
    : [
        ['ミート', p.contact, p.contact],
        ['パワー', p.power, p.power],
        ['走力', p.speed, p.speed],
      ];
  return (
    '<div class="skillBars">' +
    values
      .map(
        ([key, val, n]) =>
          '<div><span>' +
          key +
          '</span><i><b style="width:' +
          n +
          '%"></b></i><strong>' +
          val +
          '</strong></div>',
      )
      .join('') +
    '</div>'
  );
}
const unit = (n: number, bonus: number) =>
  bonus ? '<b class="up">' + Math.min(99, n + bonus) + '</b>' : n;
function detail(p: Player, o: Office, lock: boolean, t: Team) {
  const pro = p.pro!;
  const past = o.books.flatMap((b) =>
    (b.roster ?? [])
      .filter((x) => x.id === pro.id)
      .map(
        (x) =>
          '<div class="log">' +
          b.year +
          '年　' +
          x.age +
          '歳　総合 ' +
          x.rating +
          '　' +
          money(x.salary) +
          '<br>' +
          x.line +
          '</div>',
      ),
  );
  page(
    '選手名鑑',
    `<div class="chapter">${portrait(true, isPitcher(p), p.number, t.clubId ?? t.id)}<div><small>#${p.number}　${p.position}　${pro.age}歳</small><h3>${p.name}</h3>年俸　${money(pro.salary)}</div></div>
 <h4>総合 ${overall(p)}　潜在力 ${pro.ceiling}　${p.injury ? '全治あと' + p.injury + '試合' : '体力 ' + (100 - (p.fatigue ?? 0))}</h4>${bars(p)}
 <p>${o.year}年　${line(p)}</p>
 ${!lock && t.batters.includes(p) ? button('take-batter-' + p.number, icon('Gamepad2', 19) + 'この選手の打席まで進めて自操作', 'row profilePlay') : ''}
 <h4>育成方針</h4>
 <div class="focusButtons">${training(p)
   .map((f) =>
     button('train-' + p.number + '-' + f, focusLabels[f], pro.focus === f ? 'active' : '', lock),
   )
   .join('')}</div>
 <p>${lock ? '今季の育成は終了しました。' : '次の年に向けて伸ばしたい能力を指定します。年齢と出場機会に応じて成長し、ベテランは重点練習で衰えを抑えられます。'}</p>
 ${past.length ? '<h4>' + t.city + 'での年度別成績</h4>' + past.join('') : ''}`,
  );
}
function batting(s: Season, selected: number) {
  const t = s.teams[0],
    locked = started(s) || s.game.over;
  const list = [...t.batters, ...t.reserves!];
  const instructions = locked
    ? '試合前に打順と先発メンバーを変更できます。'
    : selected < 0
      ? '「入替」を押して、打順を替える2人、または先発と控えを1人ずつ選択します。'
      : list[selected].name + ' と交代する選手を選んでください。同じ選手で解除できます。';
  return `<section class="paper lineup staffTable">${title('Users', 'スタメンと控え', 'records', 'リーグ成績')}
 <p>${instructions} 選手名から詳細と育成方針を確認できます。</p>
 <div class="scrollTable"><table><thead><tr><th>打順</th><th>選手</th><th>起用</th><th>守備</th><th>体力</th><th>総合</th><th>ミート</th><th>パワー</th><th>走力</th><th>打率</th><th>本</th><th>点</th><th>盗塁</th></tr></thead><tbody>
 ${list
   .map(
     (p, i) => `<tr class="${selected === i ? 'ourClub' : ''} ${i === 9 ? 'divider' : ''}">
 <td>${i < 9 ? i + 1 : '控'}</td><td>${profile(p, t)}</td><td>${button('swap-' + i, i === selected ? '選択中' : '入替', 'smallBtn', locked || !!p.injury || (i >= 9 && selected >= 9 && i !== selected))}</td>
 <td>${p.position}${t.cover?.[p.number] ? '<small class="subText">代役</small>' : ''}</td><td>${energy(p)}</td><td>${ratingChip(p)}</td><td>${unit(p.contact, s.buffs.contact)}</td><td>${unit(p.power, s.buffs.power)}</td><td>${p.speed}</td><td>${avg(p)}</td><td>${p.hr}</td><td>${p.rbi}</td><td>${p.sb ?? 0}</td></tr>`,
   )
   .join('')}</tbody></table></div>
 <p>体力は100で万全です。疲労や故障があると控えが自動で代役に入り、回復すると復帰します。手動で交代した場合はその組み合わせを優先します。青字の能力は今季の強化分を含みます。</p></section>`;
}
const hooks = [
  ['early', '早め', '短い回でも交代し、救援を厚く使う'],
  ['normal', '標準', '球数と点差を見て継投する'],
  ['late', '先発重視', '先発を引っ張り救援陣を休ませる'],
] as const;
function pitching(s: Season, selected: number) {
  const t = s.teams[0],
    lock = started(s) || s.game.over;
  return `<section class="paper">${title('ClipboardList', '自動進行の継投方針')}
 <div class="policyTiles">${hooks.map(([key, label, desc]) => button('hook-' + key, '<b>' + label + '</b><small>' + desc + '</small>', (t.hook ?? 'normal') === key ? 'chosen' : '', s.game.over)).join('')}</div></section>
 <section class="paper lineup staffTable">${title('CircleDot', '先発ローテーション・救援')}
 <p>${lock ? '役割の変更は試合前に行えます。' : selected < 0 ? '先発は6人を順に起用します。「入替」で2人選ぶと先発順や救援の役割を交換できます。' : t.pitchers[selected].name + ' と役割を入れ替える投手を選んでください。'}</p>
 <div class="scrollTable"><table><thead><tr><th>役割</th><th>投手</th><th>起用</th><th>体力</th><th>総合</th><th>最速</th><th>制球</th><th>防御率</th><th>回</th><th>勝</th><th>敗</th><th>H</th><th>S</th><th>奪三振</th></tr></thead>
 <tbody>${t.pitchers
   .map(
     (
       p,
       i,
     ) => `<tr class="${i === selected || (selected < 0 && i === t.starter) ? 'ourClub' : ''} ${i === 6 ? 'divider' : ''}"><td>${i < 6 ? '先発 ' + (i + 1) : i === 7 ? 'セットアップ' : pitchingRole(t, i)}</td><td>${profile(p, t)}</td>
 <td><div class="pitchOptions">${button('moveArm-' + i, selected === i ? '選択中' : '入替', 'smallBtn', lock)}${i === t.starter ? '<b>' + (s.game.over ? '登板済' : lock ? '登板中' : '予告先発') + '</b>' : i < 6 ? button('arm-' + i, '先発に', 'smallBtn', lock) : ''}</div></td><td>${energy(p)}</td><td>${ratingChip(p)}</td><td>${p.velocity}</td><td>${unit(p.control, s.buffs.control)}</td><td>${era(p)}</td><td>${innings(p.outs)}</td><td>${p.wins ?? 0}</td><td>${p.losses ?? 0}</td><td>${p.holds ?? 0}</td><td>${p.saves ?? 0}</td><td>${p.k}</td></tr>`,
   )
   .join('')}</tbody></table></div>
 <p>疲れた先発は自動で順番を飛ばすことがあります。監督采配では救援投手を直接選べます。Hはホールド、Sはセーブです。</p></section>`;
}
function development(s: Season) {
  const t = s.teams[0];
  const players = allPlayers(t).sort((a, b) => a.pro!.age - b.pro!.age || overall(b) - overall(a));
  return `<section class="paper">${title('GraduationCap', '個別トレーニング')}
 <p>選手ごとに育成方針を決めます。年齢と出場機会に応じてオフに能力が変化します。潜在力は成長の目安です。</p>
 <div class="development">${players
   .map(
     (
       p,
     ) => `<article><div>${profile(p, t)}<div>${p.position}<small>年俸 ${money(p.pro!.salary)}</small></div></div>
 <div class="potential">総合 ${ratingChip(p)}<i><b style="width:${p.pro!.ceiling}%"></b><b style="width:${overall(p)}%"></b></i>潜在 ${p.pro!.ceiling}</div>
 <div class="focusButtons">${training(p)
   .map((f) =>
     button(
       'focus-' + p.number + '-' + f,
       focusLabels[f],
       p.pro!.focus === f ? 'active' : '',
       s.game.over,
     ),
   )
   .join('')}</div></article>`,
   )
   .join('')}</div></section>`;
}
export class Personnel {
  tab = 0;
  arm = -1;
  draw(s: Season, selected: number) {
    const t = s.teams[0],
      all = allPlayers(t);
    return (
      `<section class="paper teamNav"><div class="segments">${['打順・控え', '投手起用', '育成'].map((v, i) => button('unit-' + i, v, this.tab === i ? 'active' : '')).join('')}</div>
 <span>${all.length}人　平均 ${(all.reduce((a, p) => a + p.pro!.age, 0) / all.length).toFixed(1)}歳　年俸 ${money(payroll(t))}</span></section>` +
      (this.tab === 0
        ? batting(s, selected)
        : this.tab === 1
          ? pitching(s, this.arm)
          : development(s))
    );
  }
  handle(cmd: string, a: string, b: string, save: Save) {
    const s = save.season,
      t = s.teams[0],
      p = allPlayers(t).find((p) => p.number === +a);
    if (!t.reserves) return false;
    switch (cmd) {
      case 'unit':
        this.tab = +a;
        this.arm = -1;
        return true;
      case 'person':
        if (p) detail(p, save.office, s.game.over, t);
        return true;
      case 'train':
      case 'focus':
        if (!s.game.over && p) {
          setFocus(p, b as Focus);
          if (cmd === 'train') modal.close();
        }
        return true;
      case 'hook':
        if (hooks.some((h) => h[0] === a) && !s.game.over) t.hook = a as Team['hook'];
        return true;
      case 'moveArm':
        if (started(s) || s.game.over || !t.pitchers[+a]) return true;
        if (this.arm < 0) this.arm = +a;
        else {
          const arms = t.pitchers;
          [arms[this.arm], arms[+a]] = [arms[+a], arms[this.arm]];
          this.arm = -1;
        }
        return true;
      default:
        return false;
    }
  }
}
export function changeLineup(s: Season, i: number, j: number) {
  return promote(s, Math.min(i, j), Math.max(i, j) - 9);
}
