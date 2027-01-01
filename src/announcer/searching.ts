export interface Searchable {
  texts: readonly string[];
  joined: readonly string[];
  code: string;
  names: string;
  all: string;
}

interface Wanted {
  code: string;
  texts: readonly string[];
  joined: readonly string[];
  words: readonly (readonly string[])[];
}

const shortestInside = 3;
const shortestJoined = 5;
const shortestUnfinished = 7;
const extraLetter = 1.1;

const abbreviations: ReadonlyMap<string, string> = new Map([
  ["hbf", "hauptbahnhof"],
  ["bf", "bahnhof"],
  ["bhf", "bahnhof"],
  ["st", "sankt"],
  ["str", "strasse"],
]);

function withoutUmlauts(text: string): string {
  return text.replace(/(?<![aeiouq])([aou])e/g, "$1");
}

function spelledOut(word: string): string {
  return (
    abbreviations.get(word) ??
    (word.length > 5 && word.endsWith("str") ? `${word}asse` : word)
  );
}

function spellingsOf(text: string): string[] {
  const plain = withoutUmlauts(text);
  const full = plain.split(" ").map(spelledOut).join(" ");
  return [...new Set([plain, full, text])];
}

function joinedOf(texts: readonly string[]): string[] {
  return texts.map((text) => text.replaceAll(" ", ""));
}

export function searchableOf(
  text: string,
  official: string,
  code: string,
): Searchable {
  const texts = spellingsOf(text);
  const names = ` ${[...texts, ...spellingsOf(official)].join(" ")} `;
  return {
    texts,
    joined: joinedOf(texts),
    code,
    names,
    all: `${names}${code}`,
  };
}

export function wantedOf(text: string): Wanted {
  const texts = spellingsOf(text);
  return {
    code: text,
    texts,
    joined: joinedOf(texts).filter(({ length }) => length >= shortestJoined),
    words: text
      .split(" ")
      .filter((word) => word !== "")
      .map(spellingsOf),
  };
}

function startsWord({ all }: Searchable, spellings: readonly string[]) {
  return spellings.some((word) => all.includes(` ${word}`));
}

function hasWord(entry: Searchable, spellings: readonly string[]): boolean {
  const [typed = ""] = spellings;
  return (
    startsWord(entry, spellings) ||
    (typed.length >= shortestInside && entry.names.includes(typed))
  );
}

function isJoinedStart({ joined }: Searchable, wanted: Wanted): boolean {
  return wanted.joined.some((text) =>
    joined.some((own) => own.startsWith(text)),
  );
}

export function matches(entry: Searchable, wanted: Wanted): boolean {
  return (
    entry.code === wanted.code ||
    wanted.words.every((word) => hasWord(entry, word)) ||
    isJoinedStart(entry, wanted)
  );
}

export function isSpoken({ texts }: Searchable, { code }: Wanted): boolean {
  return texts.some((own) => ` ${own} `.includes(` ${code} `));
}

export function rankOf(
  entry: Searchable,
  wanted: Wanted,
  areCodesFirst: boolean,
): number {
  const someText = (isSame: (own: string, text: string) => boolean) =>
    wanted.texts.some((text) => entry.texts.some((own) => isSame(own, text)));
  if (
    entry.texts.includes(wanted.code) ||
    (areCodesFirst && entry.code === wanted.code)
  ) {
    return 0;
  }
  if (
    someText((own, text) => own === text) ||
    wanted.joined.some((text) => entry.joined.includes(text))
  ) {
    return 1;
  }
  if (someText((own, text) => own.startsWith(`${text} `))) {
    return 2;
  }
  if (
    someText((own, text) => own.startsWith(text)) ||
    isJoinedStart(entry, wanted)
  ) {
    return 3;
  }
  return wanted.words.every((word) => startsWord(entry, word)) ? 4 : 5;
}

function mistakesAllowed({ length }: string): number {
  return length < 5 ? 0 : length < 8 ? 1 : 2;
}

function mistakesIn(typed: string, word: string, most: number): number {
  let beforeLast: number[] = [];
  let last = Array.from({ length: word.length + 1 }, (_, at) => at);
  for (let row = 1; row <= typed.length; row += 1) {
    const next = [row * extraLetter];
    for (let at = 1; at < last.length; at += 1) {
      const isSame = typed[row - 1] === word[at - 1];
      const isSwapped =
        row > 1 &&
        at > 1 &&
        typed[row - 1] === word[at - 2] &&
        typed[row - 2] === word[at - 1];
      next.push(
        Math.min(
          (last[at] ?? most) + extraLetter,
          (next[at - 1] ?? most) + 1,
          (last[at - 1] ?? most) + (isSame ? 0 : 1),
          isSwapped ? (beforeLast[at - 2] ?? most) + 1 : Infinity,
        ),
      );
    }
    if (Math.floor(Math.min(...next)) > most) {
      return Infinity;
    }
    beforeLast = last;
    last = next;
  }
  return typed.length < shortestUnfinished
    ? (last.at(-1) ?? Infinity)
    : Math.min(...last);
}

export type Mistakes = ReadonlyMap<string, number>;

export function similarWords(
  { words }: Wanted,
  vocabulary: ReadonlySet<string>,
): Mistakes[] {
  return words.map((spellings) => {
    const [typed = ""] = spellings;
    const isWord = spellings.some((word) => vocabulary.has(word));
    const most = isWord ? 0 : mistakesAllowed(typed);
    const similar = new Map(spellings.map((word) => [word, 0]));
    if (most > 0) {
      for (const word of vocabulary) {
        if (word.startsWith(typed.charAt(0))) {
          const mistakes = mistakesIn(typed, word, most);
          if (Math.floor(mistakes) <= most) {
            similar.set(word, mistakes);
          }
        }
      }
    }
    return similar;
  });
}

export function mistakesOf(text: string, wanted: readonly Mistakes[]): number {
  let sum = 0;
  for (const similar of wanted) {
    let fewest = Infinity;
    for (const [word, mistakes] of similar) {
      if (mistakes < fewest && text.includes(` ${word}`)) {
        fewest = mistakes;
      }
    }
    sum += fewest;
  }
  return sum;
}
