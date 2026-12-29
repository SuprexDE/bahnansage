import { memo, useCallback, useMemo, useState, type Ref } from "react";
import { BlockColumn, type StockActions } from "./BlockColumn";
import {
  findClips,
  folded,
  groupsOf,
  voices,
  type Clip,
  type Group,
  type Language,
} from "./catalogue";
import { groupNames, languageNames } from "./looks";
import { isKnownStop } from "./routes";
import { pauseBlock, pauseLengths, type Block } from "./model";

const shortestPauseSearch = 3;
const pauses: readonly Block[] = pauseLengths.map(pauseBlock);
const noPauses: readonly Block[] = [];
const noClips: readonly Clip[] = [];

interface BlockBoxProps extends StockActions {
  ref: Ref<HTMLElement>;
  text: string;
  language: Language;
}

function isKnownStation({ group, voice, file }: Clip): boolean {
  return group === "stations" && voice === null && isKnownStop(file);
}

function knownStopsFirst(clips: readonly Clip[]): readonly Clip[] {
  const known = clips.filter(isKnownStation);
  return known.length === 0
    ? clips
    : [...known, ...clips.filter((clip) => !isKnownStation(clip))];
}

function asksForPauses(text: string): boolean {
  const wanted = folded(text);
  return wanted.length >= shortestPauseSearch && "pauses".startsWith(wanted);
}

function searched(text: string, voice: string | null, language: Language) {
  const words = text.trim().split(/\s+/);
  const starts = new Set([
    0,
    words.length - 3,
    words.length - 2,
    words.length - 1,
  ]);
  for (const start of starts) {
    if (start < 0) {
      continue;
    }
    const wanted = words.slice(start).join(" ");
    const found = findClips({ text: wanted, voice, language, group: null });
    if (found.length > 0) {
      return { wanted, found };
    }
  }
  return { wanted: words.at(-1) ?? "", found: [] };
}

export const BlockBox = memo(function BlockBox({
  ref,
  text,
  language,
  ...actions
}: BlockBoxProps) {
  const [voice, setVoice] = useState<string | null>(null);
  const isSearching = text.trim() !== "";
  const result = useMemo(
    () => (isSearching ? searched(text, voice, language) : null),
    [isSearching, text, voice, language],
  );
  const columns = useMemo(
    () =>
      groupsOf(voice).map((group: Group) => ({
        group,
        clips: knownStopsFirst(findClips({ text: "", voice, language, group })),
      })),
    [voice, language],
  );
  const jumpTo = useCallback((id: string) => {
    document
      .getElementById(id)
      ?.scrollIntoView({ block: "nearest", inline: "start" });
  }, []);
  const place = `${voice ?? "station"} ${language}`;

  return (
    <aside className="ab-box" ref={ref} aria-label="Blocks">
      <div className="ab-box-top">
        <label className="ab-voice">
          Voice
          <select
            value={voice ?? ""}
            onChange={({ target }) => {
              setVoice(target.value === "" ? null : target.value);
            }}
          >
            <option value="">Station announcements</option>
            {voices.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {result === null && (
          <nav className="ab-jumps" aria-label="Kinds of blocks">
            {columns.map(({ group }) => (
              <button
                key={group}
                type="button"
                onClick={() => {
                  jumpTo(`ab-column-${group}`);
                }}
              >
                {groupNames[group]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                jumpTo("ab-column-pause");
              }}
            >
              Pauses
            </button>
          </nav>
        )}
      </div>
      <div className="ab-columns">
        {result === null ? (
          <>
            {columns.map(({ group, clips }) => (
              <BlockColumn
                key={`${group} ${place}`}
                {...actions}
                id={`ab-column-${group}`}
                title={groupNames[group]}
                clips={clips}
                emptyText={`Nothing in ${languageNames[language]}`}
              />
            ))}
            <BlockColumn
              {...actions}
              id="ab-column-pause"
              title="Pauses"
              before={pauses}
              clips={noClips}
              emptyText=""
            />
          </>
        ) : (
          <BlockColumn
            key={`${result.wanted} ${place}`}
            {...actions}
            id="ab-column-found"
            isWide
            title={`Found for "${result.wanted}"`}
            before={asksForPauses(text) ? pauses : noPauses}
            clips={result.found}
            emptyText="No recording contains this. Try a shorter word or another voice."
          />
        )}
      </div>
    </aside>
  );
});
