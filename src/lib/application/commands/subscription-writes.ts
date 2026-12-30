import { Subscription } from "../../../../types";
import * as StorageService from "../../../../services/storage.services";
import { useFinanceStore } from "../../../stores/finance.store";

export interface SubscriptionWriteContext {
  storageKey: string;
  profileId: string | null;
}

let writeChain: Promise<void> = Promise.resolve();

export const getSubscriptionWriteContext = (): SubscriptionWriteContext => ({
  storageKey: StorageService.getSubscriptionsStorageKey(),
  profileId: StorageService.getStoredProfile().id ?? null,
});

export const persistSubscriptions = (
  fallback: Subscription[],
  options: {
    useLatestStore?: boolean;
    context?: SubscriptionWriteContext;
  } = {},
): Promise<void> => {
  const context = options.context ?? getSubscriptionWriteContext();
  const useLatestStore = options.useLatestStore ?? true;

  const run = writeChain.then(async () => {
    const activeContext = getSubscriptionWriteContext();
    const list =
      useLatestStore && activeContext.storageKey === context.storageKey
        ? useFinanceStore.getState().subscriptions
        : fallback;
    await StorageService.saveSubscriptions(list, context);
  });
  writeChain = run.catch(() => {});
  return run;
};
