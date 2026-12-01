// Sound made in code with WebAudio: short synthesized blips for shots, explosions, power-ups,
// the boss alarm and game over. No audio files, no network. The context starts on the first
// user gesture, as browsers require; M mutes everything.

export function createSoundBank() {
  let ctx = null;
  let master = null;
  let muted = false;
  let lastShotAt = 0;

  function ensureContext() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freqStart, freqEnd, seconds, type, volume, delay = 0) {
    if (muted || !ensureContext()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noiseBurst(seconds, volume, delay = 0, lowpassHz = 900) {
    if (muted || !ensureContext()) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpassHz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      const now = performance.now();
      if (now - lastShotAt < 45) return;
      lastShotAt = now;
      tone(880, 320, 0.09, 'square', 0.10);
    },
    enemyHit() {
      tone(300, 140, 0.07, 'triangle', 0.12);
    },
    explode() {
      noiseBurst(0.28, 0.30, 0, 1100);
      tone(160, 40, 0.28, 'sawtooth', 0.16);
    },
    bigExplode() {
      noiseBurst(0.7, 0.45, 0, 700);
      tone(120, 28, 0.7, 'sawtooth', 0.24);
    },
    playerDown() {
      noiseBurst(0.5, 0.4, 0, 800);
      tone(520, 60, 0.55, 'sawtooth', 0.22);
    },
    graze() {
      tone(1400, 1900, 0.08, 'sine', 0.10);
    },
    powerup() {
      tone(660, 660, 0.09, 'square', 0.12);
      tone(880, 880, 0.09, 'square', 0.12, 0.08);
      tone(1320, 1320, 0.14, 'square', 0.12, 0.16);
    },
    bomb() {
      noiseBurst(0.9, 0.5, 0, 500);
      tone(90, 30, 0.9, 'sine', 0.35);
    },
    bossAlarm() {
      tone(196, 196, 0.22, 'sawtooth', 0.16);
      tone(196, 196, 0.22, 'sawtooth', 0.16, 0.3);
      tone(262, 262, 0.34, 'sawtooth', 0.16, 0.6);
    },
    roundClear() {
      tone(523, 523, 0.1, 'triangle', 0.14);
      tone(659, 659, 0.1, 'triangle', 0.14, 0.1);
      tone(784, 784, 0.2, 'triangle', 0.16, 0.2);
    },
    gameOver() {
      tone(392, 392, 0.25, 'triangle', 0.18);
      tone(330, 330, 0.25, 'triangle', 0.18, 0.26);
      tone(262, 196, 0.6, 'triangle', 0.2, 0.52);
    },
  };
}
