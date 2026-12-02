export function createArcadeSynth() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      ctx = new AudioCtor();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freqStart, freqEnd, duration, type, volume, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function unlockAudio() {
    ensureContext();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    return muted;
  }

  function playLaserSound(tier) {
    const base = 520 + tier * 95;
    playTone(base, base * 0.42, 0.065, 'square', 0.035);
  }

  function playDashSound() {
    playTone(260, 880, 0.11, 'triangle', 0.07);
    playTone(640, 220, 0.09, 'sawtooth', 0.03, 0.02);
  }

  function playHitSound() {
    playTone(300, 140, 0.045, 'square', 0.03);
  }

  function playExplosionSound(isBoss) {
    playTone(isBoss ? 150 : 210, 36, isBoss ? 0.34 : 0.16, 'sawtooth', isBoss ? 0.12 : 0.075);
  }

  function playPickupSound(combo) {
    const root = 520 + Math.min(combo, 8) * 55;
    playTone(root, root * 1.25, 0.06, 'triangle', 0.065);
    playTone(root * 1.5, root * 1.85, 0.08, 'sine', 0.05, 0.045);
  }

  function playRepairSound() {
    playTone(440, 554, 0.09, 'triangle', 0.08);
    playTone(554, 659, 0.11, 'triangle', 0.08, 0.07);
    playTone(659, 880, 0.16, 'sine', 0.08, 0.14);
  }

  function playWaveFanfare() {
    playTone(392, 392, 0.09, 'square', 0.045);
    playTone(523, 523, 0.09, 'square', 0.045, 0.09);
    playTone(659, 784, 0.18, 'triangle', 0.06, 0.18);
  }

  function playDamageSound() {
    playTone(180, 55, 0.22, 'sawtooth', 0.11);
    playTone(130, 48, 0.24, 'square', 0.07, 0.04);
  }

  function playGameOverSound() {
    playTone(392, 311, 0.18, 'sawtooth', 0.08);
    playTone(311, 233, 0.22, 'sawtooth', 0.08, 0.18);
    playTone(233, 110, 0.38, 'triangle', 0.09, 0.38);
  }

  function processWorldAudio(events, world) {
    if (events.shot) playLaserSound(world.player.weaponTier);
    if (events.dash) playDashSound();
    if (events.hit) playHitSound();
    if (events.explosion) playExplosionSound(events.bossKill);
    if (events.pickup) playPickupSound(world.combo);
    if (events.repair) playRepairSound();
    if (events.wave) playWaveFanfare();
    if (events.damage) playDamageSound();
    if (events.gameover) playGameOverSound();
  }

  return {
    unlockAudio,
    setMuted,
    isMuted: () => muted,
    processWorldAudio,
  };
}
