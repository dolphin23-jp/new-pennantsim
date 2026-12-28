// Short, non-musical physical cues. No external sound fetches.
let audio: AudioContext | undefined;
export function sound(name: 'bat' | 'catch' | 'click' | 'crowd' | 'throw') {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  const a = audio;
  const start = a.currentTime;
  const noise = (duration: number, frequency: number, volume: number, rise = 0.002) => {
    const b = a.createBuffer(1, Math.ceil(duration * a.sampleRate), a.sampleRate);
    const samples = b.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = b;
    const filter = a.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    const out = a.createGain();
    out.gain.setValueAtTime(0, start);
    out.gain.linearRampToValueAtTime(volume, start + rise);
    out.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(filter).connect(out).connect(a.destination);
    src.start();
  };
  if (name === 'crowd') {
    noise(2.6, 900, 0.35, 0.53);
    noise(2, 2700, 0.07, 0.4);
  }
  if (name === 'throw') noise(0.5, 620, 0.25, 0.22);
  if (name === 'click') noise(0.083, 2150, 0.29);
  if (name === 'catch') {
    noise(0.23, 290, 1.7);
    noise(0.17, 1400, 0.45);
  }
  if (name === 'bat') {
    noise(0.29, 840, 1.3);
    noise(0.18, 4100, 0.77);
  }
}
