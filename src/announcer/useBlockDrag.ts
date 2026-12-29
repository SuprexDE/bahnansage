import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { chainHolding, chainWith } from "./chains";
import type { Language } from "./catalogue";
import { arranged, headHeight, sizeOf, type PlacedChain } from "./layout";
import { counted } from "./looks";
import { clipOf, copyOf, type Block, type Chain } from "./model";
import { lifted, snapped, snapTarget, type SnapTarget } from "./snapping";
import type { DropZones } from "./zones";

const slack = 5;
const scrollZone = 24;
const scrollStep = 9;

export type DragSource =
  | { kind: "block"; id: string }
  | { kind: "chain"; id: string }
  | { kind: "stock"; block: Block };

export type Target =
  | { type: "bin" }
  | { type: "out" }
  | ({ type: "snap" } & SnapTarget)
  | { type: "free"; x: number; y: number };

interface Press {
  source: DragSource;
  pointer: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  takesRest: boolean;
}

export interface Drag {
  source: DragSource;
  remaining: readonly Chain[];
  placed: readonly PlacedChain[];
  carried: Block[];
  language: Language;
  chainId: string | null;
  left: number;
  top: number;
  offsetX: number;
  offsetY: number;
  target: Target;
}

interface Options {
  chains: readonly Chain[];
  areaWidth: number;
  language: Language;
  zones: DropZones;
  onLift: () => void;
  onDrop: (chains: Chain[], chainId: string | null, message: string) => void;
}

function isInside(
  element: HTMLElement | null,
  { clientX, clientY }: { clientX: number; clientY: number },
): boolean {
  if (element === null) {
    return false;
  }
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return (
    clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
  );
}

type Lift = Omit<Drag, "placed" | "left" | "top" | "target">;

function isSameTarget(one: Target, other: Target): boolean {
  return one.type === "snap" && other.type === "snap"
    ? one.chainId === other.chainId && one.index === other.index
    : one.type === other.type;
}

function liftOff(
  press: Press,
  chains: readonly Chain[],
  chosenLanguage: Language,
): Lift | null {
  const { source, offsetX, offsetY, takesRest } = press;
  const common = { source, offsetX, offsetY };
  if (source.kind === "stock") {
    return {
      ...common,
      remaining: chains,
      carried: [copyOf(source.block)],
      language: clipOf(source.block)?.language ?? chosenLanguage,
      chainId: null,
    };
  }
  if (source.kind === "chain") {
    const chain = chains.find(({ id }) => id === source.id);
    return chain === undefined
      ? null
      : {
          ...common,
          offsetY: offsetY - headHeight,
          remaining: chains.filter((other) => other !== chain),
          carried: chain.blocks,
          language: chain.language,
          chainId: chain.id,
        };
  }
  const chain = chainHolding(chains, source.id);
  if (chain === null) {
    return null;
  }
  const { remaining, carried } = lifted(chains, source.id, takesRest);
  return {
    ...common,
    remaining,
    carried,
    language: chain.language,
    chainId: null,
  };
}

