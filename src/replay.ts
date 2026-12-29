import { icon } from './art';
import { type Angle, type Clip, sampleClip } from './broadcast';
import { select } from './hud';
import type { View } from './view';
import type { sound } from './audio';
import { current } from './engine';
import './replay.css';

type Cue = Parameters<typeof sound>[0];
const options = [
  ['homer', '本塁打'],
  ['double', '併殺'],
  ['tag', '本塁返球'],
];
const angles: Angle[] = ['放送席', '打者側', '上空'];
const rates = [1, 0.5, 0.25];
export function hitStats(clip: Clip) {
  const { exitSpeed, angle, distance } = clip.flight;
  const stat = (label: string, value: number, unit: string) =>
    '<span>' + label + '<b>' + Math.round(value) + '</b>' + unit + '</span>';
  return (
    '<div class="measure">' +
    stat('打球速度', exitSpeed, 'km/h') +
    stat('打ち出し角', angle, '°') +
    (clip.homer ? stat('推定飛距離', distance, 'm') : '') +
    '</div>'
  );
}

export class Replay {
  private clip: Clip;
  private t = 0;
  private angle = 0;
  private rate = 0;
  private paused = false;
  private range!: HTMLInputElement;
  private clock!: HTMLElement;
  private shown = -Infinity;
  private lastWidth = -1;
  private lastHeight = -1;
  constructor(
    private view: View,
    private last: Clip | undefined,
    private fx: (cue: Cue) => void,
  ) {
    document.body.classList.add('replaying');
    this.clip = last ?? sampleClip('homer');
    this.mount(last ? 'last' : 'homer');
  }
  private mount(id: string) {
    this.t = this.clip.start;
    this.shown = -Infinity;
    this.paused = false;
    const clip = this.clip;
    const game = clip.season.game;
    const title =
      id === 'last'
        ? clip.practice
          ? '練習'
          : game.inning + '回' + (game.top ? '表' : '裏')
        : '見本';
    const clips = this.last ? [['last', '直前のプレー'], ...options] : options;
    const { batter, pitcher } = current(clip.season);
    select('#overlay').innerHTML = `
    <div class="reelLogo"><strong>REPLAY</strong><span>${title}</span>${clip.label}</div>
    <button class="playHelp" data-action="leaveReel">試合に戻る ${icon('X', 16)}</button>
    <div class="readout"><div class="versus">${batter.name} <em>VS</em> ${pitcher.name}</div>${hitStats(clip)}</div>`;
    select('#console').innerHTML = `
    <div class="reelDeck">
      <div class="transport">
        <button data-action="toggleReel"></button>
        <input aria-label="リプレイの再生位置" type="range" min="${clip.start}" max="${clip.end}" step="0.001">
        <output></output>
        <button data-action="rate">${rates[this.rate]}倍速</button>
        <button data-action="angle">${icon('Camera', 17)}${angles[this.angle]}</button>
      </div>
      <div class="scenes">${clips.map(([key, text]) => '<button data-action="clip-' + key + '" aria-pressed="' + (id === key) + '">' + text + '</button>').join('')}</div>
    </div>`;
    this.range = select<HTMLInputElement>('.reelDeck input');
    this.clock = select('.reelDeck output');
    this.range.oninput = () => {
      this.t = this.range.valueAsNumber;
      this.paused = true;
      this.button();
    };
    this.button();
  }
  private button() {
    const btn = select('[data-action="toggleReel"]');
    btn.innerHTML = icon(
      this.t >= this.clip.end ? 'RotateCcw' : this.paused ? 'Play' : 'Pause',
      19,
    );
    btn.setAttribute(
      'aria-label',
      this.t >= this.clip.end ? '最初から再生' : this.paused ? '再生' : '一時停止',
    );
  }
  control(name: string) {
    if (name === 'toggleReel') {
      if (this.t >= this.clip.end) this.t = this.clip.start;
      this.paused = !this.paused;
      this.button();
    } else if (name === 'rate') {
      this.rate = (this.rate + 1) % rates.length;
      select('[data-action="rate"]').textContent = rates[this.rate] + '倍速';
    } else if (name === 'angle') {
      this.angle = (this.angle + 1) % angles.length;
      this.shown = -Infinity;
      select('[data-action="angle"]').innerHTML = icon('Camera', 17) + angles[this.angle];
    } else if (name.startsWith('clip-')) {
      const id = name.slice(5) as Parameters<typeof sampleClip>[0] | 'last';
      this.clip = id === 'last' ? this.last! : sampleClip(id);
      this.mount(id);
    } else return false;
    return true;
  }
  tick(dt: number) {
    const { clip } = this;
    if (!this.paused) {
      const then = this.t;
      this.t = Math.min(clip.end, then + dt * rates[this.rate]);
      const crossing = (event: number) => then < event && this.t >= event;
      if (crossing(-clip.pitchTravel)) this.fx('throw');
      if (crossing(-0.14)) this.fx('swing');
      if (crossing(0)) this.fx(clip.flight.angle < 0 ? 'tap' : 'bat');
      if (clip.frames.length && then >= 0) {
        const a = clip.sample(then)!,
          b = clip.sample(this.t)!;
        if (b.stage !== a.stage) {
          if (b.stage === 'throw') this.fx('throw');
          else if (a.stage === 'throw' || a.stage === 'chase') this.fx('catch');
        }
        if (
          b.runners.some((r) => r.action === 'slide') &&
          !a.runners.some((r) => r.action === 'slide')
        )
          this.fx('slide');
      }
      if (clip.homer && crossing(clip.end - 0.68)) this.fx('cheer');
      if (this.t >= clip.end) {
        this.paused = true;
        this.button();
      }
    }
    if (this.shown === this.t && innerWidth === this.lastWidth && innerHeight === this.lastHeight)
      return;
    this.lastWidth = innerWidth;
    this.lastHeight = innerHeight;
    this.shown = this.t;
    this.range.value = String(this.t);
    this.range.style.setProperty(
      '--played',
      (100 * (this.t - clip.start)) / (clip.end - clip.start) + '%',
    );
    this.clock.textContent =
      (this.t - clip.start).toFixed(1) + ' / ' + (clip.end - clip.start).toFixed(1) + ' s';
    this.view.film(clip.shot(this.t, angles[this.angle]));
  }
}
