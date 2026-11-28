export class StudioAudioMixer {
  private ctx: AudioContext | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;

  private systemSource: MediaStreamAudioSourceNode | null = null;
  private systemGain: GainNode | null = null;
  private systemAnalyser: AnalyserNode | null = null;

  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;
  private micAnalyser: AnalyserNode | null = null;

  private systemDataArray: Uint8Array<ArrayBuffer> | null = null;
  private micDataArray: Uint8Array<ArrayBuffer> | null = null;

  private ensureContext(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.destination = this.ctx.createMediaStreamDestination();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public async resume(): Promise<void> {
    this.ensureContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  public setSystemStream(stream: MediaStream | null, enabled: boolean, volume: number): void {
    this.disconnectSystem();
    if (!stream || stream.getAudioTracks().length === 0) return;

    this.ensureContext();
    if (!this.ctx || !this.destination) return;

    const audioOnlyStream = new MediaStream(stream.getAudioTracks());
    this.systemSource = this.ctx.createMediaStreamSource(audioOnlyStream);
    this.systemGain = this.ctx.createGain();
    this.systemAnalyser = this.ctx.createAnalyser();
    this.systemAnalyser.fftSize = 256;
    this.systemAnalyser.smoothingTimeConstant = 0.7;

    this.systemGain.gain.value = enabled ? volume : 0;
    this.systemSource.connect(this.systemGain);
    this.systemGain.connect(this.systemAnalyser);
    this.systemGain.connect(this.destination);

    this.systemDataArray = new Uint8Array(new ArrayBuffer(this.systemAnalyser.frequencyBinCount));
  }

  public setMicStream(stream: MediaStream | null, enabled: boolean, volume: number): void {
    this.disconnectMic();
    if (!stream || stream.getAudioTracks().length === 0) return;

    this.ensureContext();
    if (!this.ctx || !this.destination) return;

    const audioOnlyStream = new MediaStream(stream.getAudioTracks());
    this.micSource = this.ctx.createMediaStreamSource(audioOnlyStream);
    this.micGain = this.ctx.createGain();
    this.micAnalyser = this.ctx.createAnalyser();
    this.micAnalyser.fftSize = 256;
    this.micAnalyser.smoothingTimeConstant = 0.7;

    this.micGain.gain.value = enabled ? volume : 0;
    this.micSource.connect(this.micGain);
    this.micGain.connect(this.micAnalyser);
    this.micGain.connect(this.destination);

    this.micDataArray = new Uint8Array(new ArrayBuffer(this.micAnalyser.frequencyBinCount));
  }

  public updateSystemGain(enabled: boolean, volume: number): void {
    if (this.systemGain && this.ctx) {
      this.systemGain.gain.setTargetAtTime(enabled ? volume : 0, this.ctx.currentTime, 0.02);
    }
  }

  public updateMicGain(enabled: boolean, volume: number): void {
    if (this.micGain && this.ctx) {
      this.micGain.gain.setTargetAtTime(enabled ? volume : 0, this.ctx.currentTime, 0.02);
    }
  }

  public getLevels(): { system: number; mic: number } {
    return {
      system: this.computeRms(this.systemAnalyser, this.systemDataArray),
      mic: this.computeRms(this.micAnalyser, this.micDataArray),
    };
  }

  private computeRms(analyser: AnalyserNode | null, data: Uint8Array<ArrayBuffer> | null): number {
    if (!analyser || !data) return 0;
    analyser.getByteTimeDomainData(data);
    let sumSquares = 0;
    for (let i = 0; i < data.length; i++) {
      const normalized = (data[i] - 128) / 128;
      sumSquares += normalized * normalized;
    }
    const rms = Math.sqrt(sumSquares / data.length);
    return Math.min(1, rms * 2.8);
  }

  public getMixedAudioTracks(): MediaStreamTrack[] {
    if (!this.destination) return [];
    const hasActiveInput = Boolean(this.systemSource || this.micSource);
    if (!hasActiveInput) return [];
    return this.destination.stream.getAudioTracks();
  }

  private disconnectSystem(): void {
    try {
      this.systemSource?.disconnect();
      this.systemGain?.disconnect();
      this.systemAnalyser?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.systemSource = null;
    this.systemGain = null;
    this.systemAnalyser = null;
    this.systemDataArray = null;
  }

  private disconnectMic(): void {
    try {
      this.micSource?.disconnect();
      this.micGain?.disconnect();
      this.micAnalyser?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.micSource = null;
    this.micGain = null;
    this.micAnalyser = null;
    this.micDataArray = null;
  }

  public dispose(): void {
    this.disconnectSystem();
    this.disconnectMic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.destination = null;
    }
  }
}
