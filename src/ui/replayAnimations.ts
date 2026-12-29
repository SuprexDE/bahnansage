export function replayAnimations(element: Element): void {
  for (const animation of element.getAnimations({ subtree: true })) {
    animation.play();
  }
}
