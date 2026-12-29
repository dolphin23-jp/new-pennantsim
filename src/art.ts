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
export function portrait(blue: boolean, pitcher: boolean, num: number, team = 0) {
  if (team > 1)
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
