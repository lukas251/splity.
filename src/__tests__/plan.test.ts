import { planCuts, estimateParts, maxEqualParts, type Segment } from '../core/plan';

// Keyframe grids like the ones real files have.
const every = (gop: number) => async (t: number) => Math.floor(t / gop + 1e-9) * gop;

function expectContiguous(segs: Segment[], duration: number) {
  expect(segs[0].start).toBe(0);
  expect(segs[segs.length - 1].end).toBe(duration);
  for (let i = 1; i < segs.length; i++) expect(segs[i].start).toBe(segs[i - 1].end);
  for (const s of segs) expect(s.end).toBeGreaterThan(s.start);
}

test('cuts 6:42 into 7 parts of at most 60 s', async () => {
  const segs = await planCuts(402, { kind: 'length', seconds: 60 }, every(1));
  expectContiguous(segs, 402);
  expect(segs).toHaveLength(7);
  expect(segs[6]).toEqual({ start: 360, end: 402 });
});

test('moves cuts back to a keyframe, so a part never exceeds the limit', async () => {
  const segs = await planCuts(402, { kind: 'length', seconds: 60 }, every(1.001));
  expectContiguous(segs, 402);
  expect(segs[0].end).toBeCloseTo(59.059, 3);
  for (const s of segs) expect(s.end - s.start).toBeLessThanOrEqual(60);
});

test('cuts at the exact time when the nearest keyframe is too far away', async () => {
  const segs = await planCuts(100, { kind: 'length', seconds: 30 }, every(50));
  expect(segs.map((s) => s.end)).toEqual([30, 60, 90, 100]);
});

test('never leaves a last part shorter than a second', async () => {
  const segs = await planCuts(120.3, { kind: 'length', seconds: 60 }, every(0.5));
  expectContiguous(segs, 120.3);
  const last = segs[segs.length - 1];
  expect(last.end - last.start).toBeGreaterThanOrEqual(1);
  for (const s of segs) expect(s.end - s.start).toBeLessThanOrEqual(60);
});

test('a video that already fits stays in one part', async () => {
  expect(await planCuts(45, { kind: 'length', seconds: 60 }, every(1))).toEqual([{ start: 0, end: 45 }]);
  expect(await planCuts(60, { kind: 'length', seconds: 60 }, every(1))).toEqual([{ start: 0, end: 60 }]);
});

test('makes exactly the number of equal parts requested', async () => {
  for (const [n, gop] of [[2, 1], [7, 2], [40, 5], [60, 10]] as const) {
    const segs = await planCuts(402, { kind: 'parts', count: n }, every(gop));
    expectContiguous(segs, 402);
    expect(segs).toHaveLength(n);
  }
});

test('handles 30 minutes in 5 s parts', async () => {
  const segs = await planCuts(1800, { kind: 'length', seconds: 5 }, every(1));
  expectContiguous(segs, 1800);
  expect(segs).toHaveLength(360);
});

test('stays contiguous for many durations, lengths and keyframe spacings', async () => {
  for (let i = 0; i < 400; i++) {
    const d = 5 + ((i * 97.13) % 1795);
    const len = 5 + ((i * 31.7) % 595);
    const segs = await planCuts(d, { kind: 'length', seconds: len }, every(0.2 + ((i * 0.37) % 12)));
    expectContiguous(segs, d);
    for (const s of segs) expect(s.end - s.start).toBeLessThanOrEqual(len + 1e-6);
  }
});

test('estimates the count before keyframes are known', () => {
  expect(estimateParts(402, { kind: 'length', seconds: 60 })).toBe(7);
  expect(estimateParts(360, { kind: 'length', seconds: 60 })).toBe(6);
  expect(estimateParts(402, { kind: 'parts', count: 4 })).toBe(4);
});

test('limits equal parts so each lasts at least 2 s', () => {
  expect(maxEqualParts(9)).toBe(4);
  expect(maxEqualParts(1800)).toBe(60);
  expect(maxEqualParts(3)).toBe(1);
});
