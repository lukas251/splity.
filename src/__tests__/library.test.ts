import { FREE_PER_DAY, remainingToday, countSplit } from '../core/quota';
import { addSplit, type Split } from '../core/history';
import { makeT } from '../core/i18n';

const day = (d: number, h = 12) => new Date(2026, 11, d, h);

test('gives 3 free splits per day and resets at local midnight', () => {
  let q = null as ReturnType<typeof countSplit> | null;
  expect(remainingToday(q, day(24))).toBe(FREE_PER_DAY);
  for (let i = 0; i < 3; i++) q = countSplit(q, day(24, 23));
  expect(remainingToday(q, day(24, 23))).toBe(0);
  expect(remainingToday(q, day(25, 0))).toBe(3);
  expect(remainingToday(countSplit(q, day(25, 0)), day(25))).toBe(2);
});

const split = (id: string, pro: boolean): Split => ({ id, pro, createdAt: 0, presetId: 'custom', duration: 1, clips: [] });

test('free keeps only the latest split and reports the ones to erase', () => {
  const r = addSplit([split('a', false)], split('b', false));
  expect(r.splits.map((s) => s.id)).toEqual(['b']);
  expect(r.removed.map((s) => s.id)).toEqual(['a']);
});
test('Pro keeps everything, newest first', () => {
  const r = addSplit([split('a', false)], split('b', true));
  expect(r.splits.map((s) => s.id)).toEqual(['b', 'a']);
  expect(r.removed).toEqual([]);
});
test('splits made with Pro survive the end of a subscription', () => {
  const r = addSplit([split('p', true), split('f', false)], split('n', false));
  expect(r.splits.map((s) => s.id)).toEqual(['n', 'p']);
});

test('translates with plurals', () => {
  const fr = makeT('fr'), en = makeT('en');
  expect(fr('willCut', { n: 7 })).toBe('Ta vidéo sera coupée en 7 parties');
  expect(en('willCut', { n: 7 })).toBe('Your video will be cut into 7 parts');
  expect(fr('freeLeft', { n: 1 })).toBe('1 découpe gratuite restante aujourd’hui');
  expect(fr('freeLeft', { n: 2 })).toBe('2 découpes gratuites restantes aujourd’hui');
  expect(fr('freeLeft', { n: 0 })).toBe('0 découpe gratuite restante aujourd’hui');
  expect(en('freeLeft', { n: 0 })).toBe('0 free splits left today');
});
