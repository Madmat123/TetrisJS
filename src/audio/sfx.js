let ctx = null;

function getAudio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(ac, freq, duration, type = 'square', gain = 0.06, delay = 0) {
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  unlocked: false,
  unlock() {
    sfx.unlocked = true;
  },
  move() {
    const ac = getAudio();
    if (!ac || !sfx.unlocked) return;
    tone(ac, 320 + Math.random() * 60, 0.04, 'square', 0.025);
  },
  rotate() {
    const ac = getAudio();
    if (!ac || !sfx.unlocked) return;
    tone(ac, 520, 0.05, 'triangle', 0.04);
  },
  drop() {
    const ac = getAudio();
    if (!ac || !sfx.unlocked) return;
    tone(ac, 140, 0.08, 'sawtooth', 0.05);
  },
  hold() {
    const ac = getAudio();
    if (!ac || !sfx.unlocked) return;
    tone(ac, 660, 0.08, 'triangle', 0.05);
    tone(ac, 880, 0.1, 'triangle', 0.05, 0.07);
  },
  clear(count) {
    const ac = getAudio();
    if (!ac || !sfx.unlocked) return;
    const base = [660, 880, 1100, 1320][Math.min(3, count - 1)];
    for (let i = 0; i < count; i++) {
      tone(ac, base * Math.pow(1.5, i), 0.12, 'triangle', 0.06, i * 0.06);
    }
  },
  levelUp() {
    const ac = getAudio();
    if (!ac || !sfx.unlocked) return;
    tone(ac, 523, 0.12, 'triangle', 0.06);
    tone(ac, 659, 0.12, 'triangle', 0.06, 0.12);
    tone(ac, 784, 0.2, 'triangle', 0.06, 0.24);
  },
  gameOver() {
    const ac = getAudio();
    if (!ac || !sfx.unlocked) return;
    [440, 349, 262, 196].forEach((f, i) => tone(ac, f, 0.22, 'sawtooth', 0.07, i * 0.16));
  },
};