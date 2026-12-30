// Plays the voices of a shared world, each as loud as it is told to (hearing.ts). An audio element does that by itself (its `volume`), which
// also keeps the browser's echo cancellation. On iPhones and iPads a page cannot set it (`volume` stays 1): there the voice goes through a
// Web Audio gain instead, which iOS only starts from a tap, so the tap that turns voice on prepares it (`unlock`).

/** one friend's voice, being played */
export interface VoiceSound {
  /** 0 silent, 1 full */
  volume(v: number): void;
  stop(): void;
}

export class VoicePlayer {
  private ctx: AudioContext | null = null;
  /** turned down when the shared world opens and read when voice is turned on: a browser that does not let a page do that has undone it by then */
  private probe = typeof Audio === 'undefined' ? null : new Audio();

  constructor() {
    if (this.probe) this.probe.volume = 0.5;
  }

  /** From the tap that turns voice on. Does nothing where an audio element can be turned down. */
  unlock() {
    if (this.ctx || !this.probe || this.probe.volume === 0.5 || typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
      void this.ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
  }

  play(stream: MediaStream, loud: number): VoiceSound {
    const a = new Audio();
    a.autoplay = true;
    a.setAttribute('playsinline', '');
    a.srcObject = stream;
    const ctx = this.ctx;
    let gain: GainNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    if (ctx) {
      try {
        source = ctx.createMediaStreamSource(stream);
        gain = ctx.createGain();
        source.connect(gain).connect(ctx.destination);
        // the element stays, silent: some browsers only decode a call that an element plays
        a.muted = true;
      } catch {
        gain = null;
      }
    }
    const volume = (v: number) => {
      if (gain) {
        gain.gain.value = v;
        // a phone call or the lock screen stops it
        if (ctx!.state !== 'running') void ctx!.resume().catch(() => undefined);
        return;
      }
      a.volume = v;
      // where `volume` does nothing and there is no gain either, out of earshot is at least silent
      a.muted = v === 0;
    };
    volume(loud);
    void a.play().catch(() => undefined);
    return {
      volume,
      stop() {
        source?.disconnect();
        gain?.disconnect();
        a.pause();
        a.srcObject = null;
      },
    };
  }

  close() {
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}
