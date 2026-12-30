import { Subscription, SubscriptionStatus, Transaction } from "../../../../types";
import { useFinanceStore } from "../../../stores/finance.store";
import { useSyncStore } from "../../../stores/sync.store";
import { applySubscriptionStatus } from "../../domain/subscriptions";
import { persistSubscriptions } from "./subscription-writes";

let statusSequence = 0;
const latestStatusVersion = new Map<string, number>();

export async function addSubscription(
  sub: Omit<Subscription, "userId" | "id">,
  _existingSubs: Subscription[],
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
  const updated = [...store.subscriptions, newSub];
  store.setSubscriptions(updated);
  try {
    await persistSubscriptions(updated);
  } catch (error) {
    const current = useFinanceStore.getState().subscriptions;
    if (current.some((s) => s.id === newSub.id)) {
      useFinanceStore
        .getState()
        .setSubscriptions(current.filter((s) => s.id !== newSub.id));
    }
    showToast("Could not save subscription", "alert");
    throw error;
  }
  showToast("Subscription added", "success");
}

export async function updateSubscriptionStatus(
  subId: string,
  status: SubscriptionStatus,
  _existingSubs: Subscription[],
  transactions: Transaction[] = [],
): Promise<void> {
  const store = useFinanceStore.getState();
  const { showToast } = useSyncStore.getState();

  const baseSubs = store.subscriptions;
  const current = baseSubs.find((s) => s.id === subId);
  if (!current) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const today = now.toLocaleDateString("en-CA");
  const updatedSub = applySubscriptionStatus(
    current,
    status,
    transactions,
    nowIso,
    today,
  );
  const updated = baseSubs.map((s) => (s.id === subId ? updatedSub : s));
  const version = ++statusSequence;
  latestStatusVersion.set(subId, version);
  store.setSubscriptions(updated);

  try {
    await persistSubscriptions(updated);
  } catch (error) {
    if (latestStatusVersion.get(subId) === version) {
      const latest = useFinanceStore.getState().subscriptions;
      if (latest.some((s) => s.id === subId)) {
        useFinanceStore
          .getState()
          .setSubscriptions(
            latest.map((s) => (s.id === subId ? current : s)),
          );
      }
      showToast(
        "Could not save subscription status. Previous status restored.",
        "alert",
      );
    }
    return;
  }

  showToast(
    status === "CANCELLED"
      ? "Subscription cancelled"
      : "Subscription set to active",
    "success",
  );
}

export async function deleteSubscription(
  subId: string,
  _existingSubs: Subscription[],
): Promise<void> {
  const store = useFinanceStore.getState();
  const { showToast } = useSyncStore.getState();

  const previousSubs = store.subscriptions;
  const previousSub = previousSubs.find((s) => s.id === subId);
  const updated = previousSubs.filter((s) => s.id !== subId);
  store.setSubscriptions(updated);
  try {
    await persistSubscriptions(updated);
  } catch (error) {
    if (previousSub) {
      const current = useFinanceStore.getState().subscriptions;
      if (!current.some((s) => s.id === subId)) {
        const index = previousSubs.findIndex((s) => s.id === subId);
        const restored = [...current];
        restored.splice(Math.min(index, restored.length), 0, previousSub);
        useFinanceStore.getState().setSubscriptions(restored);
      }
    }
    showToast("Could not delete subscription", "alert");
    throw error;
  }
  showToast("Subscription deleted", "success");
}
