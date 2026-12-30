import { connectInARow, gainOf, repeatableNoise, shareOf } from "./nodes";

interface Contact {
  left: number;
  right: number;
  ground: number;
}

export interface Plug {
  input: AudioNode;
  output: AudioNode;
  sources: AudioScheduledSourceNode[];
}

const plugged: Contact = { left: 1, right: 1, ground: 1 };
const pulledOut: Contact = { left: 0, right: 0, ground: 1 };

const looseContacts: readonly Contact[] = [
  { left: 1, right: 0, ground: 1 },
  { left: 0, right: 1, ground: 1 },
  { left: 1, right: 1, ground: 0 },
  { left: 1, right: 1, ground: 0 },
  { left: 0.25, right: 1, ground: 1 },
  pulledOut,
  plugged,
];

const hollowShare = 0.92;
const clickFading = 0.0011;
const clickLoudness = 0.32;

class TurnedPlug {
  readonly #rate: number;
  readonly #length: number;
  readonly #noise = repeatableNoise(Math.floor(Math.random() * 0x1_0000_0000));
  readonly #gains: Float32Array<ArrayBuffer>[];
  readonly #clicks: Float32Array<ArrayBuffer>[];
  #at = 0;
  #contact = plugged;

  constructor(rate: number, seconds: number) {
    this.#rate = rate;
    this.#length = Math.max(1, Math.ceil(seconds * rate));
    this.#gains = this.#channels(4);
    this.#clicks = this.#channels(2);
  }

  turned(): {
    gains: readonly Float32Array<ArrayBuffer>[];
    clicks: readonly Float32Array<ArrayBuffer>[];
  } {
    const slipsOutAt = this.#length * this.#between(0.35, 0.6);
    let hasSlippedOut = false;
    this.#hold(this.#between(0.4, 0.9));
    while (this.#at < this.#length) {
      if (!hasSlippedOut && this.#at >= slipsOutAt) {
        hasSlippedOut = true;
        this.#scrapeTo(pulledOut, 0.09, 1);
        this.#hold(this.#between(0.5, 0.9));
        this.#scrapeTo(this.#looseContact(), 0.16, 1);
      }
      this.#fiddle(this.#between(0.7, 1.8));
      this.#scrapeTo(plugged, 0.03, 0.6);
      this.#hold(this.#between(0.5, 1.2));
    }
    return { gains: this.#gains, clicks: this.#clicks };
  }

  #channels(count: number): Float32Array<ArrayBuffer>[] {
    return Array.from({ length: count }, () => new Float32Array(this.#length));
  }

  #between(least: number, most: number): number {
    return least + (most - least) * shareOf(this.#noise);
  }

  #looseContact(): Contact {
    const at = Math.floor(shareOf(this.#noise) * looseContacts.length);
    return looseContacts[at] ?? plugged;
  }

  #fiddle(seconds: number): void {
    const until = this.#at + seconds * this.#rate;
    while (this.#at < until && this.#at < this.#length) {
      this.#scrapeTo(this.#looseContact(), this.#between(0.008, 0.07), 0.7);
      const pauses = Math.floor(this.#between(1, 4));
      for (let pause = 0; pause < pauses; pause += 1) {
        this.#hold(this.#between(0.015, 0.09));
        this.#scrapeTo(this.#contact, this.#between(0.001, 0.006), 0.35);
      }
    }
  }

  #scrapeTo(next: Contact, seconds: number, strength: number): void {
    const before = this.#contact;
    const until = this.#at + seconds * this.#rate;
    while (this.#at < until && this.#at < this.#length) {
      const chance = shareOf(this.#noise);
      this.#contact = chance < 0.4 ? pulledOut : chance < 0.7 ? next : before;
      this.#click(strength);
      const wait = -Math.log(Math.max(0.001, shareOf(this.#noise)));
      this.#hold(0.0002 + 0.0013 * wait);
    }
    this.#contact = next;
    this.#click(strength);
  }

  #click(strength: number): void {
    const size = shareOf(this.#noise) ** 3;
    const side = shareOf(this.#noise);
    const fading = clickFading * this.#rate * this.#between(0.3, 1.6);
    const sign = this.#noise() < 0 ? -1 : 1;
    const peak = sign * clickLoudness * strength * size;
    const length = Math.ceil(fading * 6);
    this.#clicks.forEach((samples, channel) => {
      const share = channel === 0 ? 1 - side * 0.8 : 0.2 + side * 0.8;
      const end = Math.min(samples.length, this.#at + length);
      for (let at = this.#at; at < end; at += 1) {
        const fallen = Math.exp(-(at - this.#at) / fading);
        samples[at] = (samples[at] ?? 0) + peak * share * fallen;
      }
    });
  }

  #hold(seconds: number): void {
    const { left, right, ground } = this.#contact;
    const end = Math.min(
      this.#length,
      this.#at + Math.max(1, Math.round(seconds * this.#rate)),
    );
    const hollow = hollowShare * (1 - ground);
    const changes = [left - 1, right - 1, -hollow * left, -hollow * right];
    changes.forEach((change, index) => {
      this.#gains[index]?.fill(change, this.#at, end);
    });
    this.#at = end;
  }
}

function sourceOf(
  context: BaseAudioContext,
  channels: readonly Float32Array<ArrayBuffer>[],
  begin: number,
): AudioBufferSourceNode {
  const buffer = context.createBuffer(
    channels.length,
    channels[0]?.length ?? 1,
    context.sampleRate,
  );
  channels.forEach((samples, channel) => {
    buffer.copyToChannel(samples, channel);
  });
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.start(begin);
  return source;
}

export function plugOf(
  context: BaseAudioContext,
  begin: number,
  seconds: number,
): Plug {
  const { gains, clicks } = new TurnedPlug(
    context.sampleRate,
    seconds,
  ).turned();
  const input = gainOf(context, 1);
  input.channelCount = 2;
  input.channelCountMode = "explicit";
  const output = gainOf(context, 1);
  const sides = context.createChannelSplitter(2);
  const ears = context.createChannelMerger(2);
  input.connect(sides);
  ears.connect(output);

  const turning = sourceOf(context, gains, begin);
  const controls = context.createChannelSplitter(4);
  controls.channelInterpretation = "discrete";
  turning.connect(controls);
  const wires = [
    { from: 0, to: 0, usually: 1 },
    { from: 1, to: 1, usually: 1 },
    { from: 1, to: 0, usually: 0 },
    { from: 0, to: 1, usually: 0 },
  ];
  wires.forEach(({ from, to, usually }, index) => {
    const wire = gainOf(context, usually);
    controls.connect(wire.gain, index);
    sides.connect(wire, from);
    wire.connect(ears, 0, to);
  });

  const crackling = sourceOf(context, clicks, begin);
  connectInARow([crackling, output]);
  return { input, output, sources: [turning, crackling] };
}
