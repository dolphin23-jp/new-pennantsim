import { auto, current, type Season } from './engine';

export type Focus = 'chance' | 'danger' | 'late' | 'batter';

function ownerGame(s: Season) {
  const { away, home } = s.schedule[s.day][0];
  return away === 0 || home === 0;
}

function scoringPosition(s: Season) {
  const [, second, third] = s.game.bases;
  return second !== null || third !== null;
}

/** Check only the current state. Looking at the choices never consumes a pitch. */
export function atMoment(s: Season, focus: Focus, jersey?: number): boolean {
  if (s.game.over || !ownerGame(s)) return false;
  if (focus === 'late') return s.game.inning >= 7;
  const { batting, batter } = current(s);
  if (focus === 'batter') return batting && batter.number === jersey;
  return scoringPosition(s) && (batting ? focus === 'chance' : focus === 'danger');
}

/** Leave the matching count untouched, or stop at the final out of this game.
 * The normal game-end handler owns accounting, the next day and series changes. */
export function seekMoment(s: Season, focus: Focus, jersey?: number): number {
  if (!ownerGame(s)) return 0;
  let skipped = 0;
  while (!s.game.over && !atMoment(s, focus, jersey)) {
    // A caught stealing can end the half without completing a plate appearance.
    if (auto(s, 'atBat').atBatOver) skipped++;
  }
  return skipped;
}

export function momentLabel(s: Season): string {
  const { game: g } = s;
  if (g.over) return '試合終了';
  if (!ownerGame(s)) return '他球団の試合';
  const { batting } = current(s);
  // Express the deficit from the hitting team's perspective on either side.
  const deficit = g.top ? g.runs[1] - g.runs[0] : g.runs[0] - g.runs[1];
  const runners = g.bases.filter((base) => base !== null).length;
  if (g.inning >= 9 && !g.top && (deficit === 0 || deficit < runners))
    return batting ? 'サヨナラのチャンス' : 'サヨナラを防げ';
  if (scoringPosition(s)) {
    if (deficit === 0) {
      if (g.runs[0] === 0) return batting ? '先制のチャンス' : '先制を防げ';
      return batting ? '勝ち越しのチャンス' : '勝ち越しを防げ';
    }
    if (deficit > 0 && deficit < runners) return batting ? '逆転のチャンス' : '逆転のピンチ';
    if (deficit === runners) return batting ? '一打同点のチャンス' : '一打同点のピンチ';
    if (deficit < 0) return batting ? '追加点のチャンス' : '追加点を防げ';
    return batting ? '反撃のチャンス' : '得点圏のピンチ';
  }
  if (g.inning >= 9 && deficit > 0) return batting ? '最後の攻撃' : '最後の守り';
  if (g.inning >= 7) return batting ? '終盤の攻撃' : '終盤の守り';
  return batting ? '自球団の攻撃' : '自球団の守り';
}