export function useBlockDrag({
  chains,
  areaWidth,
  language: chosenLanguage,
  zones,
  onLift,
  onDrop,
}: Options) {
  const press = useRef<Press | null>(null);
  const current = useRef<Drag | null>(null);
  const hasDragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);

  const show = (next: Drag | null) => {
    current.current = next;
    setDrag(next);
  };

  const targetOf = (event: globalThis.PointerEvent, moving: Drag): Target => {
    if (isInside(zones.of("bin"), event) || isInside(zones.of("box"), event)) {
      return { type: "bin" };
    }
    const world = zones.of("world");
    if (world === null || !isInside(zones.of("board"), event)) {
      return { type: "out" };
    }
    const bounds = world.getBoundingClientRect();
    const x = event.clientX - moving.offsetX - bounds.left;
    const y = event.clientY - moving.offsetY - bounds.top;
    const snap = snapTarget(moving.placed, moving.carried, x, y);
    return snap === null ? { type: "free", x, y } : { type: "snap", ...snap };
  };

  const move = useEffectEvent((event: globalThis.PointerEvent) => {
    const pressed = press.current;
    if (pressed?.pointer !== event.pointerId) {
      return;
    }
    let moving = current.current;
    if (moving === null) {
      const distance = Math.hypot(
        event.clientX - pressed.startX,
        event.clientY - pressed.startY,
      );
      if (distance < slack) {
        return;
      }
      const made = liftOff(pressed, chains, chosenLanguage);
      if (made === null) {
        return;
      }
      const [first] = made.carried;
      const widest = first === undefined ? 0 : sizeOf(first).width - 6;
      moving = {
        ...made,
        offsetX: Math.min(made.offsetX, widest),
        placed: arranged(made.remaining, areaWidth),
        left: 0,
        top: 0,
        target: { type: "out" },
      };
      hasDragged.current = true;
      onLift();
    }
    const board = zones.of("board");
    if (board !== null && isInside(board, event)) {
      const { top, bottom } = board.getBoundingClientRect();
      if (event.clientY > bottom - scrollZone) {
        board.scrollBy(0, scrollStep);
      } else if (event.clientY < top + scrollZone) {
        board.scrollBy(0, -scrollStep);
      }
    }
    const left = event.clientX - moving.offsetX;
    const top = event.clientY - moving.offsetY;
    const target = targetOf(event, moving);
    if (current.current !== null && isSameTarget(target, moving.target)) {
      const floating = zones.of("floating");
      floating?.style.setProperty("left", `${String(left)}px`);
      floating?.style.setProperty("top", `${String(top)}px`);
    } else {
      show({ ...moving, left, top, target });
    }
  });

  const release = useEffectEvent((event: globalThis.PointerEvent) => {
    if (press.current?.pointer !== event.pointerId) {
      return;
    }
    press.current = null;
    const moving = current.current;
    if (moving === null) {
      return;
    }
    show(null);
    const { source, remaining, placed, carried, language, chainId } = moving;
    const target = targetOf(event, moving);
    const isNew = source.kind === "stock";
    if (target.type === "out") {
      return;
    }
    if (target.type === "bin") {
      if (!isNew) {
        onDrop(
          [...remaining],
          null,
          `${counted(carried.length, "block")} deleted.`,
        );
      }
      return;
    }
    if (target.type === "snap") {
      onDrop(
        snapped(placed, remaining, carried, target),
        target.chainId,
        "Connected.",
      );
      return;
    }
    const made = chainWith(carried, language, {
      x: target.x,
      y: carried.length > 1 ? target.y - headHeight : target.y,
    });
    const dropped = chainId === null ? made : { ...made, id: chainId };
    onDrop([...remaining, dropped], dropped.id, "");
  });

  const cancelDrag = () => {
    press.current = null;
    show(null);
  };
  const cancel = useEffectEvent((event: globalThis.PointerEvent) => {
    if (press.current?.pointer === event.pointerId) {
      cancelDrag();
    }
  });

  useEffect(() => {
    const onMove = (event: globalThis.PointerEvent) => {
      move(event);
    };
    const onUp = (event: globalThis.PointerEvent) => {
      release(event);
    };
    const onCancel = (event: globalThis.PointerEvent) => {
      cancel(event);
    };
    const forgetPress = () => {
      if (current.current === null) {
        press.current = null;
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("contextmenu", forgetPress);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("contextmenu", forgetPress);
    };
  }, []);

  const startPress = (event: PointerEvent<HTMLElement>, source: DragSource) => {
    hasDragged.current = false;
    if (event.button !== 0) {
      return;
    }
    const element =
      event.currentTarget.closest(".ab-block") ?? event.currentTarget;
    const { left, top } = element.getBoundingClientRect();
    press.current = {
      source,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - left,
      offsetY: event.clientY - top,
      takesRest: event.shiftKey,
    };
  };

  const isClickAfterDrag = (event: { detail: number }) =>
    event.detail > 0 && hasDragged.current;

  return { drag, startPress, cancelDrag, isClickAfterDrag };
}
