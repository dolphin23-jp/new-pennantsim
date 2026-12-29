import type { Player, Season } from './engine';

type Scene = {
  day: number;
  title: string;
  actor: string;
  jersey: number;
  team: number;
  pitcher: boolean;
  body: string;
  choices: [label: string, reply: string][];
};

export function episodes(s: Season, history: number[], year = 2026): Scene[] {
  if (s.schedule.length === 143 || (year > 2026 && s.schedule.length === 140))
    return annualLetters(s, history, year);
  const short = s.schedule.length === 10;
  const firstHits = s.schedule[0][0].duelHits ?? 0;
  const secondHits = s.schedule[5][0].duelHits ?? 0;
  const greeting = !short
    ? '「写真、撮るんだろ？　今日は俺も混ぜてくれよ」'
    : firstHits
      ? '「開幕戦で俺から' + firstHits + '本も打ったんだ。今日は写真くらい撮ってくれよ」'
      : '「開幕戦は俺の勝ちだ。約束どおり、今日は一緒に写真を撮ろう」';
  const letter =
    !short || secondHits
      ? '神崎から、写真のお礼に手紙が届いた。'
      : '東京との再戦で神崎から一本が出なかった蒼井に、神崎から手紙が届いた。';
  return [
    {
      day: 0,
      title: '背番号７のカメラ',
      actor: '蒼井 翔太',
      jersey: 7,
      team: 0,
      pitcher: false,
      body: '開幕の朝、オーナー席に蒼井が顔を出した。首から古いカメラを下げている。\n「今季は遠征にもこれを持っていくんです。球場に飾る最初の一枚、どこから撮りましょう？」',
      choices: [
        [
          '外野席から撮ろう',
          '「ここからだと、街まで写りますね」\n海風に旗がなびく。蒼井がシャッターを切った。',
        ],
        [
          'ベンチから撮ろう',
          '蒼井がカメラを構えると、選手が次々にレンズの前へ。画面の端に、氷室の片目だけが写った。',
        ],
      ],
    },
    {
      day: short ? 2 : 7,
      title: '雨の日の一枚',
      actor: '氷室 颯',
      jersey: 11,
      team: 0,
      pitcher: true,
      body: '雨のブルペンで氷室がカメラを借りていた。\n「オーナー、どっちを飾りましょう。ミットに跳ねた水と、水たまりに映った照明。けっこう自信作なんです」',
      choices: [
        [
          'ミットの写真がいい',
          '水しぶきの奥に、捕手の笑顔が見える。「あいつ、この球を落としたんですよ」',
        ],
        [
          '水たまりの写真がいい',
          '「上下をひっくり返すと、夜空みたいでしょ」\n氷室が写真の裏に小さく上向きの矢印を書いた。',
        ],
      ],
    },
    {
      day: short ? 5 : 15,
      title: '東京からの飛び入り',
      actor: '神崎 蓮',
      jersey: 18,
      team: 1,
      pitcher: true,
      body:
        '東京を迎えた横浜のグラウンド。高校時代からのライバル、神崎が蒼井に声をかけた。\n' +
        greeting +
        '\n蒼井からカメラを預かった。二人にどんなポーズを頼もうか。',
      choices: [
        ['背番号を並べて', '７と18が肩を組む。振り向いた二人は、打席では見せない顔で笑っていた。'],
        [
          'お互いの構えをまねて',
          '大きく振りかぶる蒼井と、バットを短く持つ神崎。二人の笑い声につられて、少し手ぶれした。',
        ],
      ],
    },
    {
      day: short ? 7 : 70,
      title: '小さな写真展',
      actor: '氷室 颯',
      jersey: 11,
      team: 0,
      pitcher: true,
      body:
        letter +
        '\n「' +
        (history[2] === 1 ? 'あの構え、そっくりだったぞ' : '背番号を並べたのは高校以来だな') +
        '。今度、うちの家族も見に行くよ」\n「それなら、写真展の場所を決めないと」\n氷室が球場の見取り図を広げた。',
      choices: [
        [
          '正面ゲートに飾ろう',
          '入口の一番目立つ場所に、氷室が' +
            (history[1] === 1 ? '水たまり' : 'ミット') +
            'の写真を掛けた。さっそく足を止める親子がいた。',
        ],
        [
          '売店の横に並べよう',
          '「並んでいる間に、全部見られるんです」\n氷室の手には、いつの間にか焼きたてのホットドッグ。',
        ],
      ],
    },
    {
      day: s.schedule.length - 1,
      title: '最後の一枚',
      actor: '蒼井 翔太',
      jersey: 7,
      team: 0,
      pitcher: false,
      body:
        '最終戦の日。' +
        (history[3] === 1 ? '売店の横' : '正面ゲート') +
        'の写真展で、蒼井が' +
        (history[0] === 1 ? '仲間がぎゅっと集まった' : '旗が風になびく') +
        '開幕の一枚を眺めていた。\n「あと一枚だけ撮れます。今季のアルバム、誰の写真で締めましょう？」',
      choices: [
        [
          'スタンドのみんなで',
          '蒼井がカメラを向けると、青いタオルが一斉に上がった。写真の隅で、オーナー席からも一本のタオルが揺れている。',
        ],
        [
          '球場を支える人たちで',
          '整備員も売店の店員も、いつもの仕事着で並んだ。「オーナーもこっちです！」\n蒼井がタイマーを押して走ってくる。',
        ],
      ],
    },
  ];
}

