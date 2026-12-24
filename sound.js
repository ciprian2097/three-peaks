// Tiny synthesised sounds, so there are no audio files to download.
let ctx = null;
export const audio = { on: true };

function tone(freq, at = 0, length = 0.16, gain = 0.09, type = "triangle") {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + length + 0.02);
}
function swish() {
  const n = Math.floor(ctx.sampleRate * 0.07), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b;
  fl.type = "bandpass";
  fl.frequency.value = 2400;
  g.gain.value = 0.22;
  s.connect(fl).connect(g).connect(ctx.destination);
  s.start();
}
// A major pentatonic scale: each card in a streak climbs one step.
const STEPS = [0, 2, 4, 7, 9];
const note = (n) => 392 * 2 ** ((Math.floor(n / 5) * 12 + STEPS[n % 5]) / 12);

const sounds = {
  card: (streak) => { swish(); tone(note(Math.min(streak - 1, 11))); },
  draw: swish,
  no: () => tone(150, 0, 0.12, 0.08, "sine"),
  gift: () => [4, 6, 8].forEach((n, i) => tone(note(n), i * 0.07)),
  win: () => [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => tone(note(n), i * 0.1, 0.4, 0.1)),
};

export function play(name, arg) {
  if (!audio.on) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== "running") ctx.resume();
    sounds[name](arg);
  } catch {
    /* no audio on this device: the game stays silent */
  }
}
