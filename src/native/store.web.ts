import type { Plan, PlanId, PurchaseResult } from './types';

/** Browser preview only: sample prices. On iPhone, prices come from the App Store. */
export const readPro = async () => false;
export const restore = async () => false;
export const loadPlans = async (): Promise<Plan[]> => [
  { id: 'weekly', price: '2,99 €' },
  { id: 'yearly', price: '19,99 €' },
  { id: 'lifetime', price: '39,99 €' },
];
export const watchPurchases = (_onPro: () => void) => () => {};
export const buy = async (_id: PlanId): Promise<PurchaseResult> => 'pro';
export const manageSubscription = () => {};
