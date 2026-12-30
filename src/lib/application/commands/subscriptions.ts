import { Subscription, SubscriptionStatus, Transaction } from "../../../../types";
import * as StorageService from "../../../../services/storage.services";
import { useFinanceStore } from "../../../stores/finance.store";
import { useSyncStore } from "../../../stores/sync.store";
import { applySubscriptionStatus } from "../../domain/subscriptions";

let persistChain: Promise<void> = Promise.resolve();

const persistSubscriptions = (subs: Subscription[]): Promise<void> => {
  const run = persistChain.then(() => StorageService.saveSubscriptions(subs));
  persistChain = run.catch(() => {});
  return run;
};

export async function addSubscription(
  sub: Omit<Subscription, "userId" | "id">,
  existingSubs: Subscription[],
  userId: string,
): Promise<void> {
  const store = useFinanceStore.getState();
  const { showToast } = useSyncStore.getState();

  const newSub: Subscription = {
    ...sub,
    id: crypto.randomUUID(),
    userId: userId || "local",
    createdAt: new Date().toISOString(),
  };
  const updated = [...existingSubs, newSub];
  await StorageService.saveSubscriptions(updated);
  store.setSubscriptions(updated);
  showToast("Subscription added", "success");
}

export async function updateSubscriptionStatus(
  subId: string,
  status: SubscriptionStatus,
  existingSubs: Subscription[],
  transactions: Transaction[] = [],
): Promise<void> {
  const store = useFinanceStore.getState();
  const { showToast } = useSyncStore.getState();

  const latestSubs = store.subscriptions;
  const baseSubs = latestSubs.some((s) => s.id === subId)
    ? latestSubs
    : existingSubs;
  const current = baseSubs.find((s) => s.id === subId);
  if (!current) return;

  const updatedSub = applySubscriptionStatus(
    current,
    status,
    transactions,
    new Date().toISOString(),
  );
  const updated = baseSubs.map((s) => (s.id === subId ? updatedSub : s));
  store.setSubscriptions(updated);
  await persistSubscriptions(updated);
  showToast(
    status === "CANCELLED"
      ? "Subscription cancelled"
      : "Subscription set to active",
    "success",
  );
}

export async function deleteSubscription(
  subId: string,
  existingSubs: Subscription[],
): Promise<void> {
  const store = useFinanceStore.getState();
  const { showToast } = useSyncStore.getState();

  const updated = existingSubs.filter((s) => s.id !== subId);
  await StorageService.saveSubscriptions(updated);
  store.setSubscriptions(updated);
  showToast("Subscription deleted", "success");
}
