// Tiny synthesized sound: no audio files, everything is a WebAudio oscillator, so
// the game stays offline and self-contained. Created lazily on the first gesture;
// silent until then, and M toggles it.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state !== 'running') return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted) this.setThrust(false);
      return muted;
    },
    get muted() { return muted; },
    log() { blip(660, 0.12, 'sine', 0.05); },
    mine() { blip(880 + Math.random() * 120, 0.05, 'triangle', 0.03); },
    dock() { blip(523, 0.15, 'sine', 0.07); setTimeout(() => blip(784, 0.2, 'sine', 0.07), 120); },
    hit() { blip(140, 0.25, 'sawtooth', 0.12); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'sine', 0.08), i * 140)); },
    lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'sine', 0.08), i * 180)); },
    setThrust(on) {
      if (muted) on = false;
      const ac = ensure();
      if (!ac || ac.state !== 'running') return;
      if (on && !thrustNodes) {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        g.gain.value = 0.0;
        g.gain.linearRampToValueAtTime(0.035, ac.currentTime + 0.1);
        osc.connect(g).connect(ac.destination);
        osc.start();
        thrustNodes = { osc, g };
      } else if (!on && thrustNodes) {
        const { osc, g } = thrustNodes;
        thrustNodes = null;
        g.gain.linearRampToValueAtTime(0.0, ac.currentTime + 0.08);
        setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 150);
      }
    },
  };
}
