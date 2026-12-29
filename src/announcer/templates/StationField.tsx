import { useId, useMemo, useRef, useState } from "react";
import type { Clip } from "../catalogue";
import { StationResults } from "../live/StationResults";
import { findSpokenStations, nameOfStation } from "../live/stations";
import type { StationChoice } from "./templates";

const mostFound = 6;

interface StationFieldProps {
  label: string;
  choice: StationChoice;
  onChange: (choice: StationChoice) => void;
}

export function StationField({ label, choice, onChange }: StationFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [isFocused, setFocused] = useState(false);
  const isSearching = choice.file === "" && choice.text.trim() !== "";
  const found = useMemo(
    () =>
      isSearching ? findSpokenStations(choice.text).slice(0, mostFound) : [],
    [isSearching, choice.text],
  );
  const isOpen = isSearching && isFocused;
  const pick = (station: Clip | undefined) => {
    if (station !== undefined) {
      onChange({ file: station.file, text: nameOfStation(station) });
    }
  };
  return (
    <div
      className="ab-template-station"
      onFocus={() => {
        setFocused(true);
      }}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget)) {
          setFocused(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.stopPropagation();
          input.current?.focus();
          setFocused(false);
        }
      }}
    >
      <label htmlFor={id}>{label}</label>
      <input
        ref={input}
        id={id}
        type="search"
        autoComplete="off"
        spellCheck={false}
        value={choice.text}
        onFocus={({ currentTarget }) => {
          currentTarget.select();
        }}
        onChange={({ target }) => {
          setFocused(true);
          onChange({ file: "", text: target.value });
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && isSearching) {
            event.preventDefault();
            pick(found[0]);
          }
        }}
      />
      {isOpen && (
        <StationResults
          found={found}
          onPick={(station) => {
            input.current?.focus();
            pick(station);
          }}
        />
      )}
    </div>
  );
}
