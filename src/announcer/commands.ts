import type { MenuEntry } from "../ui/openMenu";

const labels = {
  save: "Save",
  open: "Open",
  export: "Export as WAV",
  clear: "Clear",
  play: "Play",
  stop: "Stop",
  random: "Random",
  templates: "Templates",
  live: "Live trains",
  undo: "Undo",
  redo: "Redo",
  tidy: "Tidy up",
} as const;

type CommandName = keyof typeof labels;

export type CommandRuns = Record<CommandName, (() => void) | null>;

export const noCommands: CommandRuns = {
  save: null,
  open: null,
  export: null,
  clear: null,
  play: null,
  stop: null,
  random: null,
  templates: null,
  live: null,
  undo: null,
  redo: null,
  tidy: null,
};

export interface Command {
  name: CommandName;
  label: string;
  run: (() => void) | null;
}

function commandsIn(
  names: readonly CommandName[],
  runs: CommandRuns,
): Command[] {
  return names.map((name) => ({ name, label: labels[name], run: runs[name] }));
}

export function fileCommands(runs: CommandRuns): Command[] {
  return commandsIn(["save", "open", "export", "clear"], runs);
}

export function barCommands(runs: CommandRuns): Command[][] {
  return [
    commandsIn(
      [runs.stop === null ? "play" : "stop", "random", "templates", "live"],
      runs,
    ),
    commandsIn(["undo", "redo"], runs),
  ];
}

export function entryOf({ label, run }: Pick<Command, "label" | "run">) {
  return {
    label,
    disabled: run === null,
    onClick: () => {
      run?.();
    },
  };
}

export interface AreaEdits {
  paste: (() => void) | null;
  selectAll: (() => void) | null;
}

export function areaMenu(runs: CommandRuns, edits: AreaEdits): MenuEntry[] {
  const editEntries = [
    { label: "Paste below", shortcut: "Ctrl/Cmd+V", run: edits.paste },
    { label: "Select all", shortcut: "Ctrl/Cmd+A", run: edits.selectAll },
  ].map(({ shortcut, ...command }) => ({ ...entryOf(command), shortcut }));
  return [
    ...editEntries,
    { type: "separator" },
    ...commandsIn(["random", "undo", "redo", "tidy", "clear"], runs).map(
      entryOf,
    ),
  ];
}
