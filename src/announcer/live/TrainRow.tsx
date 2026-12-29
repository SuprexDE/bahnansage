import type { MouseEvent } from "react";
import type { LiveTrain } from "../../../shared/liveTrains";
import { Icon } from "../glyphs";
import {
  delayOf,
  hasChangedPlatform,
  shortNameOf,
  skippedStops,
  timeAt,
} from "./trains";

function noteOf(train: LiveTrain, stationName: string): string {
  const skipped = skippedStops(train, stationName).map(({ name }) => name);
  return [
    train.is_cancelled ? "Cancelled" : "",
    hasChangedPlatform(train)
      ? `Platform ${train.platform ?? ""} instead of ${train.scheduled_platform ?? ""}`
      : "",
    skipped.length === 0 || train.is_cancelled
      ? ""
      : `Not stopping at ${skipped.join(", ")}`,
    train.reasons[0] ?? "",
  ]
    .filter((part) => part !== "")
    .join(". ");
}

interface TrainRowProps {
  train: LiveTrain;
  stationName: string;
  onAnnounce: (train: LiveTrain) => void;
  onMenu: (event: MouseEvent, train: LiveTrain) => void;
}

export function TrainRow({
  train,
  stationName,
  onAnnounce,
  onMenu,
}: TrainRowProps) {
  const name = shortNameOf(train);
  const delay = delayOf(train);
  const note = noteOf(train, stationName);
  const goal =
    train.departure === null
      ? `Ends here, from ${train.stops[0]?.name ?? "elsewhere"}`
      : train.destination;
  const isLongDistance = /^(ICE|IC|EC|TGV|RJ|RJX|NJ|ECE)\b/.test(train.name);
  return (
    <tr
      data-long-distance={isLongDistance ? true : undefined}
      data-cancelled={train.is_cancelled ? true : undefined}
      onContextMenu={(event) => {
        onMenu(event, train);
      }}
    >
      <td>
        <span>{timeAt(train)?.scheduled}</span>
        {delay > 0 && <b> +{delay}</b>}
      </td>
      <td>{name}</td>
      <td>
        <span>{goal}</span>
        <small>{train.via.join(", ")}</small>
        {note !== "" && <small className="ab-live-note">{note}</small>}
      </td>
      <td>{train.platform}</td>
      <td>
        <button
          type="button"
          className="ab-live-play"
          aria-label={`Announce ${name}, ${goal}`}
          title="Announce. Right-click for more"
          onClick={() => {
            onAnnounce(train);
          }}
        >
          <Icon name="play" size={18} />
        </button>
      </td>
    </tr>
  );
}
