import { describe, it, expect, beforeEach, vi } from "vitest";
import * as StorageService from "../../../../../services/storage.services";
import * as SheetService from "../../../../../services/sheets.services";
import { updateSubscriptionStatus } from "../subscriptions";
import { useFinanceStore } from "../../../../stores/finance.store";
import { useSyncStore } from "../../../../stores/sync.store";
import { Subscription } from "../../../../../types";

vi.mock("../../../../../services/storage.services");
vi.mock("../../../../../services/sheets.services");

const sub = (overrides: Partial<Subscription> = {}): Subscription => ({
  id: "sub-1",
  userId: "u1",
  name: "Streaming",
  amount: 15,
  currency: "MYR",
  accountId: "acc-1",
  categoryId: "cat-1",
  nextPaymentDate: "2027-01-01",
  frequency: "MONTHLY",
  active: true,
  lastSubscribeDate: "2026-11-01",
  ...overrides,
});

describe("updateSubscriptionStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSyncStore.getState().reset();
    useFinanceStore.setState({
      subscriptions: [sub()],
      transactions: [],
    });
  });

  it("cancels a subscription, persists it, and shows a toast", async () => {
    await updateSubscriptionStatus("sub-1", "CANCELLED", [sub()], []);

    const updated = useFinanceStore.getState().subscriptions[0];
    expect(updated.active).toBe(false);
    expect(updated.lastSubscribeDate).toBe("2026-11-01");
    expect(StorageService.saveSubscriptions).toHaveBeenCalledWith([
      expect.objectContaining({ id: "sub-1", active: false }),
    ]);
    expect(useSyncStore.getState().toast?.message).toBe(
      "Subscription cancelled",
    );
  });

  it("derives the last subscribe date from linked payments on cancel", async () => {
    const legacy = sub({ id: "sub-legacy", lastSubscribeDate: undefined });
    await updateSubscriptionStatus(
      "sub-legacy",
      "CANCELLED",
      [legacy],
      [
        { id: "t1", subscriptionId: "sub-legacy", date: "2026-03-01" } as any,
        { id: "t2", subscriptionId: "sub-legacy", date: "2026-04-01" } as any,
      ],
    );

    expect(useFinanceStore.getState().subscriptions[0].lastSubscribeDate).toBe(
      "2026-04-01",
    );
  });

  it("reactivates a cancelled subscription", async () => {
    const cancelled = sub({
      active: false,
      cancelledAt: "2026-11-20T00:00:00.000Z",
    });
    await updateSubscriptionStatus("sub-1", "ACTIVE", [cancelled], []);

    const updated = useFinanceStore.getState().subscriptions[0];
    expect(updated.active).toBe(true);
    expect(updated.cancelledAt).toBeUndefined();
    expect(useSyncStore.getState().toast?.message).toBe(
      "Subscription set to active",
    );
  });
});
