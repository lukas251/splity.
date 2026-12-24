export const FREE_PER_DAY = 3;
export type Quota = { day: string; used: number };

const localDay = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function remainingToday(quota: Quota | null, now: Date): number {
  if (!quota || quota.day !== localDay(now)) return FREE_PER_DAY;
  return Math.max(0, FREE_PER_DAY - quota.used);
}

export function countSplit(quota: Quota | null, now: Date): Quota {
  const day = localDay(now);
  return { day, used: quota?.day === day ? quota.used + 1 : 1 };
}
