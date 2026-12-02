const CUES = {
  shoot: [[570, 290, .065, .035, 'triangle']],
  kill: [[208, 83, .12, .07, 'triangle']],
  pickup: [[587, 880, .12, .075, 'sine'], [880, 1175, .14, .065, 'sine', .07]],
  hit: [[170, 43, .34, .13, 'sawtooth']],
  shield: [[990, 392, .28, .13, 'triangle']],
  bomb: [[125, 28, .58, .23, 'sine'], [360, 94, .38, .09, 'triangle']],
  clear: [[392, 392, .14, .1, 'triangle'], [523, 523, .15, .09, 'triangle', .10], [659, 784, .36, .1, 'triangle', .20]],
  boss: [[110, 55, .58, .15, 'sawtooth']],
  over: [[330, 262, .3, .09, 'triangle'], [220, 110, .64, .11, 'triangle', .23]]
};

export function createAudio() {
  let context;
  let bus;
  let muted = false;

  function unlock() {
    if (muted || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      bus = context.createGain();
      bus.gain.value = .42;
      bus.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function play(events) {
    if (muted || context?.state !== 'running') return;
    for (const event of new Set(events)) {
      for (const [from, to, duration, volume, waveform, delay = 0] of CUES[event] ?? []) {
        const start = context.currentTime + delay;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = waveform;
        oscillator.frequency.setValueAtTime(from, start);
        oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + .009);
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
        oscillator.connect(gain).connect(bus);
        oscillator.start(start);
        oscillator.stop(start + duration);
      }
    }
  }

  return {
    unlock, play,
    toggle() {
      muted = !muted;
      if (bus) bus.gain.setTargetAtTime(muted ? 0 : .42, context.currentTime, .015);
      if (!muted) unlock();
      return muted;
    }
  };
}
