import { openContextMenu, type MenuEntry } from "../ui/openMenu";
import {
  barCommands,
  entryOf,
  fileCommands,
  type CommandRuns,
} from "./commands";
import { placeNames, places, type SoundSettings } from "./acoustics/settings";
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
      <h1>Station Announcer</h1>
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
                icon: <Icon name={command.icon} size={16} />,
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
        <div key={commands.at(-1)?.label}>
          {commands.map(({ icon, label, run }) => (
            <button
              key={icon === "stop" ? "play" : icon}
              className={`ab-command-${icon}`}
              type="button"
              aria-label={label}
              title={label}
              disabled={run === null}
              onClick={() => {
                run?.();
              }}
            >
              <Icon name={icon} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      ))}
      <div>
        <button
          type="button"
          aria-haspopup="menu"
          title="Where the loudspeakers hang"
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
      <label className="ab-volume" title="Volume">
        Volume
        <input
          type="range"
          aria-label="Volume"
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
