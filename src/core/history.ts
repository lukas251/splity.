import type { PresetId } from './presets';

/** Paths are relative to the clips folder: iOS changes the absolute path on every app update. */
export type Clip = { file: string; thumb: string | null; duration: number };
export type Split = { id: string; pro: boolean; createdAt: number; presetId: PresetId; duration: number; clips: Clip[] };

/** Free keeps the latest split only. Anything made with Pro is never removed automatically. */
export function addSplit(splits: Split[], added: Split): { splits: Split[]; removed: Split[] } {
  if (added.pro) return { splits: [added, ...splits], removed: [] };
  return { splits: [added, ...splits.filter((s) => s.pro)], removed: splits.filter((s) => !s.pro) };
}
