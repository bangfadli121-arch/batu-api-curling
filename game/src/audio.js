// Tiny WebAudio rink: stone rumble, granite clack, broom hiss, crowd swell.
// Everything is synthesized; the game loads no sound files.
let ctx = null;
let rumbleGain = null;
let hissGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const loop = (type, freq, q) => {
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    return gain;
  };
  rumbleGain = loop("lowpass", 240, 0.7);
  hissGain = loop("bandpass", 2600, 0.8);
}

export function setSlideAudio(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
  hissGain.gain.setTargetAtTime(sweeping ? 0.11 : 0, t, 0.05);
}

export function clack(power) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(620 + Math.min(500, power * 2), t);
  osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
  gain.gain.setValueAtTime(Math.min(0.4, 0.08 + power / 420), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.16);
}

export function crowdSwell(big) {
  if (!ctx) return;
  const t = ctx.currentTime;
  [523, 659, 784].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t + i * 0.09);
    gain.gain.linearRampToValueAtTime(big ? 0.13 : 0.07, t + i * 0.09 + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.8);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + i * 0.09); osc.stop(t + i * 0.09 + 0.85);
  });
}
