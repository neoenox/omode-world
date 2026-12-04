/** 足音。音源ファイルを持たず、WebAudio で合成する。 */
export interface Footsteps {
  /** ユーザー操作のタイミングで呼ぶ（AudioContext は gesture 後にしか開けない）。 */
  ensure(): void;
  play(running: boolean): void;
  setEnabled(value: boolean): void;
  dispose(): void;
}

export function createFootsteps(): Footsteps {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let enabled = true;
  let lastPlayed = 0;

  function ensure() {
    if (context) {
      if (context.state === "suspended") void context.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.55;
    master.connect(context.destination);

    const length = Math.floor(context.sampleRate * 0.2);
    noise = context.createBuffer(1, length, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
  }

  function play(running: boolean) {
    if (!enabled || !context || !master || !noise) return;
    if (context.state !== "running") return;

    const now = context.currentTime;
    if (now - lastPlayed < 0.16) return;
    lastPlayed = now;

    // 地面を蹴る擦過音
    const source = context.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = running ? 1.2 : 0.95;

    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = running ? 1500 : 1000;
    band.Q.value = 0.7;

    const gain = context.createGain();
    const peak = running ? 0.11 : 0.065;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);

    source.connect(band).connect(gain).connect(master);
    source.start(now);
    source.stop(now + 0.15);

    // かかとの低い音
    const thump = context.createOscillator();
    thump.type = "sine";
    thump.frequency.setValueAtTime(running ? 120 : 105, now);
    thump.frequency.exponentialRampToValueAtTime(58, now + 0.09);

    const thumpGain = context.createGain();
    thumpGain.gain.setValueAtTime(peak * 0.8, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.1);

    thump.connect(thumpGain).connect(master);
    thump.start(now);
    thump.stop(now + 0.12);
  }

  return {
    ensure,
    play,
    setEnabled(value: boolean) {
      enabled = value;
    },
    dispose() {
      void context?.close();
      context = null;
      master = null;
      noise = null;
    },
  };
}