// Cast from signed players only. Jersey order survives substitutions, injuries,
// and rotation changes, so an earlier issue keeps the same author on re-reading.
function annualLetters(s: Season, history: number[], year: number): Scene[] {
  const club = s.teams[0];
  const pick = (players: Player[], offset = 0) => {
    const pool = players.slice().sort((a, b) => a.number - b.number);
    return pool[(year + offset) % pool.length];
  };
  const hitters = [...club.batters, ...(club.reserves ?? [])];
  const lead = pick(hitters),
    arm = pick(club.pitchers);
  const interleague = s.schedule.findIndex(([fixture]) => fixture.interleague);
  const guestDay = interleague < 0 ? 15 : interleague;
  const game = s.schedule[guestDay][0],
    visitor = s.teams[game.away || game.home];
  const guests = pick(visitor.pitchers);
  const cast = [lead, arm, guests, pick(hitters, 1), lead];
  const days = [0, 7, guestDay, 70, s.schedule.length - 1];
  type Pair = [string, string];
  const letter = (i: number, title: string, body: string, a: Pair, b: Pair): Scene => {
    const player = cast[i];
    return {
      day: days[i],
      title,
      body,
      choices: [a, b],
      actor: player.name,
      jersey: player.number,
      pitcher: player.position === '投手',
      team: i === 2 ? visitor.id : club.id,
    };
  };
  const first = lead.name.split(' ')[0];
  const guest = visitor.city + 'の' + guests.name.split(' ')[0];
  switch ((year - 2027) % 3) {
    case 0:
      return [
        letter(
          0,
          '耳をすませば',
          `背番号${lead.number}の${first}が、小さな録音機をオーナー席に置いた。\n「目を閉じても球場にいる気分になれる放送を作りたいんです。最初の音は何にします？」`,
          ['ゲートが開く音', 'ガラガラッ。続いて、一番乗りの子の軽い足音まで入った。'],
          ['芝刈り機の音', '低い唸りが遠くなり、スタンドから拍手が聞こえた。'],
        ),
        letter(
          1,
          'ブルペンの音当て',
          '「今のは直球でしょうか、変化球でしょうか」\n投手陣が録音機を囲んでいる。思いきって答えてみた。',
          ['直球', '「正解。投げた本人は間違えたんですけどね」'],
          ['変化球', '「僕もそう思ったんですけど、これ、自分の直球でした」'],
        ),
        letter(
          2,
          '遠征かばんの中',
          `${guest}が、相手ベンチから音の便りを届けてくれた。「うちの球場の音、聴いてみます？」`,
          ['応援席の音', '手拍子が次第に揃ってゆく。思わず机を叩いてしまった。'],
          ['通路の音', 'スパイクがカツカツと鳴る。最後の一人だけ、小走りだ。'],
        ),
        letter(
          3,
          '実況席の窓',
          '「最後にオーナーの声をひと言。はい、どうぞ！」\n急にマイクが目の前に来た。',
          ['プレーボール！', 'あまりの大声に、窓際の鳩が飛び立った。'],
          ['おかえりなさい', 'ガラスの向こうから「ただいま」と口が動いた。'],
        ),
        letter(
          4,
          '球場ラジオ',
          `最終戦の日。場内放送が${history[0] ? '芝刈り機' : 'ゲート'}の音で始まった。最後は私の「${history[3] ? 'おかえりなさい' : 'プレーボール！'}」。\n${first}が次の録音先を指さした。`,
          ['ベンチ裏へ', '選手たちの笑い声が、録音機の小さな針を振り切った。'],
          ['外野席へ', '小さな声が入っていた。「来年もここに座ろうね」'],
        ),
      ];
    case 1:
      return [
        letter(
          0,
          '背番号弁当',
          `「今年の選手弁当、僕が担当なんです」\n${first}の手には空っぽの弁当箱。「背番号の${lead.number}、何で書きましょう？」`,
          ['のりを切り抜こう', '数字を切り抜いた残りののりで、小さな野球帽もできた。'],
          ['薄焼き卵で', '白いご飯の上に、黄色い数字が浮かんだ。'],
        ),
        letter(
          1,
          '投手のこだわり',
          '「丸いおかずを入れたいです。縫い目まで作れそうなのは……」',
          ['うずらの卵', '赤いパプリカを細く切る。ひとつ作るのに五分かかった。'],
          ['ひと口おにぎり', '梅で縫い目を描いた。「これは左投げの球ですね」'],
        ),
        letter(
          2,
          '旅先の味',
          `${guest}が試作弁当をのぞき込んだ。「僕はいつも遠征に、これを持っていきます」`,
          ['甘い卵焼き？', '「正解。端っこがいちばんうまいんですよ」'],
          ['梅干し？', '「卵焼きです。でもその組み合わせ、試してみます」'],
        ),
        letter(
          3,
          'ふたの裏',
          '弁当箱のふたに小さな空白がある。「何か印刷できるそうですよ」',
          ['直筆のメッセージ', '選手たちが、割り箸の袋で何度も下書きを始めた。'],
          ['球場の見取り図', '「ここ、うちのブルペンです」小さな矢印を書き足した。'],
        ),
        letter(
          4,
          'お弁当の包み紙',
          `${history[0] ? '薄焼き卵' : 'のり'}の背番号弁当が完売した。${first}が${history[3] ? '見取り図' : 'メッセージ'}の入ったふたを大事そうに抱えている。`,
          [
            '記念に額に入れよう',
            '「僕のサインも入れさせてください」手にしたペンがいつもより慎重に動いた。',
          ],
          ['厨房へお礼に行こう', '調理場には全員分のまかないが残してあった。'],
        ),
      ];
    default:
      return [
        letter(
          0,
          '初めてのグラブ',
          `${first}から、親子野球教室の相談が届いた。\n「初めてボールを握る子、どこから始めましょう？」`,
          ['転がすところから', 'グラブを並べて作った門を、白いボールがくぐっていく。'],
          ['上に投げてみよう', '落ちてきた球を両手で包むと、隣でも小さな拍手が起きた。'],
        ),
        letter(
          1,
          '手作りの的',
          '投手陣が段ボールを抱えてやって来た。「ストライクゾーン、何を描きます？」',
          ['大きなミット', '絵の真ん中に当たると、後ろで捕手がミットを鳴らす。'],
          ['九つの数字', '数字を一枚ずつ落とすたびに、歓声が大きくなる。'],
        ),
        letter(
          2,
          '一日先生',
          `${guest}が教室に飛び入りした。「何でも質問していいよ」\n一斉に子どもの手が挙がる。`,
          ['一番怖い打者は？', '「目の前にいる君だよ」小さな打者が胸を張った。'],
          ['緊張しないの？', '「今だって、こんなに手に汗をかいてるよ」握手の列ができた。'],
        ),
        letter(
          3,
          '最後の授業',
          '教室の締めくくりに、全員でグラウンドを使えることになった。',
          ['ベースを一周しよう', '選手たちはみんな三塁に立ち、腕をぐるぐる回した。'],
          ['守備位置についてみよう', '今日は遊撃手が七人。さすがに三遊間を抜けない。'],
        ),
        letter(
          4,
          '未来の背番号',
          `教室で${history[3] ? '遊撃を守った' : '塁を駆けた'}子から絵が届いた。\n「この子、僕と同じ${lead.number}番をつけてますよ」${first}が笑う。`,
          ['返事を書こう', '「いつかここで待っています」最後の一行は選手全員の連名になった。'],
          ['入口に飾ろう', '受付の人が低い位置に額を掛けた。「描いた子の目の高さです」'],
        ),
      ];
  }
}
