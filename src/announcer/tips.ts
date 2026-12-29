import { clipWith } from "./catalogue";
import type { Block, Chain } from "./model";

interface Tip {
  text: string;
  fits?: (chains: readonly Chain[]) => boolean;
}

function hasBlock(
  chains: readonly Chain[],
  matches: (block: Block) => boolean,
) {
  return chains.some(({ blocks }) => blocks.some(matches));
}

function endsOpen({ blocks }: Chain): boolean {
  const last = blocks.at(-1);
  return (
    blocks.length > 1 &&
    last?.kind === "clip" &&
    last.tone === "hoch" &&
    clipWith(last.key)?.hasTones === true
  );
}

const isEmpty = (chains: readonly Chain[]) => chains.length === 0;
const hasAnnouncement = (chains: readonly Chain[]) =>
  chains.some(({ blocks }) => blocks.length > 1);

const tips: readonly Tip[] = [
  {
    text: "Good day! Type a sentence at the top and press Enter to turn it into recordings.",
    fits: isEmpty,
  },
  {
    text: "No idea? Press Random. All trains follow real routes. Whether they are on time is another matter.",
    fits: isEmpty,
  },
  {
    text: "Nobody ever recorded the dashed words. Click one for something similar. We apologise for any inconvenience.",
    fits: (chains) => hasBlock(chains, ({ kind }) => kind === "word"),
  },
  {
    text: "These blocks are still alone. Drag one to the end of another and they click together.",
    fits: (chains) => chains.length > 1 && !hasAnnouncement(chains),
  },
  {
    text: "The arrow above the last word points up, so the voice stays up. Click it to end the sentence properly.",
    fits: (chains) => chains.some(endsOpen),
  },
  {
    text: "See the faded words at the end? Click the last block, press Tab and they join in.",
    fits: hasAnnouncement,
  },
  {
    text: "Too many blocks? Hold Ctrl or Cmd and click several of them, or Shift for a whole row. Del removes them all at once.",
    fits: hasAnnouncement,
  },
  {
    text: "Worth announcing twice? Ctrl or Cmd with C and V copies your selected blocks, with D it doubles them. Repeating a delay has never been easier.",
    fits: hasAnnouncement,
  },
  {
    text: "Let your announcement breathe: there are Pauses in the last column. Unlike the ones between two trains, they end when they say.",
    fits: hasAnnouncement,
  },
  {
    text: "Wrong platform? The black triangle above a block swaps it for another one. No need to run.",
    fits: hasAnnouncement,
  },
  {
    text: "Double-click a block in your announcement to hear it from there.",
    fits: hasAnnouncement,
  },
  {
    text: "The bar above an announcement moves all of it. Hold Shift while dragging a block to take the ones after it along.",
    fits: hasAnnouncement,
  },
  {
    text: "International passengers? The bar above an announcement also translates it.",
    fits: hasAnnouncement,
  },
  {
    text: "Too many announcements at once? Tidy up lines them all up. If only it worked for timetables.",
    fits: (chains) => chains.length > 2,
  },
  {
    text: "Export as WAV in the File menu turns your announcement into a sound file. Please use it responsibly near platforms.",
    fits: hasAnnouncement,
  },
  {
    text: "Save in the File menu keeps your work in this browser, even after a delay of several days.",
    fits: hasAnnouncement,
  },
  {
    text: "Train 623 is made of two recordings: six hundred, then twenty-three. Type the number and they are put together.",
  },
  {
    text: "In a hurry? Double-click a word in the columns to add it to the end of your announcement.",
  },
  {
    text: "There are more voices. Choose one above the columns: Berlin U-Bahn, metronom, Hannover trams and more.",
  },
  {
    text: "Every good announcement starts with a gong. There are several under Gongs, one of them French.",
  },
  {
    text: "Space plays and stops. Ctrl+Z brings back what you deleted. Sadly not missed connections.",
  },
  {
    text: "Right-click anything: blocks, the bar above an announcement or the empty area. There is something everywhere, even a way to delete a whole announcement.",
  },
];

export function nextTip(
  chains: readonly Chain[],
  seen: ReadonlySet<string>,
): string {
  const fitting = tips.filter(({ fits }) => fits?.(chains) ?? true);
  const next = fitting.find(({ text }) => !seen.has(text)) ?? fitting[0];
  return next?.text ?? "";
}

export function areAllSeen(
  chains: readonly Chain[],
  seen: ReadonlySet<string>,
): boolean {
  return tips.every(
    ({ text, fits }) => seen.has(text) || fits?.(chains) === false,
  );
}
