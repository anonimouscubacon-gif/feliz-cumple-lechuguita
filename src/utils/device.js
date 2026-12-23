export const haptic = (pattern = 12) => {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* sin soporte (iOS) */ }
};
export const fullscreenSupported = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
export async function toggleFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } else {
    await (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  }
}
export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}
