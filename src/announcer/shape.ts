export function outline(width: number, hasNotch: boolean, isOpen: boolean) {
  const w = String(width);
  const right = isOpen
    ? `H ${String(width - 4)} Q ${w} 0 ${w} 4 V 19 C ${String(width + 12)} 13 ${String(width + 12)} 43 ${w} 37 V 48 Q ${w} 52 ${String(width - 4)} 52`
    : `H ${String(width - 17)} Q ${String(width - 1)} 0 ${String(width - 1)} 16 V 36 Q ${String(width - 1)} 52 ${String(width - 17)} 52`;
  const left = hasNotch
    ? "H 4 Q 0 52 0 48 V 37 C 12 43 12 13 0 19 V 4 Q 0 0 4 0 Z"
    : "H 9 Q 1 52 1 44 V 8 Q 1 0 9 0 Z";
  return `M 4 0 ${right} ${left}`;
}
