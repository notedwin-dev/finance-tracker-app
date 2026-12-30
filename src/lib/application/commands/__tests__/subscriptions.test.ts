import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as StorageService from "../../../../../services/storage.services";
import * as SheetService from "../../../../../services/sheets.services";
import {
  updateSubscriptionStatus,
} from "../subscriptions";
import { processSubscriptions } from "../sync";
import { submitTransaction } from "../transactions";
import { useFinanceStore } from "../../../../stores/finance.store";
import { useSyncStore } from "../../../../stores/sync.store";
import { Subscription, Transaction, TransactionType } from "../../../../../types";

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
  afterEach(() => {
    vi.useRealTimers();
  });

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
        {
          id: "t1",
          subscriptionId: "sub-legacy",
          type: TransactionType.EXPENSE,
          date: "2026-03-01",
        } as any,
        {
          id: "t2",
          subscriptionId: "sub-legacy",
          type: TransactionType.EXPENSE,
          date: "2026-04-01",
        } as any,
      ],
    );

    expect(useFinanceStore.getState().subscriptions[0].lastSubscribeDate).toBe(
      "2026-04-01",
    );
  });

  it("reactivates a cancelled subscription", async () => {
    const cancelled = sub({
      active: false,
      nextPaymentDate: "2027-02-01",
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

  it("preserves an earlier status change while a save is pending", async () => {
    let releaseFirst!: () => void;
    vi.mocked(StorageService.saveSubscriptions)
      .mockImplementationOnce(
        () => new Promise<void>((resolve) => { releaseFirst = resolve; }),
      )
      .mockResolvedValueOnce(undefined);

    const initial = [sub()];
    const first = updateSubscriptionStatus("sub-1", "CANCELLED", initial, []);
    expect(useFinanceStore.getState().subscriptions[0].active).toBe(false);

    const second = updateSubscriptionStatus("sub-1", "ACTIVE", initial, []);
    expect(useFinanceStore.getState().subscriptions[0].active).toBe(true);

    await Promise.resolve();
    expect(releaseFirst).toBeDefined();
    releaseFirst();
    await Promise.all([first, second]);

    expect(useFinanceStore.getState().subscriptions[0].active).toBe(true);
    expect(vi.mocked(StorageService.saveSubscriptions)).toHaveBeenCalledTimes(2);
  });
});

describe("subscription renewal date tracking", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const tx = (overrides: Partial<Transaction> = {}): Transaction => ({
    id: "tx-1",
    userId: "u1",
    accountId: "acc-1",
    amount: 15,
    currency: "MYR",
    type: TransactionType.EXPENSE,
    shopName: "Streaming",
    date: "2026-12-01",
    categoryId: "cat-1",
    createdAt: "2026-12-01T00:00:00.000Z",
    subscriptionId: "sub-1",
    ...overrides,
  });

  const account = {
    id: "acc-1",
    userId: "u1",
    name: "Bank",
    type: "BANK",
    balance: 1000,
    currency: "MYR",
    color: "#fff",
    iconType: "ICON",
    iconValue: "bank",
  } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    useSyncStore.getState().reset();
    useFinanceStore.setState({
      subscriptions: [sub()],
      transactions: [tx()],
      accounts: [account],
      pots: [],
      pockets: [],
    });
    vi.mocked(StorageService.getStoredProfile).mockReturnValue({
      id: "u1",
    } as any);
    vi.mocked(StorageService.getStoredTransactions).mockReturnValue([tx()]);
    vi.mocked(StorageService.getStoredSubscriptions).mockReturnValue([sub()]);
  });

  it("recalculates the cached date when the latest payment is edited earlier", async () => {
    await submitTransaction(
      tx({ date: "2026-10-01" }),
      [account],
      [],
      [],
      4.45,
      "u1",
      false,
      tx(),
      undefined,
      undefined,
      undefined,
      [sub({ lastSubscribeDate: "2026-12-01" })],
    );

    expect(useFinanceStore.getState().subscriptions[0].lastSubscribeDate).toBe(
      "2026-10-01",
    );
  });

  it("initializes the cached date from existing linked payment history", async () => {
    useFinanceStore.setState({
      transactions: [tx({ id: "tx-0", date: "2026-05-01" })],
    });
    await submitTransaction(
      tx({ id: "tx-2", date: "2026-04-01" }),
      [account],
      [],
      [],
      4.45,
      "u1",
      false,
      undefined,
      undefined,
      undefined,
      undefined,
      [sub({ lastSubscribeDate: undefined })],
    );

    expect(useFinanceStore.getState().subscriptions[0].lastSubscribeDate).toBe(
      "2026-05-01",
    );
  });

  it("does not count income transactions as renewals", async () => {
    await submitTransaction(
      tx({ type: TransactionType.INCOME, date: "2026-12-15" }),
      [account],
      [],
      [],
      4.45,
      "u1",
      false,
      undefined,
      undefined,
      undefined,
      undefined,
      [sub({ lastSubscribeDate: "2026-11-01" })],
    );

    expect(useFinanceStore.getState().subscriptions[0].lastSubscribeDate).toBe(
      "2026-11-01",
    );
  });

  it("does not mark skipped renewals as completed when the rate is invalid", () => {
    vi.mocked(StorageService.getStoredSubscriptions).mockReturnValue([
      sub({
        nextPaymentDate: "2026-01-01",
        lastSubscribeDate: undefined,
        currency: "USD",
      }),
    ]);
    vi.mocked(StorageService.getStoredTransactions).mockReturnValue([]);

    processSubscriptions(
      [{ ...account, currency: "MYR" }],
      0,
    );

    expect(useFinanceStore.getState().subscriptions[0].lastSubscribeDate).toBeUndefined();
  });

  it("updates the renewal date from accepted payments in a capped batch", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-10T12:00:00.000Z"));
    vi.mocked(StorageService.getStoredSubscriptions).mockReturnValue([
      sub({
        frequency: "DAILY",
        nextPaymentDate: "2025-01-01",
        lastSubscribeDate: undefined,
      }),
    ]);
    vi.mocked(StorageService.getStoredTransactions).mockReturnValue([]);

    processSubscriptions([account], 4.45);

    expect(useFinanceStore.getState().subscriptions[0].lastSubscribeDate).toBe(
      "2025-12-31",
    );
    vi.useRealTimers();
  });
});
