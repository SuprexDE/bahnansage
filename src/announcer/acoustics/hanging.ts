import type { Heard, Timing } from "../timing";
import { repeatableNoise, shareOf } from "./nodes";

export interface Piece {
  at: number;
  from: number;
  seconds: number;
  isRingingOut?: boolean;
}

export interface Playback {
  pieces: Piece[][];
  end: number;
}

const bufferLengths = [0.023, 0.046, 0.093] as const;
const shortestRest = 0.05;
const usualRing = 0.3;

export function undisturbed(
  heard: readonly Heard[],
  { starts, end }: Timing,
): Playback {
  const pieces = heard.map(({ buffer }, index) => [
    { at: starts[index] ?? 0, from: 0, seconds: buffer.duration },
  ]);
  return { pieces, end };
}

class SlowComputer {
  readonly #noise = repeatableNoise(Math.floor(Math.random() * 0x1_0000_0000));
  readonly #buffer =
    bufferLengths[Math.floor(shareOf(this.#noise) * bufferLengths.length)] ??
    bufferLengths[0];
  #late = 0;
  #untilTrouble = this.#between(1, 2.5);
  #isFreezeDue = true;

  playback(heard: readonly Heard[], { starts, end }: Timing): Playback {
    const pieces = heard.map(({ block, buffer }, index) => {
      const start = starts[index] ?? 0;
      return block.kind === "pause"
        ? [{ at: start + this.#late, from: 0, seconds: buffer.duration }]
        : this.#stumbling(start, buffer.duration, start > end * 0.3);
    });
    return { pieces, end: end + this.#late };
  }

  #between(least: number, most: number): number {
    return least + (most - least) * shareOf(this.#noise);
  }

  #stumbling(start: number, duration: number, mayFreeze: boolean): Piece[] {
    const pieces: Piece[] = [];
    let from = 0;
    const play = (wanted: number) => {
      const seconds = Math.min(wanted, duration - from);
      if (seconds > 0) {
        pieces.push({ at: start + from + this.#late, from, seconds });
        from += seconds;
      }
    };
    const repeat = (times: number, isFreeze: boolean) => {
      const again = Math.max(0, from - this.#buffer);
      const seconds = from - again;
      for (let left = times; left > 0; left -= 1) {
        const at = start + from + this.#late;
        const isRingingOut = isFreeze && left === 1;
        pieces.push({ at, from: again, seconds, isRingingOut });
        this.#late += seconds;
      }
    };
    const stumble = () => {
      const times = Math.round(this.#between(2, 5));
      for (let time = 0; time < times; time += 1) {
        if (shareOf(this.#noise) < 0.45) {
          repeat(1, false);
        } else {
          this.#late += this.#between(0.4, 1) * this.#buffer;
        }
        play(this.#between(0.03, 0.16));
      }
    };
    const freeze = () => {
      repeat(Math.round(this.#between(0.5, 1.1) / this.#buffer), true);
      this.#late += this.#between(0.12, 0.3);
    };
    while (this.#untilTrouble < duration - from - shortestRest) {
      play(this.#untilTrouble);
      this.#untilTrouble = this.#between(1.6, 4);
      if (mayFreeze && this.#isFreezeDue) {
        this.#isFreezeDue = false;
        freeze();
      } else {
        stumble();
      }
    }
    this.#untilTrouble = Math.max(
      shortestRest,
      this.#untilTrouble - (duration - from),
    );
    play(duration);
    return pieces;
  }
}

export function hanging(heard: readonly Heard[], timing: Timing): Playback {
  return new SlowComputer().playback(heard, timing);
}

function ringOut(
  context: BaseAudioContext,
  source: AudioNode,
  { at, seconds }: { at: number; seconds: number },
  output: AudioNode,
  hall: AudioNode,
): void {
  const direct = context.createGain();
  direct.gain.setValueAtTime(1, at);
  direct.gain.linearRampToValueAtTime(0, at + seconds);
  source.connect(direct).connect(output);
  const sent = context.createGain();
  sent.gain.value = Math.sqrt(usualRing / seconds);
  source.connect(sent).connect(hall);
}

export function sourcesOf(
  context: BaseAudioContext,
  buffer: AudioBuffer,
  pieces: readonly Piece[],
  begin: number,
  output: AudioNode,
  hall: AudioNode | null,
): AudioBufferSourceNode[] {
  return pieces.map(({ at, from, seconds, isRingingOut }) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (isRingingOut === true && hall !== null) {
      ringOut(context, source, { at: begin + at, seconds }, output, hall);
    } else {
      source.connect(output);
    }
    source.start(begin + at, from, seconds);
    return source;
  });
}
