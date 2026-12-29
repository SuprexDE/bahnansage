import type { Clip } from "../catalogue";
import { nameOfStation } from "./stations";

interface StationResultsProps {
  found: readonly Clip[];
  onPick: (station: Clip) => void;
}

export function StationResults({ found, onPick }: StationResultsProps) {
  return (
    <ul className="ab-stations">
      {found.length === 0 && <li>No station of this name</li>}
      {found.map((station) => (
        <li key={station.key}>
          <button
            type="button"
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={() => {
              onPick(station);
            }}
          >
            <span>{nameOfStation(station)}</span>
            <small>{station.code}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
