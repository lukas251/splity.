export type Video = { uri: string; duration: number; size: number; thumb: string | null };
export type SplitProgress = { index: number; progress: number };
export type PlanId = 'weekly' | 'yearly' | 'lifetime';
export type Plan = { id: PlanId; price: string };
export type PurchaseResult = 'pro' | 'cancelled' | 'pending' | 'failed';
