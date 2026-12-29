import { current, standings, winningPercentage, type Season } from './engine';
import { icon, portrait } from './art';
import { episodes, skills } from './story';
import { pitches, select } from './hud';
export interface Save {
  season: Season;
  history: number[];
  audio: boolean;
  assist: boolean;
  slow: boolean;
  fixedCamera?: boolean;
}
export const modal = select<HTMLDialogElement>('dialog');
export function page(title: string, content: string) {
  modal.innerHTML =
    '<div class="dhead"><h2 id="title">' +
    title +
    '</h2><button aria-label="閉じる" data-action="close">' +
    icon('X', 24) +
    '</button></div><div class="dbody">' +
    content +
    '</div>';
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function row(action: string, title: string, detail = '', selected = false, disabled = false) {
  return `<button data-action="${action}" class="row ${selected ? 'picked' : ''}" ${disabled ? 'disabled' : ''}><span>${title}</span><small>${detail}</small>${icon(disabled ? 'LockKeyhole' : selected ? 'Check' : 'ChevronRight', 18)}</button>`;
}
function cta(action: string, text: string) {
  return (
    '<button class="primary full" data-action="' +
    action +
    '">' +
    text +
    icon('ChevronRight', 19) +
    '</button>'
  );
}

function lines(s: Season) {
  const { away, home } = current(s),
    g = s.game;
  const runs = (i: number) =>
    Array.from(
      { length: 9 },
      (_, j) => '<td>' + (g.lines[i][j] ?? (g.over && i === 1 ? 'X' : '–')) + '</td>',
    ).join('');
  return (
    '<table class="lines"><thead><tr><th>球団</th>' +
    Array.from({ length: 9 }, (_, i) => '<th>' + (i + 1) + '</th>').join('') +
    '<th>計</th><th>安</th></tr></thead><tbody>' +
    [away, home]
      .map(
        (t, i) =>
          '<tr><td>' +
          t.city +
          '</td>' +
          runs(i) +
          '<td class="gold">' +
          g.runs[i] +
          '</td><td>' +
          g.hits[i] +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table>'
  );
}

export function story(save: Save, id?: number) {
  const s = save.season,
    choices = save.history;
  const scenes = episodes(s, choices);
  const index = id ?? Math.min(choices.length, scenes.length - 1);
  const scene = scenes[index];
  if (!scene || s.day < scene.day || index > choices.length) return;
  const chosen = scene.choices[choices[index]];
  const ended = s.day === 9 && s.game.over;
  page(
    'ストーリー',
    `<div class="chapter">${portrait(scene.jersey !== 18, scene.jersey !== 7, scene.jersey)}
 <div><small>EPISODE 0${index + 1} / 05</small><h3>${scene.title}</h3>${scene.actor}</div></div>
 <p class="dialogue">${scene.body}</p>
 ${[0, 5].includes(scene.day) ? '<h4>対決目標　蒼井で神崎からヒットを打つ</h4>' : ''}
 ${chosen ? '<p class="response">「' + chosen[0] + '」<br>' + chosen[2] + '<br><b>' + skills[chosen[1]] + ' +4</b></p>' : ended ? '<p>今季の選択は終了しました。</p>' : scene.choices.map(([text, key], i) => row('pick-' + index + '-' + i, text, skills[key] + ' +4')).join('')}
 ${chosen ? cta(choices.length < 5 && scenes[choices.length].day <= s.day ? 'story' : 'close', choices.length < 5 && scenes[choices.length].day <= s.day ? '次のエピソードへ' : '試合に戻る') : ''}
 <h4>エピソード一覧</h4>${scenes.map((e, i) => row('read-' + i, '0' + (i + 1) + '　' + e.title, '第' + (e.day + 1) + '戦', i === index, e.day > s.day || i > choices.length)).join('')}`,
  );
}
export function team(s: Season, selected = -1) {
  const t = s.teams[0],
    active = s.game.pitches === 0;
  const desc = active
    ? '入れ替える打者を2人選んでください。先発投手も変更できます。'
    : '試合中のため編成は固定です。次戦の初球前に変更できます。';
  const boosted = (n: number, bonus: number) =>
    bonus ? '<b class="gold">' + Math.min(99, n + bonus) + '</b>' : n;
  page(
    t.name,
    `<p>${desc}</p>
 <h4>スターティングメンバー</h4><table><thead><tr><th>打順</th><th>選手</th><th>守</th><th>ミート</th><th>長打</th><th>走力</th><th>打率</th><th>本</th></tr></thead>
 <tbody>${t.batters.map((p, i) => `<tr class="${selected === i ? 'mine' : ''}"><td>${i + 1}</td><td><button data-action="order-${i}" ${active ? '' : 'disabled'}>${p.name}</button></td><td>${p.position[0]}</td><td>${boosted(p.contact, s.buffs.contact)}</td><td>${boosted(p.power, s.buffs.power)}</td><td>${p.speed}</td><td>${p.ab ? (p.hits / p.ab).toFixed(3).replace(/^0/, '') : '—'}</td><td>${p.hr}</td></tr>`).join('')}</tbody></table>
 <h4>先発ローテーション</h4>${t.pitchers.map((p, i) => row('starter-' + i, p.name, p.velocity + ' km/h　制球 ' + Math.min(99, p.control + s.buffs.control) + '　' + p.k + ' 奪三振', i === t.starter, false).replace('<button', active ? '<button' : '<button disabled')).join('')}
 <p>黄色の数値には物語の効果を含みます。3安打ごとにミート、本塁打ごとにパワー、5奪三振ごとに制球が1上がります。</p>`,
  );
}
export function seasonView(s: Season) {
  const table = standings(s);
  page(
    'シーズン',
    `<h4>2026　リーグ順位表</h4>
 <table><thead><tr><th>順位</th><th>球団</th><th>勝</th><th>敗</th><th>分</th><th>勝率</th></tr></thead>
 <tbody>${table.map((t, i) => `<tr class="${t.id === 0 ? 'mine' : ''}"><td>${i + 1}</td><td>${t.name}</td><td>${t.wins}</td><td>${t.losses}</td><td>${t.draws}</td><td>${winningPercentage(t).toFixed(3)}</td></tr>`).join('')}</tbody></table>
 <p>全10試合。勝率が同じ場合は勝利数、得失点差、球団の登録順で順位が決まります。</p>
 <h4>試合日程　横浜スカイブルーズ</h4>
 <table><thead><tr><th>日程</th><th>ビジター</th><th>得点</th><th>ホーム</th></tr></thead><tbody>
 ${s.schedule.map(([f], i) => `<tr class="${i === s.day ? 'mine' : ''}"><td>${f.date}</td><td>${s.teams[f.away].city}</td><td>${f.runs ? f.runs.join(' − ') : i === s.day ? '試合中' : 'VS'}</td><td>${s.teams[f.home].city}</td></tr>`).join('')}</tbody></table>`,
  );
}
export function result(save: Save) {
  const s = save.season,
    g = s.game,
    { home, away } = current(s);
  const margin = (g.runs[0] - g.runs[1]) * (away.id === 0 ? 1 : -1);
  const rank = standings(s).findIndex((t) => t.id === 0) + 1;
  const last = s.day === 9;
  const t = s.teams[0];
  const duel = s.schedule[s.day][0].duelHits ?? 0;
  const rival = s.day === 0 || s.day === 5;
  page(
    '第' + (s.day + 1) + '戦　試合終了',
    `<div class="final"><h3>${margin > 0 ? '勝利！' : margin === 0 ? '引き分け' : '敗戦'}</h3>${away.city}　${g.runs[0]} − ${g.runs[1]}　${home.city}</div>
 ${lines(s)}
 ${rival ? `<p class="response"><b>蒼井 vs 神崎　${duel} 安打</b><br>${duel ? '「あの夏、止まったままだった手が、今日は自然に動いたんです」' : '「あの球の回転、忘れません。次こそは」'}</p>` : ''}
 <h4>${last ? '最終結果' : '現在の成績'}　${rank === 1 && last ? 'リーグ優勝！' : rank + '位'}　${t.wins}勝 ${t.losses}敗 ${t.draws}分</h4>
 ${last ? '<p>' + (rank === 1 ? '青い紙吹雪が舞う。蒼井はスタンドに向かって、優勝旗を高く掲げた。' : '誰もいなくなったベンチで、蒼井は来季の目標をノートに書いた。「次こそ、ここで優勝を。」') + (save.history[0] === 0 ? '　あの日、短く持ったバットが今では手になじんでいる。' : save.history[0] === 1 ? '　あの夏には振れなかったバットを、今は迷わず振り切れる。' : '') + '</p>' : ''}
 ${s.schedule[s.day]
   .slice(1)
   .map(
     (f) =>
       '<p>' +
       s.teams[f.away].city +
       '　' +
       f.runs?.join(' − ') +
       '　' +
       s.teams[f.home].city +
       '</p>',
   )
   .join('')}
 ${row('log', '試合記録')}${row('season', '順位と日程')}
 ${cta(last ? 'reset' : 'next', last ? '新シーズンを始める' : '次の試合へ')}`,
  );
}
export function panel(name: string, save: Save, kind: string) {
  const s = save.season;
  switch (name) {
    case 'settings':
      page(
        '設定',
        row('audio', '効果音', save.audio ? 'オン' : 'オフ', save.audio) +
          row('assist', '着弾点ガイド', save.assist ? '表示' : '非表示', save.assist) +
          row('fixedCamera', '試合カメラ', save.fixedCamera ? '固定' : '中継', !save.fixedCamera) +
          row('slow', '投球・守備・走塁の速さ', save.slow ? 'ゆっくり' : '標準', save.slow) +
          '<p>進行はこのブラウザに自動保存されます。</p>' +
          row('reset', 'シーズンをやり直す'),
      );
      break;
    case 'reset':
      page(
        '新しいシーズン',
        '<p>今の試合、選手成績、ストーリーの記録を消して開幕戦に戻ります。この操作は取り消せません。</p>' +
          row('close', 'キャンセル') +
          row('restart', '記録を消してやり直す'),
      );
      break;
    case 'kind':
      page(
        '球種を選択',
        pitches
          .map((p, i) =>
            row(
              'select-' + i,
              p,
              ['速い直球', '横に曲がる', '手元で落ちる', '大きく曲がる', '遅い直球'][i],
              p === kind,
            ),
          )
          .join(''),
      );
      break;
    case 'team':
      team(s);
      break;
    case 'story':
      story(save);
      break;
    case 'season':
      seasonView(s);
      break;
    case 'log':
      page(
        '試合記録',
        lines(s) +
          '<h4>打席結果　新しい順</h4>' +
          (s.game.log
            .slice()
            .reverse()
            .map((line) => '<div class="log">' + line + '</div>')
            .join('') || '<p>打席が終わると、ここに結果が表示されます。</p>'),
      );
      break;
    case 'auto':
      page(
        'オート進行',
        '<p>現在のカウントからシミュレーションで進めます。</p>' +
          row('sim-atBat', 'この打席を終える') +
          row('sim-half', '攻守交代まで進める') +
          row('sim-game', '試合終了まで進める'),
      );
      break;
    case 'result':
      result(save);
      break;
    case 'help':
      page(
        '遊び方',
        `<h4>横浜スカイブルーズを優勝に導こう</h4>
 <p>全6球団、各9回制で10試合。ストーリーの選択でチームを強化し、各試合の初球前に打順・先発を決められます。</p>
 <h4>打撃</h4><p>黄色のボタンかスペースキーで投球開始。マウス・ドラッグ・矢印キーで黄色いカーソルを白い着弾点に合わせます。白い輪が縮みきる瞬間に、画面をタップするか、もう一度ボタンかスペースキーでスイング。見送るなら何も押しません。</p>
 <p>「ミート」は当てやすく、「強振」は芯が狭いぶん長打を狙えます。Shift キーでも切り替えられます。</p>
 <h4>投球</h4><p>球種と狙う位置を決めて投球開始。ゲージの針が中央の黄色い帯に重なったら、もう一度押してリリース。同じ球種が続くと打者に読まれやすくなります。</p>
 <h4>守備</h4><p>打球を追う野手に水色の円が付きます。矢印キー・WASDで動かすか、行きたい場所をタップ。黄色い円で打球に追いつくと自動で捕球します。送球先は画面下のボタンか数字キーで指定します。1は一塁、2は二塁、3は三塁、4は本塁です。捕球前に送球を予約でき、送球中に次の送球先を選べます。操作が遅れると味方がフォローします。</p>
 <h4>走塁</h4><p>打者は一塁へ自動でスタート。画面下のボタンか Tab で走者を切り替え、D でさらに一つ進塁、S で次の塁に停止、A で最後に踏んだ塁へ戻ります。押し出される走者は帰塁できません。フライは捕球後に出発するタッチアップを予約できます。</p>
 <h4>練習</h4><p>打席画面の「守備・走塁練習」で、内野ゴロ、外野フライ、併殺、長打、タッチアップを繰り返し練習できます。設定の「ゆっくり」は守備・走塁にも反映されます。</p>
 <h4>リプレイ</h4><p>3D表示では打席画面の「リプレイ」で、直近の手動プレイの打球や練習を別角度から再生できます。下のバーで場面を移動し、速度と視点を選べます。記録はページを閉じるか再読み込みするまで残ります。見本映像は試合成績に影響しません。</p>
 <h4>球場カメラ</h4><p>3D表示では日付の横のカメラボタンから、球場・打者・投手を眺められます。左右にドラッグして回転、＋と−で拡大・縮小します。</p>
 <h4>試合進行</h4><p>スコアを押すと打席記録が開きます。オート進行で途中を飛ばすこともできます。設定から球速を遅くできます。</p>`,
      );
      break;
  }
}
