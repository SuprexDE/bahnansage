import { useLayoutEffect, useRef, useState } from "react";

type Handlers<T> = { [Name in keyof T]: (...args: never[]) => void };

export function useStable<T extends Handlers<T>>(handlers: T): T {
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });
  const [stable] = useState(() => {
    const forwarding = { ...handlers };
    for (const name in handlers) {
      const forward = (...args: never[]) => {
        latest.current[name](...args);
      };
      forwarding[name] = forward as T[typeof name];
    }
    return forwarding;
  });
  return stable;
}
