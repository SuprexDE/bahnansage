import { useEffect, type RefObject } from "react";

const holdMs = 500;
const slack = 8;

interface Hold {
  timer: number;
  target: Element;
  x: number;
  y: number;
}

export function useLongPress(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let hold: Hold | null = null;
    let hasOpened = false;

    const letGo = () => {
      clearTimeout(hold?.timer);
      hold = null;
    };
    const open = () => {
      if (hold === null) {
        return;
      }
      const { target, x, y } = hold;
      letGo();
      const isUnhandled = target.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
        }),
      );
      hasOpened = !isUnhandled;
    };
    const onDown = (event: PointerEvent) => {
      letGo();
      hasOpened = false;
      const { target, clientX, clientY } = event;
      const canHold =
        event.pointerType === "touch" &&
        event.isPrimary &&
        target instanceof Element &&
        root.current?.contains(target) === true &&
        target.closest("input, select, a") === null;
      if (canHold) {
        const timer = window.setTimeout(open, holdMs);
        hold = { timer, target, x: clientX, y: clientY };
      }
    };
    const onMove = ({ clientX, clientY }: PointerEvent) => {
      if (
        hold !== null &&
        Math.hypot(clientX - hold.x, clientY - hold.y) > slack
      ) {
        letGo();
      }
    };
    const swallow = (event: Event) => {
      if (hasOpened) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onNativeMenu = (event: Event) => {
      letGo();
      swallow(event);
    };
    const onClick = (event: MouseEvent) => {
      if (event.detail > 0) {
        swallow(event);
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", letGo);
    window.addEventListener("pointercancel", letGo);
    window.addEventListener("contextmenu", onNativeMenu, true);
    window.addEventListener("click", onClick, true);
    return () => {
      letGo();
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", letGo);
      window.removeEventListener("pointercancel", letGo);
      window.removeEventListener("contextmenu", onNativeMenu, true);
      window.removeEventListener("click", onClick, true);
    };
  }, [root]);
}
