import { memo } from "react";
import { textOf } from "./layout";
import { paints } from "./looks";
import { clipOf, type Block } from "./model";
import type { Suggestion } from "./suggesting";
import "./suggestions.css";

interface SuggestionBarProps {
  isStart: boolean;
  suggestions: readonly Suggestion[];
  onAdd: (blocks: Block[]) => void;
}

function wordsOf({ blocks }: Suggestion): string {
  return blocks.map(textOf).join(" ").replaceAll(" … ", " ");
}

function colourOf({ blocks }: Suggestion): string {
  return paints[clipOf(blocks.at(-1))?.group ?? "word"][1];
}

export const SuggestionBar = memo(function SuggestionBar({
  isStart,
  suggestions,
  onAdd,
}: SuggestionBarProps) {
  if (suggestions.length === 0) {
    return null;
  }
  const row = (isWholeSentence: boolean) =>
    suggestions
      .filter((suggestion) => suggestion.isWholeSentence === isWholeSentence)
      .map((suggestion) => {
        const words = wordsOf(suggestion);
        return (
          <button
            key={words}
            type="button"
            title={words}
            style={{ borderLeftColor: colourOf(suggestion) }}
            onClick={() => {
              onAdd(suggestion.blocks);
            }}
          >
            {words}
          </button>
        );
      });
  const sentences = row(true);
  return (
    <div className="ab-suggestions" role="group" aria-label="Suggestions">
      <div>
        <span>{isStart ? "Start with" : "Next"}</span>
        {row(false)}
      </div>
      {sentences.length > 0 && (
        <div className="ab-suggested-sentences">
          <span>Finish it</span>
          {sentences}
        </div>
      )}
    </div>
  );
});
