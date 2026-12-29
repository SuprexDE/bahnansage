import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { closeMenu, openedMenu, subscribe, type OpenMenu } from "./openMenu";
import "./menu.css";

const edge = 4;

function roleOf({ checked, radio }: { checked?: boolean; radio?: boolean }) {
  if (checked === undefined) {
    return "menuitem";
  }
  return radio === true ? "menuitemradio" : "menuitemcheckbox";
}

function Menu({ entries, x, y }: OpenMenu) {
  const menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const element = menu.current;
    if (element === null) {
      return;
    }
    const { width, height } = element.getBoundingClientRect();
    setPlace({
      left: Math.max(edge, Math.min(x, window.innerWidth - width - edge)),
      top: Math.max(edge, Math.min(y, window.innerHeight - height - edge)),
    });
  }, [x, y]);

  useEffect(() => {
    const before = document.activeElement;
    menu.current?.focus({ preventScroll: true });
    return () => {
      const isFocusLost =
        document.activeElement === null ||
        document.activeElement === document.body;
      if (isFocusLost && before instanceof HTMLElement) {
        before.focus({ preventScroll: true });
      }
    };
  }, []);

  const move = useEffectEvent((key: string) => {
    const items = Array.from(
      menu.current?.querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      ) ?? [],
    );
    const at = items.findIndex((item) => item === document.activeElement);
    const goals: Partial<Record<string, number>> = {
      ArrowDown: at + 1,
      ArrowUp: at < 0 ? items.length - 1 : at - 1,
      Home: 0,
      End: items.length - 1,
    };
    const goal = goals[key];
    if (goal !== undefined && items.length > 0) {
      items[(goal + items.length) % items.length]?.focus();
    }
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === "Escape" || event.key === "Tab") {
        event.preventDefault();
        closeMenu();
      } else if (event.key !== "Enter" && event.key !== " ") {
        event.preventDefault();
        move(event.key);
      }
    };
    const onPress = ({ target }: PointerEvent) => {
      if (!(target instanceof Node) || !menu.current?.contains(target)) {
        closeMenu();
      }
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("blur", closeMenu);
    window.addEventListener("resize", closeMenu);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("blur", closeMenu);
      window.removeEventListener("resize", closeMenu);
    };
  }, []);

  return (
    <div
      ref={menu}
      className="menu"
      role="menu"
      tabIndex={-1}
      style={place}
      onContextMenu={(event) => {
        event.preventDefault();
      }}
    >
      {entries.map((entry, index) =>
        entry.type === "separator" ? (
          <hr key={index} />
        ) : (
          <button
            key={index}
            type="button"
            role={roleOf(entry)}
            aria-checked={entry.checked}
            disabled={entry.disabled}
            data-bold={entry.bold === true ? true : undefined}
            onPointerEnter={({ currentTarget }) => {
              currentTarget.focus({ preventScroll: true });
            }}
            onClick={() => {
              closeMenu();
              entry.onClick?.();
            }}
          >
            <span className="menu-mark" aria-hidden="true">
              {entry.checked === true ? (
                <svg width="12" height="12" viewBox="0 0 12 12">
                  {entry.radio === true ? (
                    <circle cx="6" cy="6" r="3.5" fill="currentColor" />
                  ) : (
                    <path
                      d="M1.5 6.5l3 3 6-7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  )}
                </svg>
              ) : (
                entry.icon
              )}
            </span>
            <span>{entry.label}</span>
            {entry.shortcut !== undefined && <kbd>{entry.shortcut}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}

export function ContextMenuHost() {
  const menu = useSyncExternalStore(subscribe, openedMenu);
  return menu === null
    ? null
    : createPortal(<Menu key={menu.id} {...menu} />, document.body);
}
