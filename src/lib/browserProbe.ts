import type { BrowserCapabilityReport } from '../shared/studioTypes.ts';

export function probeBrowserCapabilities(): BrowserCapabilityReport {
  let webgl2 = false;
  let canvas2d = false;

  try {
    const canvas = document.createElement('canvas');
    canvas2d = Boolean(canvas.getContext('2d'));
    webgl2 = Boolean(canvas.getContext('webgl2'));
  } catch {
    webgl2 = false;
    canvas2d = false;
  }

  const nav = navigator as Navigator & { deviceMemory?: number };

  return {
    userAgent: navigator.userAgent,
    webgl2,
    canvas2d,
    webCodecsVideoEncoder: typeof window !== 'undefined' && 'VideoEncoder' in window,
    webCodecsAudioEncoder: typeof window !== 'undefined' && 'AudioEncoder' in window,
    webAudio:
      typeof window !== 'undefined' &&
      ('AudioContext' in window || 'webkitAudioContext' in window),
    indexedDB: typeof window !== 'undefined' && 'indexedDB' in window,
    svgDom: typeof document !== 'undefined' && typeof SVGElement !== 'undefined',
    deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    screenResolution: `${window.screen.width} × ${window.screen.height}`,
  };
}
