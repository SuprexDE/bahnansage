export function blockElement(
  root: HTMLElement | null,
  blockId: string,
  inside = "",
): HTMLElement | null {
  return (
    root?.querySelector<HTMLElement>(
      `.ab-surface [data-block-id="${blockId}"] ${inside}`,
    ) ?? null
  );
}
