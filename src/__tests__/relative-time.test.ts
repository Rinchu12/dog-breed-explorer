import { formatRelativeTime } from '@/utils/relative-time';

describe('formatRelativeTime', () => {
  const NOW = 1_000_000_000;
  it.each([
    [10_000, 'just now'],
    [60_000, '1 minute ago'],
    [5 * 60_000, '5 minutes ago'],
    [3_600_000, '1 hour ago'],
    [2 * 3_600_000, '2 hours ago'],
    [3 * 86_400_000, '3 days ago'],
  ])('formats %i ms ago as "%s"', (elapsed, expected) => {
    expect(formatRelativeTime(NOW - elapsed, NOW)).toBe(expected);
  });

  it('clamps future timestamps', () => {
    expect(formatRelativeTime(NOW + 5_000, NOW)).toBe('just now');
  });
});
