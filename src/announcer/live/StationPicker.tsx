import { useMemo, useState } from "react";
import type { Clip } from "../catalogue";
import { StationResults } from "./StationResults";
import { findStations } from "./stations";

interface StationPickerProps {
  name: string;
  onPick: (file: string) => void;
}

export function StationPicker({ name, onPick }: StationPickerProps) {
  const [text, setText] = useState<string | null>(null);
  const isSearching = text !== null && text.trim() !== "";
  const found = useMemo(
    () => (text === null || text.trim() === "" ? [] : findStations(text)),
    [text],
  );
  const pick = (station: Clip | undefined) => {
    if (station !== undefined) {
      onPick(station.file);
      setText(null);
    }
  };
  return (
    <form
      className="ab-live-station"
      onSubmit={(event) => {
        event.preventDefault();
        pick(found[0]);
      }}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget)) {
          setText(null);
        }
      }}
    >
      <input
        type="search"
        aria-label="Station"
        autoComplete="off"
        spellCheck={false}
        placeholder="Station in Germany, or its short code such as AH"
        value={text ?? name}
        onFocus={({ currentTarget }) => {
          currentTarget.select();
        }}
        onChange={({ target }) => {
          setText(target.value);
        }}
      />
      {isSearching && <StationResults found={found} onPick={pick} />}
    </form>
  );
}
