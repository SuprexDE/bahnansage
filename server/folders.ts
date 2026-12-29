import { readdir, realpath, stat } from "node:fs/promises";
import { join } from "node:path";

const deepest = 12;

interface Entry {
  name: string;
  isFolder: boolean;
}

async function entriesOf(folder: string): Promise<Entry[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  const found = await Promise.all(
    entries.map(async (entry): Promise<Entry | null> => {
      const { name } = entry;
      if (name.startsWith(".")) {
        return null;
      }
      const kind = entry.isSymbolicLink()
        ? await stat(join(folder, name)).catch(() => null)
        : entry;
      return kind?.isDirectory() === true || kind?.isFile() === true
        ? { name, isFolder: kind.isDirectory() }
        : null;
    }),
  );
  return found.filter((entry) => entry !== null);
}

export async function subfoldersOf(folder: string): Promise<string[]> {
  const entries = await entriesOf(folder);
  return entries.filter(({ isFolder }) => isFolder).map(({ name }) => name);
}

export async function filesBelow(
  folder: string,
  prefix = "",
  above: readonly string[] = [],
): Promise<string[]> {
  const real = await realpath(folder);
  if (above.length > deepest || above.includes(real)) {
    return [];
  }
  const files: string[] = [];
  for (const { name, isFolder } of await entriesOf(folder)) {
    const path = `${prefix}${name}`;
    if (isFolder) {
      const below = filesBelow(join(folder, name), `${path}/`, [
        ...above,
        real,
      ]);
      files.push(...(await below.catch(() => [])));
    } else {
      files.push(path);
    }
  }
  return files;
}
