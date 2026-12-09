type SoundEffect =
  | 'click'
  | 'move'
  | 'score'
  | 'merge'
  | 'shoot'
  | 'hit'
  | 'flag'
  | 'win'
  | 'gameover';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(effect: SoundEffect) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (effect) {
      case 'click':
        this.tone(ctx, 520, 440, 0.05, 'triangle', 0.06, now);
        break;
      case 'move':
        this.tone(ctx, 280, 340, 0.06, 'sine', 0.05, now);
        break;
      case 'score':
        this.tone(ctx, 587, 880, 0.12, 'triangle', 0.09, now);
        break;
      case 'merge':
        this.tone(ctx, 440, 660, 0.11, 'sine', 0.09, now);
        break;
      case 'shoot':
        this.tone(ctx, 640, 220, 0.08, 'square', 0.04, now);
        break;
      case 'hit':
        this.tone(ctx, 180, 75, 0.14, 'sawtooth', 0.07, now);
        break;
      case 'flag':
        this.tone(ctx, 740, 740, 0.07, 'triangle', 0.07, now);
        break;
      case 'win':
        this.tone(ctx, 523.25, 523.25, 0.1, 'triangle', 0.09, now);
        this.tone(ctx, 659.25, 659.25, 0.1, 'triangle', 0.09, now + 0.09);
        this.tone(ctx, 783.99, 1046.5, 0.22, 'triangle', 0.1, now + 0.18);
        break;
      case 'gameover':
        this.tone(ctx, 320, 240, 0.14, 'sawtooth', 0.07, now);
        this.tone(ctx, 220, 110, 0.25, 'sawtooth', 0.08, now + 0.14);
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }
}

export const sound = new SoundEngine();
