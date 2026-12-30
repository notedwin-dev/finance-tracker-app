import { Subscription, SubscriptionStatus, Transaction } from "../../../../types";
import * as StorageService from "../../../../services/storage.services";
import { useFinanceStore } from "../../../stores/finance.store";
import { useSyncStore } from "../../../stores/sync.store";
import { applySubscriptionStatus } from "../../domain/subscriptions";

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

  const current = existingSubs.find((s) => s.id === subId);
  if (!current) return;

  const updatedSub = applySubscriptionStatus(current, status, transactions);
  const updated = existingSubs.map((s) => (s.id === subId ? updatedSub : s));
  await StorageService.saveSubscriptions(updated);
  store.setSubscriptions(updated);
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
