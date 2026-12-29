import { clubBranding } from './data/clubs';
import {
  ChartNoAxesCombined,
  Ticket,
  Handshake,
  GraduationCap,
  HeartPulse,
  TrendingUp,
  ListChecks,
  LayoutDashboard,
  CalendarDays,
  Building2,
  Wallet,
  Flag,
  ClipboardList,
  ChevronLeft,
  Armchair,
  MapPin,
  ListOrdered,
  Clapperboard,
  Pause,
  RotateCcw,
  Gamepad2,
  Users,
  BookOpen,
  Trophy,
  Volume2,
  VolumeX,
  Settings,
  CircleHelp,
  Sun,
  Camera,
  ChevronRight,
  ChevronDown,
  X,
  FastForward,
  Crosshair,
  Zap,
  Play,
  Check,
  CircleDot,
  MousePointer2,
  LockKeyhole,
} from 'lucide';
const icons = {
  ChartNoAxesCombined,
  Ticket,
  Handshake,
  GraduationCap,
  HeartPulse,
  TrendingUp,
  ListChecks,
  LayoutDashboard,
  CalendarDays,
  Building2,
  Wallet,
  Flag,
  ClipboardList,
  ChevronLeft,
  Armchair,
  MapPin,
  ListOrdered,
  Clapperboard,
  Pause,
  RotateCcw,
  Gamepad2,
  Users,
  BookOpen,
  Trophy,
  Volume2,
  VolumeX,
  Settings,
  CircleHelp,
  Sun,
  Camera,
  ChevronRight,
  ChevronDown,
  X,
  FastForward,
  Crosshair,
  Zap,
  Play,
  Check,
  CircleDot,
  MousePointer2,
  LockKeyhole,
};
export type Icon = keyof typeof icons;
export function icon(key: Icon, size = 20) {
  const [, , children] = icons[key];
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" aria-hidden="true">' +
    children
      ?.map(
        ([tag, attrs]) =>
          '<' +
          tag +
          ' ' +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(' ') +
          '/>',
      )
      .join('') +
    '</svg>'
  );
}
// The two rows of rivals.png face opposite directions. Reuse the four faces
// in each row, preserving the skin and hair while tinting the cap and stand.
function clubPortrait(team: number, pitcher: boolean, number: number) {
  const { code, color } = clubBranding[team];
  const column = (number + team) % 4;
  const face = pitcher
    ? '18% 26%, 40% 25%, 77% 33%, 87% 46%, 76% 84%, 50% 98%, 34% 88%, 18% 64%'
    : '36% 34%, 64% 24%, 84% 30%, 81% 56%, 68% 96%, 14% 81%, 20% 67%, 37% 61%';
  const x = pitcher ? 46 : 64;
  return `<div class="face rival" style="position:relative;overflow:hidden;background-position:${(column * 100) / 3}% ${pitcher ? 100 : 0}%;background-color:${color};background-blend-mode:luminosity">
    <div style="position:absolute;inset:0;background:inherit;background-color:transparent;background-blend-mode:normal;clip-path:polygon(${face})"></div>
    <svg aria-hidden="true" viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%">
      <g transform="translate(${x} 12) skewX(${pitcher ? -10 : 10})">
        <rect x="-11" y="-9" width="22" height="18" rx="4" fill="${color}"/>
        <text y="7" text-anchor="middle" font-family="Georgia,serif" font-size="19" font-weight="900" stroke="#12182f" stroke-width="1.6" paint-order="stroke" fill="white">${code[0]}</text>
      </g>
    </svg>
  </div>`;
}

export function portrait(owner: boolean, pitcher: boolean, num: number, team = owner ? 0 : 1) {
  const blue = team === 0;
  if (team >= 6 && clubBranding[team]) return clubPortrait(team, pitcher, num);
  if (team > 1 && team < 6)
    return (
      '<div class="face rival" style="background-position:' +
      ((team - 2) * 100) / 3 +
      '% ' +
      (pitcher ? 100 : 0) +
      '%"></div>'
    );
  const duel = (blue && !pitcher && num === 7) || (!blue && pitcher);
  const x = duel
    ? Number(!blue) * 100
    : (100 / 3) *
      (blue
        ? pitcher
          ? Number(num === 21 || (num >= 60 && num % 2 === 0))
          : [6, 9, 25, 5].includes(num)
            ? [6, 9, 25, 5].indexOf(num)
            : num % 4
        : (num % 2) + 2);
  return (
    '<div class="face ' +
    (duel ? 'duel' : '') +
    '" style="background-position:' +
    x +
    '% ' +
    (pitcher || !blue ? 100 : 0) +
    '%"></div>'
  );
}
