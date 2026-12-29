import { memo, useMemo } from "react";
import type { Language } from "../catalogue";
import type { Block } from "../model";
import { boardValuesOf, type BoardField } from "./boardValues";
import "./timetable.css";

const fields: readonly BoardField[] = [
  "time",
  "train",
  "destination",
  "via",
  "platform",
  "note",
];

const words: Record<Language, Record<BoardField, string> & { tag: string }> = {
  dt: {
    tag: "de",
    time: "Zeit",
    train: "Zug",
    destination: "Nach",
    via: "Über",
    platform: "Gleis",
    note: "Hinweis",
  },
  en: {
    tag: "en",
    time: "Time",
    train: "Train",
    destination: "To",
    via: "Via",
    platform: "Platform",
    note: "Remarks",
  },
  fr: {
    tag: "fr",
    time: "Heure",
    train: "Train",
    destination: "Vers",
    via: "Via",
    platform: "Voie",
    note: "Remarques",
  },
};

interface TimetableProps {
  blocks: readonly Block[];
  language: Language;
  playing: string | null;
}

export const Timetable = memo(function Timetable({
  blocks,
  language,
  playing,
}: TimetableProps) {
  const values = useMemo(
    () => boardValuesOf(blocks, language),
    [blocks, language],
  );
  const text = words[language];
  const spoken = playing === null ? undefined : values.fieldOf.get(playing);
  return (
    <dl className="timetable" lang={text.tag}>
      {fields.map((field) => (
        <div
          key={field}
          className={`timetable-${field}`}
          data-spoken={field === spoken ? true : undefined}
        >
          <dt>{text[field]}</dt>
          <dd>{values[field]}</dd>
        </div>
      ))}
    </dl>
  );
});
