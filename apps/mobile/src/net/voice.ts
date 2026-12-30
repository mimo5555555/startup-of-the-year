// Opt-in voice in a shared world (docs/SHARED_WORLD.md): WebRTC audio, one connection per pair of players, signalled through the relay.
// Nobody hears anybody until both of them turned voice on, and turning it off ends every call at once and releases the microphone.
// The sound goes straight from one player to the other: a call goes on while the relay's connection drops, comes back or is renewed.
// Both sides use the "perfect negotiation" pattern (the one with the larger id is polite), so offers crossing each other settle by themselves.
// How loud each voice plays here is set from outside (`setVolume`: shared.ts sets it by how far away the other player stands).
import { VoicePlayer, type VoiceSound } from './voicePlayer';

export type PeerVoice = 'connecting' | 'connected' | 'failed';
export type MicState = 'off' | 'asking' | 'on' | 'muted' | 'denied' | 'nomic' | 'unsupported' | 'error';

type Signal = { sdp: RTCSessionDescriptionInit } | { ice: RTCIceCandidateInit | null } | { end: true };

interface Peer {
  pc: RTCPeerConnection;
  state: PeerVoice;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  restarts: number;
  sound: VoiceSound | null;
}

export interface VoiceOptions {
  self: string;
  send(to: string, d: Signal): void;
  /** the STUN/TURN servers (GET /api/world) */
  ice(): Promise<RTCIceServer[]>;
  onPeer(pid: string, state: PeerVoice | null): void;
  onMic(state: MicState): void;
  /** this player's microphone level, 0 to 1, about ten times a second while voice is on */
  onLevel?(level: number): void;
  media?: Pick<MediaDevices, 'getUserMedia'> | null;
  RTC?: typeof RTCPeerConnection;
  /** plays the remote voices */
  player?: Pick<VoicePlayer, 'unlock' | 'play' | 'close'>;
}

export class VoiceMesh {
  mic: MicState = 'off';
  private stream: MediaStream | null = null;
  private servers: RTCIceServer[] | null = null;
  private peers = new Map<string, Peer>();
  /** the other players with voice on */
  private others = new Set<string>();
  /** how loud each of them plays here (1 until it is said) */
  private volumes = new Map<string, number>();
  private player: Pick<VoicePlayer, 'unlock' | 'play' | 'close'>;
  private meter: { ctx: AudioContext; timer: ReturnType<typeof setInterval> } | null = null;

  constructor(private o: VoiceOptions) {
    this.player = o.player ?? new VoicePlayer();
  }

  get on() {
    return this.mic === 'on' || this.mic === 'muted';
  }

  private setMic(s: MicState) {
    this.mic = s;
    this.o.onMic(s);
  }

