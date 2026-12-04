// Synthesised sound, nothing loaded: an engine hum that follows thrust, a
// scan ping, a discovery chime, a dock thud and a low-fuel alarm. The context
// starts on the first gesture; everything still reads with sound muted.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let muted = false;
  let alarmAt = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 55;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, dur, type, gain, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    /** Called every frame while flying: hum follows thrust and speed. */
    engine(thrusting, speed, now) {
      if (!ctx || muted || !engineGain) return;
      const target = thrusting ? 0.05 + (speed / 240) * 0.04 : 0.012;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engine.frequency.setTargetAtTime(55 + speed * 0.35, ctx.currentTime, 0.1);
      if (!thrusting) return;
      if (now - alarmAt > 2 && speed > 200) {
        alarmAt = now;
      }
    },
    scan() {
      blip(880, 0.5, 'sine', 0.12);
      blip(440, 0.6, 'sine', 0.08, 0.12);
    },
    discover() {
      blip(523, 0.25, 'triangle', 0.14);
      blip(659, 0.25, 'triangle', 0.14, 0.1);
      blip(784, 0.4, 'triangle', 0.14, 0.2);
    },
    dock() {
      blip(140, 0.25, 'sine', 0.2);
    },
    hit() {
      blip(90, 0.3, 'square', 0.12);
    },
    alarm() {
      blip(660, 0.15, 'square', 0.06);
      blip(520, 0.15, 'square', 0.06, 0.18);
    },
    over() {
      blip(392, 0.3, 'triangle', 0.12);
      blip(523, 0.3, 'triangle', 0.12, 0.15);
      blip(659, 0.5, 'triangle', 0.12, 0.3);
    },
  };
}
