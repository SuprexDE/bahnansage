import { openContextMenu, type MenuEntry } from "../ui/openMenu";
import {
  barCommands,
  entryOf,
  fileCommands,
  type CommandRuns,
} from "./commands";
import {
  loudspeakerNames,
  loudspeakers,
  placeNames,
  places,
  type SoundSettings,
} from "./acoustics/settings";
import { Icon } from "./glyphs";

interface CommandBarProps {
  runs: CommandRuns;
  sound: SoundSettings;
  onSound: (sound: SoundSettings) => void;
  volume: number;
  onVolume: (volume: number) => void;
}

function soundMenu(
  sound: SoundSettings,
  onSound: (sound: SoundSettings) => void,
): MenuEntry[] {
  return [
    ...places.map((place) => ({
      label: placeNames[place],
      radio: true,
      checked: place === sound.place,
      onClick: () => {
        onSound({ ...sound, place });
      },
    })),
    { type: "separator" },
    ...loudspeakers.map((loudspeaker) => ({
      label: loudspeakerNames[loudspeaker],
      radio: true,
      checked: loudspeaker === sound.loudspeaker,
      onClick: () => {
        onSound({ ...sound, loudspeaker });
      },
    })),
    { type: "separator" },
    {
      label: "Background sounds",
      checked: sound.hasBackground,
      onClick: () => {
        onSound({ ...sound, hasBackground: !sound.hasBackground });
      },
    },
  ];
}

export function CommandBar({
  runs,
  sound,
  onSound,
  volume,
  onVolume,
}: CommandBarProps) {
  return (
    <header className="ab-commands" role="toolbar" aria-label="Commands">
      <h1>Bahnansage</h1>
      <div>
        <button
          type="button"
          className="ab-file"
          aria-haspopup="menu"
          onClick={({ currentTarget }) => {
            const { left, bottom } = currentTarget.getBoundingClientRect();
            openContextMenu(
              { clientX: left, clientY: bottom },
              fileCommands(runs).map((command) => ({
                ...entryOf(command),
                icon: <Icon name={command.name} size={16} />,
              })),
            );
          }}
        >
          File
          <svg width="8" height="5" viewBox="0 0 8 5" aria-hidden="true">
            <path d="M0 0h8L4 5z" fill="currentColor" />
          </svg>
        </button>
      </div>
      {barCommands(runs).map((commands) => (
        <div key={commands.at(-1)?.name}>
          {commands.map(({ name, label, run }) => (
            <button
              key={name === "stop" ? "play" : name}
              className={`ab-command-${name}`}
              type="button"
              aria-label={label}
              title={label}
              disabled={run === null}
              onClick={() => {
                run?.();
              }}
            >
              <Icon name={name} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      ))}
      <div>
        <button
          type="button"
          aria-haspopup="menu"
          className="ab-place"
          title="Where the loudspeakers hang and how well they work"
          onClick={({ currentTarget }) => {
            const { left, bottom } = currentTarget.getBoundingClientRect();
            openContextMenu(
              { clientX: left, clientY: bottom },
              soundMenu(sound, onSound),
            );
          }}
        >
          <Icon name="place" />
          <span>{placeNames[sound.place]}</span>
          <svg width="8" height="5" viewBox="0 0 8 5" aria-hidden="true">
            <path d="M0 0h8L4 5z" fill="currentColor" />
          </svg>
        </button>
      </div>
      <label className="ab-volume">
        Volume
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={({ target }) => {
            onVolume(target.valueAsNumber);
          }}
        />
      </label>
    </header>
  );
}