  /** Asks for the microphone (the browser's own prompt) and calls everyone else whose voice is on. */
  async enable(): Promise<MicState> {
    if (this.on || this.mic === 'asking') return this.mic;
    // (still inside the tap: nothing has been waited for yet)
    this.player.unlock();
    const media = this.o.media === undefined ? (typeof navigator !== 'undefined' ? navigator.mediaDevices : null) : this.o.media;
    const RTC = this.o.RTC ?? (typeof RTCPeerConnection !== 'undefined' ? RTCPeerConnection : undefined);
    if (!media?.getUserMedia || !RTC) {
      this.setMic('unsupported');
      return this.mic;
    }
    this.setMic('asking');
    try {
      this.servers ??= await this.o.ice().catch(() => [{ urls: ['stun:stun.l.google.com:19302'] }]);
      this.stream = await media.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch (e) {
      const name = (e as { name?: string })?.name;
      this.setMic(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'nomic' : 'error');
      return this.mic;
    }
    this.setMic('on');
    this.startMeter();
    for (const pid of this.others) this.ensure(pid);
    return this.mic;
  }

  /** Ends every call and releases the microphone. */
  disable() {
    for (const pid of [...this.peers.keys()]) this.drop(pid, true);
    this.stopMeter();
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.player.close();
    if (this.mic !== 'off') this.setMic('off');
  }

  /** How loud `pid` plays here, 0 to 1. Kept for a call that starts later. */
  setVolume(pid: string, loud: number) {
    if (this.volumes.get(pid) === loud) return;
    this.volumes.set(pid, loud);
    this.peers.get(pid)?.sound?.volume(loud);
  }

  setMuted(muted: boolean) {
    if (!this.on) return;
    for (const t of this.stream?.getAudioTracks() ?? []) t.enabled = !muted;
    this.setMic(muted ? 'muted' : 'on');
  }

  /** Another player turned their voice on or off (or left: off). */
  setRemote(pid: string, on: boolean) {
    if (pid === this.o.self) return;
    if (on) {
      this.others.add(pid);
      if (this.on) this.ensure(pid);
    } else {
      this.others.delete(pid);
      this.volumes.delete(pid);
      this.drop(pid, false);
    }
  }

  /**
   * This player's connection to the relay came back, or `pid`'s did. A call that got through never needed it and simply goes on; one that had
   * not (or lost its way meanwhile) may have missed signals, so it starts again. The impolite side does that, as it does for a new call.
   */
  revive(pid: string) {
    if (this.peers.get(pid)?.polite === false && !this.alive(pid)) this.drop(pid, false);
    this.ensure(pid);
  }

  /** The call with them is up: they are there, whatever the relay knows. */
  alive(pid: string): boolean {
    return this.peers.get(pid)?.pc.connectionState === 'connected';
  }

  peerState(pid: string): PeerVoice | null {
    return this.peers.get(pid)?.state ?? null;
  }

  /** The audio each call has sent and received so far (bytes), and its state: what proves a call carries sound (the e2e test reads it). */
  async stats(): Promise<Record<string, { state: PeerVoice; sent: number; received: number; loud: number }>> {
    const out: Record<string, { state: PeerVoice; sent: number; received: number; loud: number }> = {};
    for (const [pid, p] of this.peers) {
      let sent = 0;
      let received = 0;
      try {
        (await p.pc.getStats()).forEach((r: { type?: string; kind?: string; bytesSent?: number; bytesReceived?: number }) => {
          if (r.type === 'outbound-rtp' && r.kind === 'audio') sent += r.bytesSent ?? 0;
          if (r.type === 'inbound-rtp' && r.kind === 'audio') received += r.bytesReceived ?? 0;
        });
      } catch {
        // the call ended meanwhile
      }
      out[pid] = { state: p.state, sent, received, loud: this.volumes.get(pid) ?? 1 };
    }
    return out;
  }

  /** the impolite side (the smaller id) starts each call; the polite one waits for its offer */
  private ensure(pid: string) {
    if (this.peers.has(pid) || !this.on || !this.others.has(pid) || this.o.self > pid) return;
    // (a call they still have from before is over: this side may have closed it while they could not be told)
    this.o.send(pid, { end: true });
    this.create(pid);
  }

  private create(pid: string): Peer {
    const RTC = (this.o.RTC ?? RTCPeerConnection) as typeof RTCPeerConnection;
    const pc = new RTC({ iceServers: this.servers ?? [] });
    const peer: Peer = { pc, state: 'connecting', polite: this.o.self > pid, makingOffer: false, ignoreOffer: false, restarts: 0, sound: null };
    this.peers.set(pid, peer);
    this.o.onPeer(pid, 'connecting');
    for (const t of this.stream?.getAudioTracks() ?? []) pc.addTrack(t, this.stream!);
    pc.onicecandidate = (e) => this.o.send(pid, { ice: e.candidate ? e.candidate.toJSON() : null });
    pc.onnegotiationneeded = async () => {
      try {
        peer.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription) this.o.send(pid, { sdp: pc.localDescription.toJSON() });
      } catch {
        // the next negotiation retries
      } finally {
        peer.makingOffer = false;
      }
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      peer.sound?.stop();
      peer.sound = this.player.play(stream, this.volumes.get(pid) ?? 1);
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'connected') this.setPeer(pid, peer, 'connected');
      else if (s === 'failed') {
        // one fresh try at finding a route (the impolite side restarts; the polite side answers), then it is reported as failed
        if (peer.restarts < 1 && !peer.polite) {
          peer.restarts++;
          pc.restartIce();
        } else this.setPeer(pid, peer, 'failed');
      } else if (s === 'connecting' || s === 'new') this.setPeer(pid, peer, 'connecting');
    };
    return peer;
  }

  private setPeer(pid: string, peer: Peer, state: PeerVoice) {
    if (peer.state === state || this.peers.get(pid) !== peer) return;
    peer.state = state;
    this.o.onPeer(pid, state);
  }

  private drop(pid: string, tell: boolean) {
    const peer = this.peers.get(pid);
    if (!peer) return;
    this.peers.delete(pid);
    peer.sound?.stop();
    try {
      peer.pc.close();
    } catch {
      // closed
    }
    if (tell) this.o.send(pid, { end: true });
    this.o.onPeer(pid, null);
  }

  /** A signal from another player, through the relay. */
  async signal(from: string, d: unknown) {
    if (!d || typeof d !== 'object') return;
    const s = d as Partial<{ sdp: RTCSessionDescriptionInit; ice: RTCIceCandidateInit | null; end: true }>;
    if (s.end) return this.drop(from, false);
    if (!this.on || !this.others.has(from)) return;
    let peer = this.peers.get(from);
    if (s.sdp) {
      if (!peer) {
        if (s.sdp.type !== 'offer') return;
        peer = this.create(from);
      }
      const pc = peer.pc;
      const collision = s.sdp.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
      peer.ignoreOffer = !peer.polite && collision;
      if (peer.ignoreOffer) return;
      try {
        await pc.setRemoteDescription(s.sdp);
        if (s.sdp.type === 'offer') {
          await pc.setLocalDescription();
          if (pc.localDescription) this.o.send(from, { sdp: pc.localDescription.toJSON() });
        }
      } catch {
        this.setPeer(from, peer, 'failed');
      }
    } else if ('ice' in s && peer) {
      try {
        await peer.pc.addIceCandidate(s.ice ?? undefined);
      } catch {
        if (!peer.ignoreOffer) {
          // a candidate for a description that was rolled back: harmless
        }
      }
    }
  }

  private startMeter() {
    const onLevel = this.o.onLevel;
    const Ctx = typeof AudioContext !== 'undefined' ? AudioContext : undefined;
    if (!onLevel || !Ctx || !this.stream) return;
    try {
      const ctx = new Ctx();
      const src = ctx.createMediaStreamSource(this.stream);
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      const timer = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        onLevel(this.mic === 'muted' ? 0 : Math.min(1, Math.sqrt(sum / buf.length) * 6));
      }, 100);
      this.meter = { ctx, timer };
    } catch {
      this.meter = null;
    }
  }

  private stopMeter() {
    if (!this.meter) return;
    clearInterval(this.meter.timer);
    void this.meter.ctx.close().catch(() => undefined);
    this.meter = null;
    this.o.onLevel?.(0);
  }

  dispose() {
    this.disable();
    this.others.clear();
  }
}
