/** Original Web Audio ambience for the solar-system introduction. */
export type AmbientLevel = 0 | 1 | 2 | 3;

export interface AmbientScore {
  start: () => Promise<boolean>;
  setMuted: (muted: boolean) => void;
  setLevel: (level: AmbientLevel) => void;
  stop: (fadeSeconds?: number) => void;
  onStateChange: (cb: (running: boolean) => void) => void;
}

interface Options {
  muted?: boolean;
}

const LEVEL_VOLUME: Record<AmbientLevel, number> = { 0: 0.16, 1: 0.2, 2: 0.24, 3: 0.19 };

/**
 * Builds a quiet, original ambient pad with oscillators after a user gesture.
 * No recorded music or external audio asset is loaded.
 */
export const createAmbientScore = (options: Options = {}): AmbientScore | null => {
  const AudioContextConstructor = window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return null;

  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = Boolean(options.muted);
  let level: AmbientLevel = 0;
  let stopped = false;
  let listener: ((running: boolean) => void) | undefined;
  let oscillators: OscillatorNode[] = [];

  const targetVolume = () => (muted ? 0 : LEVEL_VOLUME[level]);
  const fadeTo = (value: number, seconds: number) => {
    if (!context || !master) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(value, now, Math.max(0.015, seconds / 4));
  };

  return {
    async start() {
      if (stopped || muted) return false;
      try {
        if (!context) {
          context = new AudioContextConstructor();
          master = context.createGain();
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 780;
          filter.Q.value = 0.25;
          master.gain.value = 0;
          filter.connect(master);
          master.connect(context.destination);

          // A slow, consonant D-based pad. Slight detuning and restrained levels
          // create movement without relying on any recorded soundtrack.
          const notes: Array<{ frequency: number; type: OscillatorType; gain: number; detune: number }> = [
            { frequency: 73.42, type: 'sine', gain: 0.34, detune: -3 },
            { frequency: 110, type: 'sine', gain: 0.2, detune: 2 },
            { frequency: 146.83, type: 'triangle', gain: 0.09, detune: -2 },
            { frequency: 220, type: 'sine', gain: 0.045, detune: 3 },
          ];

          for (const note of notes) {
            const oscillator = context.createOscillator();
            const voiceGain = context.createGain();
            oscillator.type = note.type;
            oscillator.frequency.value = note.frequency;
            oscillator.detune.value = note.detune;
            voiceGain.gain.value = note.gain;
            oscillator.connect(voiceGain);
            voiceGain.connect(filter);
            oscillator.start();
            oscillators.push(oscillator);
          }
        }

        if (context.state !== 'running') await context.resume();
        fadeTo(targetVolume(), 2.4);
        listener?.(context.state === 'running');
        return context.state === 'running';
      } catch {
        listener?.(false);
        return false;
      }
    },
    setMuted(next) {
      muted = next;
      fadeTo(targetVolume(), 0.35);
    },
    setLevel(next) {
      level = next;
      fadeTo(targetVolume(), 1.8);
    },
    stop(fadeSeconds = 1.2) {
      if (stopped) return;
      stopped = true;
      if (!context || !master) {
        listener?.(false);
        return;
      }
      const activeContext = context;
      fadeTo(0, fadeSeconds);
      const finish = () => {
        oscillators.forEach((oscillator) => {
          try { oscillator.stop(); } catch { /* already stopped */ }
          oscillator.disconnect();
        });
        oscillators = [];
        master?.disconnect();
        master = null;
        listener?.(false);
        void activeContext.close().catch(() => undefined);
        context = null;
      };
      window.setTimeout(finish, Math.max(0, fadeSeconds * 1000));
    },
    onStateChange(cb) {
      listener = cb;
    },
  };
};
