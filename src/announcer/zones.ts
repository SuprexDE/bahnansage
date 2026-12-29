export type Zone = "board" | "world" | "bin" | "box" | "floating";

type Attach = (element: HTMLElement | null) => void;

export class DropZones {
  readonly #elements = new Map<Zone, HTMLElement>();
  readonly #attaching = new Map<Zone, Attach>();

  attach(zone: Zone): Attach {
    const known = this.#attaching.get(zone);
    if (known !== undefined) {
      return known;
    }
    const attach: Attach = (element) => {
      if (element === null) {
        this.#elements.delete(zone);
      } else {
        this.#elements.set(zone, element);
      }
    };
    this.#attaching.set(zone, attach);
    return attach;
  }

  of(zone: Zone): HTMLElement | null {
    return this.#elements.get(zone) ?? null;
  }
}
