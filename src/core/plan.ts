export type Segment = { start: number; end: number };
export type SplitMode = { kind: 'length'; seconds: number } | { kind: 'parts'; count: number };
/** Returns the last keyframe at or before `seconds`. */
export type KeyframeBefore = (seconds: number) => Promise<number>;

const MIN_LAST_PART = 1;
const MIN_EQUAL_PART = 2;
const MAX_PARTS = 60;

export function maxEqualParts(duration: number): number {
  return Math.min(MAX_PARTS, Math.max(1, Math.floor(duration / MIN_EQUAL_PART)));
}

export function estimateParts(duration: number, mode: SplitMode): number {
  if (mode.kind === 'parts') return mode.count;
  return Math.max(1, Math.ceil(duration / mode.seconds - 1e-9));
}

/**
 * Without re-encoding, a clip can only begin cleanly on a keyframe. Each cut moves back
 * to the nearest one, unless it is so far that the clip would be noticeably short
 * (then we cut at the exact time and the file carries an edit list).
 * Every part starts exactly where the previous one ends.
 */
export async function planCuts(duration: number, mode: SplitMode, keyframeBefore: KeyframeBefore): Promise<Segment[]> {
  const partLength = mode.kind === 'length' ? mode.seconds : duration / mode.count;
  const tolerance = Math.min(3, partLength * 0.2);

  const place = async (target: number, previous: number) => {
    const key = await keyframeBefore(target);
    return key <= target && target - key <= tolerance && key > previous ? key : target;
  };

  const cuts: number[] = [];
  let previous = 0;
  if (mode.kind === 'parts') {
    for (let i = 1; i < mode.count; i++) {
      previous = await place((duration * i) / mode.count, previous);
      cuts.push(previous);
    }
  } else {
    while (duration - previous > mode.seconds + 1e-6) {
      const target = Math.min(previous + mode.seconds, duration - MIN_LAST_PART);
      previous = await place(target, previous);
      cuts.push(previous);
    }
  }

  const edges = [0, ...cuts, duration];
  return edges.slice(1).map((end, i) => ({ start: edges[i], end }));
}
