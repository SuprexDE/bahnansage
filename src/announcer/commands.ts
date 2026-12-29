import type { MenuEntry } from "../ui/openMenu";

const commands = {
  save: { icon: "save", label: "Save" },
  open: { icon: "open", label: "Open" },
  export: { icon: "export", label: "Export as WAV" },
  clear: { icon: "clear", label: "Clear" },
  play: { icon: "play", label: "Play" },
  playAll: { icon: "play", label: "Play all" },
  stop: { icon: "stop", label: "Stop" },
  random: { icon: "random", label: "Random" },
  templates: { icon: "template", label: "Templates" },
  live: { icon: "live", label: "Live trains" },
  undo: { icon: "undo", label: "Undo" },
  redo: { icon: "redo", label: "Redo" },
  tidy: { icon: "tidy", label: "Tidy up" },
} as const;

type CommandName = keyof typeof commands;

export type CommandRuns = Record<CommandName, (() => void) | null>;

export const noCommands: CommandRuns = {
  save: null,
  open: null,
  export: null,
  clear: null,
  play: null,
  playAll: null,
  stop: null,
  random: null,
  templates: null,
  live: null,
  undo: null,
  redo: null,
  tidy: null,
};

export interface Command {
  icon: string;
  label: string;
  run: (() => void) | null;
}

function commandsIn(
  names: readonly CommandName[],
  runs: CommandRuns,
): Command[] {
  return names.map((name) => ({ ...commands[name], run: runs[name] }));
}

export function fileCommands(runs: CommandRuns): Command[] {
  return commandsIn(["save", "open", "export", "clear"], runs);
}

export function barCommands(runs: CommandRuns): Command[][] {
  return [
    commandsIn(
      ["play", "playAll", "stop", "random", "templates", "live"],
      runs,
    ),
    commandsIn(["undo", "redo", "tidy"], runs),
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
    { label: "Paste", shortcut: "Ctrl/Cmd+V", run: edits.paste },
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
