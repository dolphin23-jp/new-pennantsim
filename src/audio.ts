// Short, non-musical cues. Keep sound variation separate from the game's RNG.
type Cue =
  'bat' | 'tap' | 'swing' | 'catch' | 'click' | 'crowd' | 'cheer' | 'throw' | 'bounce' | 'slide';
let audio: AudioContext | undefined;
let output: GainNode | undefined;
let grain: AudioBuffer | undefined;
let seed = 17;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

// Reuse a noise bed, taking a different offset for each surface and each ear.
function texture(a: AudioContext) {
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * 1.87), a.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * random() - 1;
  return buffer;
}

export function muteSound() {
  if (!audio || !output) return;
  // Fade the old bus so a quick unmute never revives an earlier cheer.
  output.gain.setTargetAtTime(0, audio.currentTime, 0.004);
  output = undefined;
}

export function sound(name: Cue, strength = 1, pan = 0) {
  if (!window.AudioContext || strength <= 0) return;
  try {
    audio ??= new AudioContext({ latencyHint: 'interactive' });
  } catch {
    return;
  }
  const a = audio;
  if (a.state === 'suspended') void a.resume().catch(() => {});
  if (!output) {
    output = a.createGain();
    output.gain.value = 0.78;
    output.connect(a.destination);
  }
  const bus = output;
  const bed = (grain ??= texture(a));
  const t = a.currentTime;
  const variation = 0.94 + random() * 0.12;

  // Each layer has a separate attack and decay. Low damped resonances supply
  // the body of the impact beneath the short bursts of surface noise.
  function layer(
    source: AudioNode,
    start: number,
    duration: number,
    level: number,
    attack: number,
    side = 0,
    hold = 0,
  ) {
    const env = a.createGain();
    const peak = level * Math.min(strength, 1);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(peak, start + attack);
    if (hold) env.gain.linearRampToValueAtTime(peak * 0.66, start + hold);
    env.gain.exponentialRampToValueAtTime(0.00001, start + duration);
    source.connect(env);
    const p = Math.max(-1, Math.min(1, pan + side));
    if (p && a.createStereoPanner) {
      const stereo = a.createStereoPanner();
      stereo.pan.value = p;
      env.connect(stereo).connect(bus);
    } else env.connect(bus);
  }

  function noise(
    freq: number,
    end: number,
    duration: number,
    level: number,
    attack = 0.001,
    delay = 0,
    side = 0,
    hold = 0,
    q = 1.05,
  ) {
    const start = t + delay;
    const src = a.createBufferSource();
    src.buffer = bed;
    src.loop = true;
    const filter = a.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq * variation, start);
    filter.frequency.exponentialRampToValueAtTime(end * variation, start + duration);
    layer(src.connect(filter), start, duration, level, attack, side, hold);
    src.start(start, random() * bed.duration);
    src.stop(start + duration);
  }

  function impact(freq: number, end: number, duration: number, level: number) {
    const src = a.createOscillator();
    src.frequency.setValueAtTime(freq * variation, t);
    src.frequency.exponentialRampToValueAtTime(end * variation, t + duration * 0.4);
    layer(src, t, duration, level, 0.001);
    src.start(t);
    src.stop(t + duration);
  }

  switch (name) {
    case 'click':
      noise(2480, 1640, 0.078, 0.28);
      break;
    case 'bat':
    case 'tap': {
      const hard = name === 'bat';
      impact(hard ? 420 : 690, hard ? 240 : 370, 0.127, hard ? 0.42 : 0.19);
      impact(1440, 870, 0.046, hard ? 0.23 : 0.13);
      noise(4350, 1800, 0.086, hard ? 0.8 : 0.4);
      noise(1080, 620, 0.185, hard ? 0.62 : 0.21, 0.002);
      if (hard) {
        // First reflections from the dugout and backstop.
        noise(1650, 610, 0.18, 0.2, 0.003, 0.048, -0.46);
        noise(1050, 680, 0.26, 0.15, 0.006, 0.087, 0.35);
      }
      break;
    }
    case 'catch':
      impact(206, 81, 0.16, 0.39);
      noise(488, 271, 0.2, 1.18);
      noise(2710, 1210, 0.098, 0.48);
      noise(1130, 780, 0.14, 0.31, 0.003, 0.028);
      break;
    case 'throw':
      noise(1250, 305, 0.39, 0.36, 0.137);
      noise(3210, 650, 0.27, 0.09, 0.09, 0.07);
      break;
    case 'swing':
      noise(1850, 234, 0.23, 0.46, 0.073, 0, -0.4);
      noise(1200, 270, 0.18, 0.33, 0.035, 0.058, 0.48);
      break;
    case 'bounce':
      impact(235, 134, 0.09, 0.18);
      noise(715, 438, 0.12, 0.44);
      noise(2370, 1120, 0.093, 0.19);
      break;
    case 'slide':
      impact(120, 61, 0.19, 0.13);
      noise(770, 320, 0.52, 0.37, 0.038, 0, 0, 0.19);
      noise(3330, 1420, 0.55, 0.19, 0.075, 0, 0, 0.2);
      for (let i = 0; i < 7; i++)
        noise(2300 + random() * 2500, 1400, 0.046, 0.13, 0.001, 0.025 + i * 0.043);
      break;
    case 'cheer':
    case 'crowd': {
      // Independent sections of the stands, with a staggered swell. Higher
      // voices and scattered claps carry over the low murmur for big plays.
      const big = name === 'cheer';
      const duration = big ? 3.25 : 1.88;
      const level = big ? 0.52 : 0.27;
      for (const side of [-0.66, 0.66]) {
        const delay = random() * 0.088;
        noise(540, 845, duration, level, 0.34, delay, side, duration * 0.39, 2.6);
        noise(1220, 1920, duration * 0.88, level * 0.49, 0.24, delay, side, duration * 0.3, 2.1);
        noise(2600, 1830, duration, level * 0.2, 0.43, delay, side, duration * 0.36);
        if (big) noise(780, 1530, 1.84, 0.45, 0.25, delay + 0.14, side, 0.85, 12);
      }
      for (let i = 0; i < (big ? 17 : 6); i++) {
        const delay = 0.33 + (i + random()) * 0.096;
        noise(1500 + random() * 1200, 1250, 0.11, level * 0.23, 0.002, delay, random() * 2 - 1);
      }
      break;
    }
  }
}
