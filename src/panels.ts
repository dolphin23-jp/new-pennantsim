import { current, type Season } from './engine';
import { icon, portrait } from './art';
import type { Office } from './office';
import { episodes } from './story';
import { pitches, gameLabel, select } from './hud';
import { leagueTable } from './pennant';
export interface Save {
  picking?: boolean;
  season: Season;
  office: Office;
  manualDefense?: boolean;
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

export function lines(s: Season) {
  const { away, home } = current(s),
    g = s.game;
  const innings = Math.max(9, ...g.lines.map((x) => x.length));
  const runs = (i: number) =>
    Array.from(
      { length: innings },
      (_, j) => '<td>' + (g.lines[i][j] ?? (g.over && i === 1 ? 'X' : '–')) + '</td>',
    ).join('');
  return (
    '<table class="lines"><thead><tr><th>球団</th>' +
    Array.from({ length: innings }, (_, i) => '<th>' + (i + 1) + '</th>').join('') +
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
  const { season: s, history } = save;
  const scenes = episodes(s, history, save.office.year);
  const available = scenes.filter((scene) => scene.day <= s.day).length;
  const latest = Math.min(available - 1, history.length);
  const index = id ?? latest;
  if (index > latest || !scenes[index]) return;
  const scene = scenes[index];
  const chosen = scene.choices[history[index]];
  const response = chosen
    ? '<p class="response">「' +
      chosen[0] +
      '」<br>' +
      chosen[1] +
      '</p>' +
      (index < latest ? cta('read-' + (index + 1), '次のおたよりへ') : cta('close', '閉じる'))
    : scene.choices.map(([text], i) => row('pick-' + index + '-' + i, text)).join('');
  page(
    '球団だより',
    `<div class="chapter">${portrait(scene.team === 0, scene.pitcher, scene.jersey, save.season.teams[scene.team].clubId ?? scene.team)}
    <div><small>${save.office.year}年　第${index + 1}号</small><h3>${scene.title}</h3>${scene.actor}</div></div>
    <p class="dialogue">${scene.body}</p>
    ${response}
    <h4>今季の球団だより</h4>${scenes.map((e, i) => row('read-' + i, '0' + (i + 1) + '　' + e.title, '第' + (e.day + 1) + '戦', i === index, i > latest)).join('')}
    <p>おたよりは今季限定です。返事は選手の能力や試合結果に影響しません。</p>`,
  );
}

export function result(save: Save) {
  const s = save.season,
    g = s.game,
    { home, away } = current(s);
  const margin = (g.runs[0] - g.runs[1]) * (away.id === 0 ? 1 : -1);
  if (s.postseason)
    return page(
      gameLabel(s) + '試合終了',
      `<div class="final"><h3>${margin > 0 ? '勝利！' : margin === 0 ? '引き分け' : '敗戦'}</h3>${away.city}　${g.runs.join(' − ')}　${home.city}</div><div class="scrollTable">${lines(s)}</div>${row('log', '試合記録')}${cta('playoffs', 'ポストシーズンに戻る')}`,
    );
  const rank = leagueTable(s).findIndex((t) => t.id === 0) + 1;
  const last = s.day === s.schedule.length - 1;
  const decision = s.schedule[s.day][0].pitching;
  const t = s.teams[0];
  page(
    gameLabel(s) + '第' + (s.day + 1) + '戦　試合終了',
    `<div class="final"><h3>${margin > 0 ? '勝利！' : margin === 0 ? '引き分け' : '敗戦'}</h3>${away.city}　${g.runs[0]} − ${g.runs[1]}　${home.city}</div>
 ${lines(s)}
 ${decision?.win ? '<p class="pitchingNotes">勝　' + decision.win + '　敗　' + decision.loss + (decision.save ? '　S　' + decision.save : '') + '</p>' : ''}
 <h4>${last ? '最終結果' : '現在の成績'}　${rank === 1 && last ? 'リーグ優勝！' : rank + '位'}　${t.wins}勝 ${t.losses}敗 ${t.draws}分</h4>
 <h4>他球場の結果</h4>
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
 ${row('log', '試合記録')}
 ${cta('home', last ? 'シーズン総括へ' : 'ペナントに戻る')}`,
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
          row(
            'manualDefense',
            '守備操作',
            save.manualDefense ? '手動' : 'オート',
            !!save.manualDefense,
          ) +
          row('fixedCamera', '試合カメラ', save.fixedCamera ? '固定' : '中継', !save.fixedCamera) +
          row('slow', '投球・守備・走塁の速さ', save.slow ? 'ゆっくり' : '標準', save.slow) +
          '<p>進行はこのブラウザに自動保存されます。</p>' +
          row('choose', '球団選択', '新しく始める'),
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
    case 'story':
      story(save);
      break;
    case 'log':
      page(
        '試合記録',
        lines(s) +
          '<h4>試合経過　新しい順</h4>' +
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
        `<h4>オーナーとしてペナントを進める</h4>
 <p>${s.teams.length === 12 ? 'セ・パ12球団から1球団を選び、日本一を目指します。同一リーグの5球団と各25試合、交流戦で別リーグの6球団と各3試合の計143試合。9回で同点なら延長12回まで戦います。</p><h4>ポストシーズン</h4><p>各リーグの上位3球団がクライマックスシリーズに進出。2位と3位が最長3試合を戦い、勝者が1勝のアドバンテージを持つ優勝球団と最長6試合で対戦します。勝数が同じなら上位球団が進出。日本シリーズは先に4勝した球団が日本一です。' : '今季は旧形式の全' + s.schedule.length + '試合です。翌年から2リーグ12球団で戦います。'}</p>
 <p>「1試合進める」で試合を球団に任せます。隣の下向き矢印からまとめて進められます。「日程・結果」と「成績」で戦いぶりを振り返りましょう。</p>
 <h4>球団経営と編成</h4>
 <p>試合前に「選手・編成」で打順と先発を決め、「球団経営」で試合収入を選手の強化やスタンド増設に使えます。全日程を終えたらシーズン総括を確認して翌年へ。残った資金と増設した座席は翌年に引き継ぎます。</p>
 <h4>起用と育成</h4><p>「選手・編成」で野手を入れ替え、先発と救援の役割や自動継投の方針を決めます。連戦で疲れた選手や故障した選手には控えが入ります。「育成」や選手名から、重点的に鍛える能力を指定できます。</p>
 <h4>チケットとスポンサー</h4><p>第10戦の開始前までに「球団経営」で1社と契約できます。目標を達成するとシーズンの最後に報酬が入ります。主催試合のチケット方針は試合前に変更できます。</p>
 <h4>オフシーズン</h4><p>成長や引退を確認してから、下位球団から順に2巡の新人ドラフトを行います。さらにFAを1人獲得できます。登録枠は22人。契約する場合は代わりに退団する選手を選びます。資金不足で既存選手と契約を更新できない場合は育成選手が昇格します。</p>
 <h4>監督采配</h4>
 <p>打席ごとに指示を出せます。攻撃では送りバントや盗塁、守備では三振狙いや投手交代など、状況に合った作戦を選びましょう。「おまかせ」ならその打席を選手に任せます。</p>
 <h4>プレイ</h4>
 <p>自分で打撃・投球・走塁を操作します。守備は標準でオートです。試合途中でも「監督采配」と「プレイ」を切り替えられます。</p>
 <h4>球団だより</h4>
 <p>選手たちの日常を描く今季限定の読み物です。読まずに進めても、試合結果や選手の能力に影響はありません。</p>
 <h4>打撃</h4><p>黄色のボタンかスペースキーで投球開始。マウス・ドラッグ・矢印キーで黄色いカーソルを白い着弾点に合わせます。白い輪が縮みきる瞬間に、画面をタップするか、もう一度ボタンかスペースキーでスイング。見送るなら何も押しません。</p>
 <p>「ミート」は当てやすく、「強振」は芯が狭いぶん長打を狙えます。Shift キーでも切り替えられます。</p>
 <h4>投球</h4><p>球種と狙う位置を決めて投球開始。ゲージの針が中央の黄色い帯に重なったら、もう一度押してリリース。同じ球種が続くと打者に読まれやすくなります。</p>
 <h4>守備を手動にするには</h4><p>設定で「守備操作」を「手動」に切り替えます。打球を追う野手に水色の円が付きます。矢印キー・WASDで動かすか、行きたい場所をタップ。黄色い円で打球に追いつくと自動で捕球します。送球先は画面下のボタンか数字キーで指定します。1は一塁、2は二塁、3は三塁、4は本塁です。捕球前に送球を予約でき、送球中に次の送球先を選べます。操作が遅れると味方がフォローします。</p>
 <h4>走塁</h4><p>打者は一塁へ自動でスタート。画面下のボタンか Tab で走者を切り替え、D でさらに一つ進塁、S で次の塁に停止、A で最後に踏んだ塁へ戻ります。押し出される走者は帰塁できません。フライは捕球後に出発するタッチアップを予約できます。</p>
 <h4>練習</h4><p>打席画面の「守備・走塁練習」で、内野ゴロ、外野フライ、併殺、長打、タッチアップを繰り返し練習できます。設定の「ゆっくり」は守備・走塁にも反映されます。</p>
 <h4>リプレイ</h4><p>3D表示では打席画面の「リプレイ」で、直近の手動プレイの打球や練習を別角度から再生できます。下のバーで場面を移動し、速度と視点を選べます。記録はページを閉じるか再読み込みするまで残ります。見本映像は試合成績に影響しません。</p>
 <h4>球場カメラ</h4><p>3D表示では日付の横のカメラボタンから、球場・打者・投手を眺められます。左右にドラッグして回転、＋と−で拡大・縮小します。</p>
 <h4>試合進行</h4><p>スコアを押すと打席記録が開きます。オート進行で途中を飛ばすこともできます。設定から球速を遅くできます。</p>`,
      );
      break;
  }
}
