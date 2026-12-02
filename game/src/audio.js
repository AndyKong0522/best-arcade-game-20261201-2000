const cues = {
  shoot: [[570, 290, 0.065, 0.035, 'triangle']],
  kill: [[208, 83, 0.12, 0.07, 'triangle']],
  pickup: [[587, 880, 0.12, 0.075, 'sine'], [880, 1175, 0.14, 0.065, 'sine', 0.07]],
  hit: [[170, 43, 0.34, 0.13, 'sawtooth']],
  shield: [[990, 392, 0.28, 0.13, 'triangle']],
  bomb: [[125, 28, 0.58, 0.23, 'sine'], [360, 94, 0.38, 0.09, 'triangle']],
  clear: [
    [392, 392, 0.14, 0.1, 'triangle'],
    [523, 523, 0.15, 0.09, 'triangle', 0.10],
    [659, 784, 0.36, 0.1, 'triangle', 0.20],
  ],
  boss: [[110, 55, 0.58, 0.15, 'sawtooth']],
  over: [[330, 262, 0.3, 0.09, 'triangle'], [220, 110, 0.64, 0.11, 'triangle', 0.23]],
};

const createAudio = () => {
  let context;
  let bus;
  let muted = false;
  const masterVolume = 0.42;

  const unlock = () => {
    if (muted) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      bus = context.createGain();
      bus.gain.value = masterVolume;
      bus.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  };

  const tone = ([from, to, length, volume, shape, delay = 0], now) => {
    const start = now + delay;
    const finish = start + length;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, finish);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, finish);
    oscillator.connect(gain);
    gain.connect(bus);
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      gain.disconnect();
    }, { once: true });
    oscillator.start(start);
    oscillator.stop(finish);
  };

  const play = (events) => {
    if (muted || context?.state !== 'running') return;
    const now = context.currentTime;
    for (const cue of new Set(events)) {
      for (const note of cues[cue] ?? []) tone(note, now);
    }
  };

  const toggle = () => {
    muted = !muted;
    if (bus) {
      const now = context.currentTime;
      const volume = bus.gain;
      volume.cancelScheduledValues(now);
      volume.setValueAtTime(volume.value, now);
      volume.linearRampToValueAtTime(muted ? 0 : masterVolume, now + 0.015);
    }
    if (!muted) unlock();
    return muted;
  };

  return { unlock, play, toggle };
};

export { createAudio };
