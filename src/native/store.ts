import {
  ErrorCode, fetchProducts, finishTransaction, getAvailablePurchases, initConnection,
  purchaseErrorListener, purchaseUpdatedListener, requestPurchase, restorePurchases, type Purchase,
} from 'expo-iap';
import { Linking } from 'react-native';
import { config } from '../config';
import type { Plan, PlanId, PurchaseResult } from './types';

/** Set only by the free iPhone test build, where App Store purchases do not exist. */
const isTest = process.env.EXPO_PUBLIC_TEST_BUILD === '1';

const ids = config.products;
const isPro = (p: Purchase) => Object.values(ids).includes(p.productId) && p.purchaseState === 'purchased';

let connection: Promise<unknown> | null = null;
function connect() {
  connection ??= initConnection().catch((e) => {
    connection = null;
    throw e;
  });
  return connection;
}

/** Active subscription or lifetime purchase, as StoreKit reports it. */
export async function readPro(): Promise<boolean> {
  if (isTest) throw new Error('test build: keep the saved status');
  await connect();
  return (await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true })).some(isPro);
}

export async function restore(): Promise<boolean> {
  if (isTest) return false;
  await connect();
  await restorePurchases();
  return readPro();
}

export async function loadPlans(): Promise<Plan[]> {
  if (isTest) return (Object.keys(ids) as PlanId[]).map((id) => ({ id, price: 'Test' }));
  await connect();
  const [subs, once] = await Promise.all([
    fetchProducts({ skus: [ids.weekly, ids.yearly], type: 'subs' }),
    fetchProducts({ skus: [ids.lifetime], type: 'in-app' }),
  ]);
  const prices = new Map([...(subs ?? []), ...(once ?? [])].map((p) => [p.id, p.displayPrice]));
  return (Object.keys(ids) as PlanId[]).flatMap((id) => {
    const price = prices.get(ids[id]);
    return price ? [{ id, price }] : [];
  });
}

/** Finishes every purchase, including those approved later or made on another device. */
export function watchPurchases(onPro: () => void): () => void {
  if (isTest) return () => {};
  connect().catch(() => {});
  const sub = purchaseUpdatedListener(async (purchase) => {
    if (!isPro(purchase)) return;
    onPro();
    await finishTransaction({ purchase, isConsumable: false }).catch(() => {});
  });
  return () => sub.remove();
}

export async function buy(id: PlanId): Promise<PurchaseResult> {
  if (isTest) return 'pro';
  await connect();
  const sku = ids[id];
  return new Promise((resolve) => {
    const done = (result: PurchaseResult) => {
      updated.remove();
      failed.remove();
      resolve(result);
    };
    const updated = purchaseUpdatedListener((p) => {
      if (p.productId === sku) done(isPro(p) ? 'pro' : 'pending');
    });
    const failed = purchaseErrorListener((e) => {
      if (e.code === ErrorCode.UserCancelled) done('cancelled');
      else if (e.code === ErrorCode.DeferredPayment || e.code === ErrorCode.Pending) done('pending');
      else done('failed');
    });
    const request =
      id === 'lifetime'
        ? requestPurchase({ type: 'in-app', request: { apple: { sku } } })
        : requestPurchase({ type: 'subs', request: { apple: { sku } } });
    request.catch((e) => done(e?.code === ErrorCode.UserCancelled ? 'cancelled' : 'failed'));
  });
}

export const manageSubscription = () => Linking.openURL('https://apps.apple.com/account/subscriptions');
