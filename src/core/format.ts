export type Lang = 'fr' | 'en';

export const MIN_LENGTH = 5;
export const MAX_LENGTH = 600;

/** Slider positions: fine for short clips, coarser for long ones. */
export const LENGTH_STEPS: number[] = [];
for (let s = MIN_LENGTH; s <= MAX_LENGTH; s += s < 30 ? 1 : s < 120 ? 5 : 15) LENGTH_STEPS.push(s);

export function nearestStep(seconds: number): number {
  let best = 0;
  LENGTH_STEPS.forEach((s, i) => {
    if (Math.abs(s - seconds) < Math.abs(LENGTH_STEPS[best] - seconds)) best = i;
  });
  return best;
}

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function formatSize(bytes: number, lang: Lang): string {
  const units = lang === 'fr' ? ['Mo', 'Go'] : ['MB', 'GB'];
  const giga = bytes >= 1e9;
  const value = bytes / (giga ? 1e9 : 1e6);
  const text = value < 10 ? value.toFixed(1) : String(Math.round(value));
  return `${lang === 'fr' ? text.replace('.', ',') : text} ${units[giga ? 1 : 0]}`;
}

/** Accepts "90" or "1:30"; clamps to the allowed range. */
export function parseDuration(text: string): number | null {
  const match = text.trim().match(/^(?:(\d{1,3}):)?(\d{1,4})$/);
  if (!match) return null;
  const seconds = Number(match[1] ?? 0) * 60 + Number(match[2]);
  return Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, seconds));
}
