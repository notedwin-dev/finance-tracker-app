import {
  Account,
  Transaction,
  Subscription,
  SubscriptionStatus,
  TransactionType,
} from "../../../types";
import { parseDateSafe, normalizeDate } from "../../../helpers/transactions.helper";

export const getSubscriptionStatus = (
  sub: Pick<Subscription, "active">,
): SubscriptionStatus => (sub.active === false ? "CANCELLED" : "ACTIVE");

export const latestLinkedPaymentDate = (
  subscriptionId: string,
  transactions: Transaction[] = [],
): string | undefined => {
  const linkedDates = transactions
    .filter(
      (t) =>
        t.subscriptionId === subscriptionId &&
        t.type === TransactionType.EXPENSE &&
        t.date,
    )
    .map((t) => t.date.slice(0, 10))
    .sort();
  return linkedDates[linkedDates.length - 1];
};

export const resolveLastSubscribeDate = (
  sub: Subscription,
  transactions: Transaction[] = [],
): string | undefined => {
  if (sub.lastSubscribeDate) return sub.lastSubscribeDate;

  const latestLinked = latestLinkedPaymentDate(sub.id, transactions);
  if (latestLinked) return latestLinked;

  if (sub.createdAt && /^\d{4}-\d{2}-\d{2}/.test(sub.createdAt)) {
    return sub.createdAt.slice(0, 10);
  }
  return undefined;
};

export const applySubscriptionStatus = (
  sub: Subscription,
  status: SubscriptionStatus,
  transactions: Transaction[],
  nowIso: string,
): Subscription => {
  if (status === "CANCELLED") {
    return {
      ...sub,
      active: false,
      cancelledAt: sub.cancelledAt ?? nowIso,
      lastSubscribeDate: resolveLastSubscribeDate(sub, transactions),
      updatedAt: nowIso,
    };
  }
  const today = nowIso.slice(0, 10);
  const wasCancelled = sub.active === false;
  const nextPaymentDate =
    wasCancelled && normalizeDate(sub.nextPaymentDate) <= today
      ? today
      : sub.nextPaymentDate;
  return {
    ...sub,
    active: true,
    cancelledAt: undefined,
    nextPaymentDate,
    updatedAt: nowIso,
  };
};

export interface NextOccurrencesResult {
  nextDateStr: string | null;
  generatedTxDates: string[];
  bailed: boolean;
}

export const computeNextOccurrences = (
  sub: Pick<Subscription, "id" | "nextPaymentDate" | "frequency">,
  today: string,
  maxIterations: number = 365,
): NextOccurrencesResult => {
  let nextDateStr = normalizeDate(sub.nextPaymentDate);
  if (!nextDateStr) {
    return { nextDateStr: null, generatedTxDates: [], bailed: false };
  }
  const generatedTxDates: string[] = [];
  let iterations = 0;
  while (nextDateStr <= today && iterations < maxIterations) {
    iterations++;
    generatedTxDates.push(nextDateStr);
    const d = parseDateSafe(nextDateStr);
    if (sub.frequency === "WEEKLY") d.setDate(d.getDate() + 7);
    else if (sub.frequency === "MONTHLY") d.setMonth(d.getMonth() + 1);
    else if (sub.frequency === "YEARLY") d.setFullYear(d.getFullYear() + 1);
    else d.setDate(d.getDate() + 1);
    nextDateStr = d.toLocaleDateString("en-CA");
  }
  return {
    nextDateStr,
    generatedTxDates,
    bailed: iterations >= maxIterations,
  };
};

export const buildSubscriptionTransaction = (
  sub: Subscription,
  date: string,
  userId: string,
  now: string,
): Transaction => ({
  id: `sub-${sub.id}-${date}`,
  userId,
  accountId: sub.accountId,
  amount: sub.amount,
  currency: sub.currency,
  type: TransactionType.EXPENSE,
  categoryId: sub.categoryId,
  shopName: `${sub.name} (Subscription)`,
  date,
  subscriptionId: sub.id,
  createdAt: now,
  updatedAt: now,
});

export const convertTransactionAmountForAccount = (
  tx: Pick<Transaction, "amount" | "currency">,
  account: Pick<Account, "currency">,
  usdRate: number,
  rateValid: boolean,
): number => {
  if (tx.currency === account.currency) return tx.amount;
  if (!rateValid) return 0;
  if (tx.currency === "USD") return tx.amount * usdRate;
  if (tx.currency === "MYR") return tx.amount / usdRate;
  return tx.amount;
};

export const dedupeTransactions = <T extends Pick<Transaction, "id">>(
  existing: T[],
  candidates: T[],
): T[] => {
  const existingIds = new Set(existing.map((t) => t.id));
  return candidates.filter((c) => !existingIds.has(c.id));
};
