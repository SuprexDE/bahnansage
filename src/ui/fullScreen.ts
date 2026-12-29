export async function enterFullScreen(): Promise<void> {
  if (!("requestFullscreen" in document.documentElement)) {
    return;
  }
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    return;
  }
}

export async function leaveFullScreen(): Promise<void> {
  if (document.fullscreenElement == null) {
    return;
  }
  try {
    await document.exitFullscreen();
  } catch {
    return;
  }
}
