import { openContextMenu, type MenuEntry } from "../ui/openMenu";
import {
  barCommands,
  entryOf,
  fileCommands,
  type CommandRuns,
} from "./commands";
import { placeNames, places, type SoundSettings } from "./acoustics/settings";
import type { Language } from "./catalogue";
import { Icon } from "./glyphs";

const titles: Record<Language, string> = {
  dt: "Abfahrt",
  en: "Departure",
  fr: "Départ",
};

interface CommandBarProps {
  language: Language;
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
  language,
  runs,
  sound,
  onSound,
  volume,
  onVolume,
}: CommandBarProps) {
  return (
    <header className="ab-commands" role="toolbar" aria-label="Commands">
      <h1>{titles[language]}</h1>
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
        <div key={commands.map(({ label }) => label).join()}>
          {commands.map(({ label, run }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              title={label}
              disabled={run === null}
              onClick={() => {
                run?.();
              }}
            >
              {label}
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
          {placeNames[sound.place]}
          <svg width="8" height="5" viewBox="0 0 8 5" aria-hidden="true">
            <path d="M0 0h8L4 5z" fill="currentColor" />
          </svg>
        </button>
      </div>
      <label className="ab-volume" title="Volume">
        <Icon name="volume" />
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
