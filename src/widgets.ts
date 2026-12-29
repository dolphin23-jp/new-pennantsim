import { icon, type Icon } from './art';
import type { Team } from './engine';
export const format = (n: number) => n.toLocaleString('ja-JP');
export const money = (n: number) =>
  (n >= 10000 ? Math.floor(n / 10000) + '億' : '') +
  (n % 10000 || !n ? format(n % 10000) + '万' : '') +
  '円';
export const title = (key: Icon, label: string, action = '', link = '', extra = '') =>
  `<div class="strip"><h2>${icon(key, 20)}${label}</h2>${extra}${action ? button(action, link + icon('ChevronRight', 15), 'more') : ''}</div>`;
export const button = (action: string, label: string, cls = '', disabled = false) =>
  `<button class="${cls}" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
export const mark = (t: Team) => `<i class="mark" style="--c:${t.color}">${t.logo}</i>`;
