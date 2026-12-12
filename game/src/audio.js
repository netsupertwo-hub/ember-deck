// Synthesized sound: no audio files, everything is oscillators and noise.
// A soft pentatonic pluck for cards, a thud for hits, a chime for rewards,
// and a slow ember-crackle ambience under the title screen.

let ctx = null;
let muted = false;
let ambienceTimer = null;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.15, filterFreq = 900) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ac.destination);
  source.start();
}

export const sfx = {
  card() { tone(520, 0.09, 'triangle', 0.08, 760); },
  attack() { noiseBurst(0.14, 0.18, 1400); tone(160, 0.12, 'square', 0.05, 80); },
  block() { tone(300, 0.14, 'sine', 0.1, 220); },
  burn() { noiseBurst(0.3, 0.08, 2600); },
  hurt() { tone(200, 0.2, 'sawtooth', 0.08, 90); },
  enemyDown() { tone(440, 0.25, 'triangle', 0.1, 110); noiseBurst(0.25, 0.12, 700); },
  reward() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.09, null, i * 0.09)); },
  coin() { tone(1180, 0.08, 'square', 0.04); tone(1560, 0.14, 'square', 0.04, null, 0.06); },
  potion() { tone(400, 0.18, 'sine', 0.09, 900); },
  turn() { tone(360, 0.1, 'triangle', 0.06, 300); },
  victory() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.13)); },
  defeat() { [330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, null, i * 0.18)); },
  click() { tone(700, 0.05, 'triangle', 0.05); },
};

export function startAmbience() {
  if (ambienceTimer) return;
  const crackle = () => {
    if (!muted && Math.random() < 0.7) noiseBurst(0.05, 0.015, 3200);
    ambienceTimer = setTimeout(crackle, 300 + Math.random() * 900);
  };
  crackle();
}
