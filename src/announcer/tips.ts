import { canAnnounce, clipWith, sentenceLanguages, voices } from "./catalogue";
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
    text: "Good day! Type a sentence at the top and press Enter. I look for the recordings.",
    fits: isEmpty,
  },
  {
    text: "No idea? Press Random. All my trains follow real routes. Whether they are on time is another matter.",
    fits: (chains) => canAnnounce && isEmpty(chains),
  },
  {
    text: "Nobody ever recorded the grey words. Click one and I suggest something similar. We apologise for any inconvenience.",
    fits: (chains) => hasBlock(chains, ({ kind }) => kind === "word"),
  },
  {
    text: "These blocks are still alone. Drag one to the end of another and they click together.",
    fits: (chains) => chains.length > 1 && !hasAnnouncement(chains),
  },
  {
    text: "The last block ends with a knob, so the voice stays up. Click its round arrow to end the sentence properly.",
    fits: (chains) => chains.some(endsOpen),
  },
  {
    text: "See the pale block at the end? Click the last block, press Tab and it joins in.",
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
    text: "Let your announcement breathe: there are Pauses on the left. Unlike the ones between two trains, they end when they say.",
    fits: hasAnnouncement,
  },
  {
    text: "Wrong platform? The arrow at the bottom of a block swaps it for another one. No need to run.",
    fits: hasAnnouncement,
  },
  {
    text: "Double-click a block in your announcement and I read it from there.",
    fits: hasAnnouncement,
  },
  {
    text: "The bar above an announcement moves all of it. Hold Shift while dragging a block to take the ones after it along.",
    fits: hasAnnouncement,
  },
  {
    text: "International passengers? The flags above an announcement translate it.",
    fits: (chains) => sentenceLanguages.length > 1 && hasAnnouncement(chains),
  },
  {
    text: "Too many announcements at once? Right-click the empty area and choose Tidy up. If only it worked for timetables.",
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
    text: "Train 623 is made of two recordings: six hundred, then twenty-three. Type the number and I put them together.",
    fits: () => canAnnounce,
  },
  {
    text: "In a hurry? Double-click a block on the left to add it to the end of your announcement.",
  },
  {
    text: "I am not alone. Choose another voice on the left. Some of them have never seen a train on time either.",
    fits: () => voices.length > 1,
  },
  {
    text: "Every good announcement starts with a gong. There are several under Gongs, one of them French.",
    fits: () => canAnnounce,
  },
  {
    text: "Space plays and stops. Ctrl+Z brings back what you deleted. Sadly not missed connections.",
  },
  {
    text: "Right-click anything: blocks, the bar above an announcement or the empty area. I left something everywhere, even a way to delete a whole announcement.",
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
