import { useMemo, type Ref } from "react";
import { LanguageSwitch } from "./BlockBox";
import { sentenceLanguages, type Language } from "./catalogue";
import { counted, sentenceExamples } from "./looks";
import type { Block } from "./model";
import { blocksOfSentence } from "./sentence";

const longestSentence = 500;

interface SentenceLineProps {
  ref: Ref<HTMLInputElement>;
  text: string;
  language: Language;
  onText: (text: string) => void;
  onLanguage: (language: Language) => void;
  onBuild: (blocks: Block[]) => void;
}

function preview(blocks: readonly Block[]): string {
  if (blocks.length === 0) {
    return "";
  }
  const missing = blocks.filter(({ kind }) => kind === "word").length;
  const found =
    missing === 0 ? "all recorded" : `${String(missing)} not recorded`;
  return `${counted(blocks.length, "block")}, ${found}`;
}

export function SentenceLine({
  ref,
  text,
  language,
  onText,
  onLanguage,
  onBuild,
}: SentenceLineProps) {
  const blocks = useMemo(
    () => (text.trim() === "" ? [] : blocksOfSentence(text, language)),
    [text, language],
  );
  return (
    <form
      className="ab-sentence"
      onSubmit={(event) => {
        event.preventDefault();
        if (blocks.length > 0) {
          onBuild(blocks);
        }
      }}
    >
      <LanguageSwitch label="Language" value={language} onChange={onLanguage} />
      <input
        ref={ref}
        type="search"
        value={text}
        maxLength={longestSentence}
        aria-label="Search blocks or write a sentence"
        autoComplete="off"
        spellCheck={false}
        placeholder={
          sentenceLanguages.includes(language)
            ? `Search, or write a sentence: ${sentenceExamples[language]}`
            : "Search, or write a sentence"
        }
        onChange={(event) => {
          onText(event.target.value);
        }}
      />
      <span className="ab-preview">{preview(blocks)}</span>
      <button
        type="submit"
        className="ab-button"
        disabled={blocks.length === 0}
      >
        Turn into blocks
      </button>
    </form>
  );
}
