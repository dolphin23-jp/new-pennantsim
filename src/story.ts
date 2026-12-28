import { standings, type Season } from './engine';
type Boost = keyof Season['buffs'];
export const skills = { contact: 'ミート', power: 'パワー', control: '制球' };
type Scene = {
  day: number;
  title: string;
  actor: string;
  jersey: number;
  body: string;
  choices: [string, Boost, string][];
};
export function episodes(s: Season, history: number[]): Scene[] {
  const opener = s.schedule[0][0].runs;
  const steel = history[1] === 0;
  const firstHits = s.schedule[0][0].duelHits ?? 0;
  const secondHits = s.schedule[5][0].duelHits ?? 0;
  const duel = firstHits
    ? '「開幕戦で俺から' + firstHits + '本も打ったくせに、まだあの一球が気になるのか」'
    : '「開幕戦は俺の勝ちだ。でも、五年前のあの球は……」';
  const letter = secondHits
    ? '東京戦の翌朝、蒼井のロッカーに神崎から手紙が届いた。「次は一本も打たせない。日本一はお前たちに預けたぞ」'
    : '東京との再戦でも神崎から一本が出なかった蒼井は、毎朝、誰より早く打ち込みを始めた。';
  const rank = standings(s).findIndex((t) => t.id === 0) + 1;
  return [
    {
      day: 0,
      title: '背番号７の約束',
      actor: '蒼井 翔太',
      jersey: 7,
      body: '「神崎の初球、覚えてますか？」\n五年前、甲子園の決勝。バットを一度も振れず、蒼井の夏は終わった。今、あの時と同じ投手がマウンドにいる。監督として、蒼井に何を伝える？',
      choices: [
        [
          '短く持って、まず一本だ',
          'contact',
          '「そうだ。俺の後ろには、あと八人いる」\n蒼井がグリップを指二本ぶん短く持つ。ベンチの仲間も、同じ握り方を試していた。',
        ],
        [
          '今度は、スタンドまで飛ばせ',
          'power',
          '「あの日の分まで、振り切ってきます」\n蒼井が笑った。ベンチの奥で、黒瀬が大きな素振りを始める。',
        ],
      ],
    },
    {
      day: 2,
      title: '雨のブルペン',
      actor: '氷室 颯',
      jersey: 11,
      body:
        (opener && opener[0] > opener[1]
          ? '開幕戦で東京に勝っても、'
          : '開幕戦で東京に勝ち切れず、') +
        '氷室はひとり、雨音の響くブルペンに残っていた。\n「俺の速球、狙われてます。もっと腕を振るべきでしょうか」',
      choices: [
        [
          '捕手のミットだけを見ろ',
          'control',
          '氷室は球速計の電源を切った。雨音の合間に、低く乾いた音が十球続く。',
        ],
        [
          '打者を呼んで、癖を探ろう',
          'contact',
          '「投げる前に、左肩が上がるんだ」\n蒼井の指摘に、氷室が目を丸くした。打線にも、相手の癖を探る習慣がついた。',
        ],
      ],
    },
    {
      day: 5,
      title: '再戦のサイン',
      actor: '神崎 蓮',
      jersey: 18,
      body:
        '再び東京との一戦。試合前、神崎が蒼井に古いボールを手渡した。\n' +
        duel +
        '\n「決勝の最後の球だ。あの時、俺は逃げるつもりで外に投げた。お前が怖くてな」\n' +
        (history[0] === 1 ? '蒼井の握りに、力がこもる。' : '蒼井はボールの縫い目をなぞった。'),
      choices: [
        [
          '外角を逆方向に狙う',
          'contact',
          '「怖かったのは、俺だけじゃなかったんだな」\n二人は拳を合わせ、それぞれのベンチに戻った。',
        ],
        [
          '内角の速球に絞る',
          'power',
          '「今日は逃げてくれるなよ」\n神崎の口元が緩む。返事はマウンドから届くだろう。',
        ],
      ],
    },
    {
      day: 7,
      title: '九人目のノート',
      actor: '氷室 颯',
      jersey: 11,
      body:
        letter +
        '\n' +
        (steel ? 'ミットを見つめ続けた氷室' : '蒼井に癖を見抜かれた氷室') +
        'が、手書きのノートを持ってきた。相手打者の苦手な球と、投手の癖がびっしり書かれている。\n「明日の朝、全員でこれを試せませんか？」',
      choices: [
        [
          'バッテリーで配球を練る',
          'control',
          '「ここで一球、外そう」\n水野の鉛筆が止まらない。いつのまにかブルペンに朝日が差していた。',
        ],
        [
          '主砲を囲んで打撃練習だ',
          'power',
          '黒瀬の打球が場外へ消えた。\n「ノートの次のページ、俺に書かせてくれないか」',
        ],
      ],
    },
    {
      day: 9,
      title: '最後の円陣',
      actor: '蒼井 翔太',
      jersey: 7,
      body:
        '最終戦。' +
        (s.game.over ? '試合を終えて' : '現在') +
        '横浜は' +
        rank +
        '位。蒼井があの夏のボールを円陣の真ん中に置いた。\n「五年前の続きはもう終わりです。ここからは、俺たちの話にしましょう」',
      choices: [
        [
          '全員でつないでいこう',
          'contact',
          'ボールに一人、また一人と名前を書く。最後に蒼井が、監督へペンを差し出した。',
        ],
        [
          '最後の一球まで攻めよう',
          'control',
          '氷室がボールをつかみ、空に向かって突き上げた。スタンドが一斉に青く染まる。',
        ],
      ],
    },
  ];
}
