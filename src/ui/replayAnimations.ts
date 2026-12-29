export function replayAnimations(element: Element): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  for (const animation of element.getAnimations({ subtree: true })) {
    animation.play();
  }
}
