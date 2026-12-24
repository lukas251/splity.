import { formatDuration, formatSize, parseDuration, LENGTH_STEPS, nearestStep } from '../core/format';

test('formats durations', () => {
  expect(formatDuration(5)).toBe('0:05');
  expect(formatDuration(402.4)).toBe('6:42');
  expect(formatDuration(59.97)).toBe('1:00');
  expect(formatDuration(3725)).toBe('1:02:05');
});
test('formats sizes with local units', () => {
  expect(formatSize(1_240_000_000, 'fr')).toBe('1,2 Go');
  expect(formatSize(1_240_000_000, 'en')).toBe('1.2 GB');
  expect(formatSize(85_300_000, 'fr')).toBe('85 Mo');
  expect(formatSize(400_000, 'fr')).toBe('0,4 Mo');
});
test('reads seconds and minutes:seconds, within 5 s to 10 min', () => {
  expect(parseDuration('90')).toBe(90);
  expect(parseDuration('1:30')).toBe(90);
  expect(parseDuration(' 2 ')).toBe(5);
  expect(parseDuration('99:00')).toBe(600);
  expect(parseDuration('')).toBeNull();
  expect(parseDuration('abc')).toBeNull();
});
test('slider steps go from 5 s to 10 min', () => {
  expect(LENGTH_STEPS[0]).toBe(5);
  expect(LENGTH_STEPS[LENGTH_STEPS.length - 1]).toBe(600);
  expect(LENGTH_STEPS[nearestStep(61)]).toBe(60);
});
