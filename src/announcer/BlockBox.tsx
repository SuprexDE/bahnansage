import {
  memo,
  useMemo,
  useState,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from "react";
import { Flag } from "./BlockShape";
import { BlockView } from "./BlockView";
import { soundOf } from "./sounds";
import {
  findClips,
  findInAllVoices,
  findSimilar,
  firstVoice,
  folded,
  groupsOf,
  hasRecordings,
  hasStationVoice,
  largestGroupOf,
  shownLanguages,
  stationVoiceName,
  voicesIn,
  type Group,
  type Language,
} from "./catalogue";
import {
  counted,
  darkTextOn,
  groupNames,
  languageNames,
  paints,
} from "./looks";
import { blockOf, pauseBlock, pauseLengths, type Block } from "./model";
import type { PlayerState } from "./player";

const shownAtOnce = 60;
const widestStockBlock = 210;
const shortestPauseSearch = 3;
const pauses: readonly Block[] = pauseLengths.map(pauseBlock);

type Category = Group | "pause";

interface BlockBoxProps {
  ref: Ref<HTMLElement>;
  text: string;
  language: Language;
  voice: string | null;
  onVoice: (voice: string | null) => void;
  sounds: PlayerState["sounds"];
  onPress: (event: PointerEvent<HTMLElement>, block: Block) => void;
  onHear: (event: MouseEvent, block: Block) => void;
  onAdd: (block: Block) => void;
  onCopy: (block: Block) => void;
  onMenu: (event: MouseEvent, block: Block) => void;
}

interface LanguageSwitchProps {
  label: string;
  offered?: readonly Language[];
  value: Language;
  onChange: (language: Language) => void;
}

export function LanguageSwitch({
  label,
  offered = shownLanguages,
  value,
  onChange,
}: LanguageSwitchProps) {
  if (offered.length < 2) {
    return null;
  }
  return (
    <div className="ab-segments" role="group" aria-label={label}>
      {offered.map((language) => (
        <button
          key={language}
          type="button"
          aria-pressed={language === value}
          onClick={() => {
            onChange(language);
          }}
        >
          <Flag language={language} />
          {languageNames[language]}
        </button>
      ))}
    </div>
  );
}

function groupIn(groups: readonly Group[], wanted: Group): Group {
  return groups.includes(wanted) ? wanted : (groups[0] ?? wanted);
}

function asksForPauses(text: string): boolean {
  const wanted = folded(text);
  return wanted.length >= shortestPauseSearch && "pauses".startsWith(wanted);
}

function searched(text: string, language: Language) {
  const words = text.trim().split(/\s+/);
  const whole = words.join(" ");
  const last = words.at(-1) ?? "";
  const endings = [3, 2, 1]
    .filter((count) => count < words.length)
    .map((count) => words.slice(-count).join(" "));
  const attempts = [
    { wanted: whole, isSimilar: false },
    { wanted: whole, isSimilar: true },
    ...endings.map((wanted) => ({ wanted, isSimilar: false })),
    { wanted: last, isSimilar: true },
  ];
  for (const attempt of attempts) {
    const find = attempt.isSimilar ? findSimilar : findInAllVoices;
    const found = find(attempt.wanted, language);
    if (found.length > 0) {
      return { ...attempt, found };
    }
  }
  return { wanted: last, found: [], isSimilar: false };
}

export const BlockBox = memo(function BlockBox({
  ref,
  text,
  language,
  voice,
  onVoice,
  sounds,
  onPress,
  onHear,
  onAdd,
  onCopy,
  onMenu,
}: BlockBoxProps) {
  const [chosenGroup, setGroup] = useState<Category>(
    firstVoice === null ? "phrases" : largestGroupOf(firstVoice),
  );
  const groups = groupsOf(voice);
  const group =
    chosenGroup === "pause" ? chosenGroup : groupIn(groups, chosenGroup);
  const [browsedPast, setBrowsedPast] = useState("");
  if (browsedPast !== "" && browsedPast !== text) {
    setBrowsedPast("");
  }
  const [extra, setExtra] = useState({ text, language, pages: 1 });
  const isSame = extra.text === text && extra.language === language;
  const shown = shownAtOnce * (isSame ? extra.pages : 1);
  const isSearching = text.trim() !== "" && text !== browsedPast;
  const [isFolded, setFolded] = useState(false);
  const { wanted, found, isSimilar } = useMemo(
    () =>
      isSearching
        ? searched(text, language)
        : {
            wanted: "",
            isSimilar: false,
            found:
              chosenGroup === "pause"
                ? []
                : findClips({
                    text: "",
                    voice,
                    language,
                    group: groupIn(groupsOf(voice), chosenGroup),
                  }),
          },
    [isSearching, text, voice, language, chosenGroup],
  );
  const isListingPauses = isSearching ? asksForPauses(text) : group === "pause";
  const stock = useMemo(
    () => [
      ...(isListingPauses ? pauses : []),
      ...found.slice(0, shown).map((clip) => blockOf(clip)),
    ],
    [isListingPauses, found, shown],
  );
  const total = found.length + (isListingPauses ? pauses.length : 0);
  const count = isSearching
    ? `${counted(total, "block")} ${isSimilar ? "similar to" : "for"} "${wanted}"`
    : counted(total, "block");
  const choose = (next: Category) => {
    setGroup(next);
    setBrowsedPast(text);
    setExtra({ text, language, pages: 1 });
  };
  const categoryButton = (name: Category, label: string) => {
    const isChosen = !isSearching && name === group;
    const [light, middle, dark] = paints[name];
    return (
      <button
        key={name}
        type="button"
        className={darkTextOn.has(name) ? "ab-dark" : undefined}
        aria-pressed={isChosen}
        style={
          isChosen
            ? {
                background: `linear-gradient(${light},${middle} 48%,${dark} 50%,${middle})`,
              }
            : undefined
        }
        onClick={() => {
          choose(name);
        }}
      >
        <i style={{ backgroundColor: middle }} />
        {label}
      </button>
    );
  };

  return (
    <aside
      className="ab-box"
      ref={ref}
      aria-label="Blocks"
      data-folded={isFolded && !isSearching ? true : undefined}
    >
      <div className="ab-box-top">
        <button
          type="button"
          className="ab-box-fold"
          aria-expanded={!isFolded}
          onClick={() => {
            setFolded(!isFolded);
          }}
        >
          <svg width="8" height="5" viewBox="0 0 8 5" aria-hidden="true">
            <path d="M0 0h8L4 5z" fill="currentColor" />
          </svg>
          Blocks
        </button>
        <label className="ab-voice">
          <span>Voice</span>
          <select
            value={voice ?? ""}
            onChange={(event) => {
              const next =
                event.target.value === "" ? null : event.target.value;
              onVoice(next);
              choose(largestGroupOf(next));
            }}
          >
            {hasStationVoice && (
              <option value="">{stationVoiceName(language)}</option>
            )}
            {voicesIn(language).map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="ab-categories" role="group" aria-label="Categories">
          {groups.map((name) => categoryButton(name, groupNames[name]))}
          {categoryButton("pause", "Pauses")}
        </div>
      </div>
      <p className="ab-count">{count}</p>
      <ul className="ab-stock">
        {stock.map((block) => (
          <li key={block.kind === "clip" ? block.key : block.id}>
            <BlockView
              block={block}
              widest={widestStockBlock}
              shownLanguage={language}
              sound={soundOf(block, sounds)}
              onPress={onPress}
              onActivate={onHear}
              onAdd={onAdd}
              onCopy={onCopy}
              onMenu={onMenu}
            />
          </li>
        ))}
        {total === 0 && (
          <li className="ab-none">
            {!hasRecordings
              ? "No recordings found."
              : isSearching
                ? "No recording contains this. Try a shorter word."
                : `This voice says nothing here in ${languageNames[language]}.`}
          </li>
        )}
        {found.length > shown && (
          <li>
            <button
              type="button"
              className="ab-button"
              onClick={() => {
                setExtra({
                  text,
                  language,
                  pages: shown / shownAtOnce + 1,
                });
              }}
            >
              Show more
            </button>
          </li>
        )}
      </ul>
    </aside>
  );
});
