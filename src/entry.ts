import { auto, current, type Season } from './engine';
import { seekMoment, type Focus } from './moments';

export type EntryMode = Focus | 'once' | 'offense' | 'defense';
export interface Entry {
  mode: EntryMode;
  jersey?: number;
}
export const modeNames: Record<EntryMode, string> = {
  once: 'この打席だけ',
  chance: 'チャンス',
  danger: 'ピンチ',
  late: '7回から',
  batter: '選手を指定',
  offense: '攻撃のみ',
  defense: '投球のみ',
};
export function entryLabel(s: Season) {
  const e = s.game.entry;
  if (!e || !validEntry(s, e)) return '出番を選ぶ';
  if (e.mode === 'batter')
    return s.teams[0].batters.find((p) => p.number === e.jersey)?.name.split(' ')[0] + 'の打席';
  return modeNames[e.mode];
}
export function playable(s: Season) {
  const f = s.schedule[s.day][0];
  return !s.game.over && (f.away === 0 || f.home === 0);
}
export function validEntry(s: Season, e: Entry) {
  return (
    playable(s) &&
    Object.hasOwn(modeNames, e.mode) &&
    (e.mode !== 'batter' || s.teams[0].batters.some((p) => p.number === e.jersey))
  );
}
// For side-only control, let the same simulation complete just the other
// half. A walk-off or a skipped bottom of the ninth must end the session.
export function skipOtherSide(s: Season) {
  const mode = s.game.entry?.mode;
  if (!playable(s) || (mode !== 'offense' && mode !== 'defense')) return false;
  if (current(s).batting === (mode === 'offense')) return false;
  auto(s, 'half');
  return true;
}
export function enterGame(s: Season, entry: Entry) {
  if (!validEntry(s, entry)) return false;
  const { mode, jersey } = entry;
  s.game.entry = entry;
  if (mode === 'offense' || mode === 'defense') skipOtherSide(s);
  else if (mode !== 'once') seekMoment(s, mode, jersey);
  if (mode === 'late' || s.game.over) delete s.game.entry;
  return !s.game.over;
}
export function exhausted(e: Entry) {
  return (
    (e.mode === 'batter'
      ? 'この選手の打席'
      : e.mode === 'chance'
        ? '自球団の得点圏での打席'
        : e.mode === 'danger'
          ? '相手の得点圏での打席'
          : e.mode === 'offense'
            ? '自球団の攻撃'
            : e.mode === 'defense'
              ? '自球団の守り'
              : '次の出番') + 'が来る前に試合が終了しました。'
  );
}
