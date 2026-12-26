import { defaultProbabilityView, type ProbabilityView } from '@trace/map';

const STORAGE_KEY = 'trace.probabilityView';

/** A saved choice, field by field: a damaged or unknown value falls back to the default. */
export function parseProbabilityView(raw: string | null): ProbabilityView {
  let value: unknown = null;
  try {
    value = raw ? JSON.parse(raw) : null;
  } catch {
    // A damaged value is the same as none.
  }
  const saved = typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};
  const { heat, containment, opacity } = defaultProbabilityView;
  return {
    heat: 'heat' in saved && typeof saved.heat === 'boolean' ? saved.heat : heat,
    containment: 'containment' in saved && typeof saved.containment === 'boolean' ? saved.containment : containment,
    opacity:
      'opacity' in saved && typeof saved.opacity === 'number' && saved.opacity >= 0 && saved.opacity <= 1
        ? saved.opacity
        : opacity,
  };
}

/** The probability layer's setting chosen on this device, kept across reloads and missions. */
export function readProbabilityView(): ProbabilityView {
  try {
    return parseProbabilityView(localStorage.getItem(STORAGE_KEY));
  } catch {
    // Storage can be blocked; the default is fine.
    return defaultProbabilityView;
  }
}

export function saveProbabilityView(view: ProbabilityView) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(view));
  } catch {
    // Not persisting is fine.
  }
}
