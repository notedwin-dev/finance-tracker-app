import React, { useMemo, useState } from "react";
import {
  Account,
  Category,
  Subscription,
  SubscriptionFrequency,
  SubscriptionStatus,
  Transaction,
} from "../types";
import {
  ArrowLeftIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ClockIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { parseDateSafe } from "../helpers/transactions.helper";
import {
  getSubscriptionStatus,
  resolveLastSubscribeDate,
} from "../src/lib/domain/subscriptions";
import { useMask } from "../helpers/useMask";
import DatePicker from "./DatePicker";

interface Props {
  subscriptions: Subscription[];
  accounts: Account[];
  categories: Category[];
  transactions?: Transaction[];
  onAdd: (sub: Omit<Subscription, "userId">) => void;
  onDelete: (id: string) => void;
  onUpdateStatus: (id: string, status: SubscriptionStatus) => void;
  onRecordPayment?: (sub: Subscription) => void;
  onBack: () => void;
}

type Filter = "ALL" | "ACTIVE" | "CANCELLED";

const FREQUENCY_LABELS: Record<SubscriptionFrequency, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
};

const formatDate = (value: string) =>
  parseDateSafe(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const SubscriptionManager: React.FC<Props> = ({
  subscriptions,
  accounts,
  categories,
  transactions = [],
  onAdd,
  onDelete,
  onUpdateStatus,
  onRecordPayment,
  onBack,
}) => {
  const { maskText, maskAmount } = useMask();
  const [isAdding, setIsAdding] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState(accounts[0]?.id || "");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [frequency, setFrequency] = useState<SubscriptionFrequency>("MONTHLY");
  const [nextPaymentDate, setNextPaymentDate] = useState(
    new Date().toLocaleDateString("en-CA"),
  );

  const activeCount = subscriptions.filter(
    (s) => getSubscriptionStatus(s) === "ACTIVE",
  ).length;
  const cancelledCount = subscriptions.length - activeCount;

  const nextChargeDate = useMemo(() => {
    const dates = subscriptions
      .filter((s) => getSubscriptionStatus(s) === "ACTIVE" && s.nextPaymentDate)
      .map((s) => s.nextPaymentDate)
      .sort();
    return dates[0];
  }, [subscriptions]);

  const visibleSubscriptions = useMemo(() => {
    const ordered = [...subscriptions].sort((a, b) => {
      const aCancelled = getSubscriptionStatus(a) === "CANCELLED" ? 1 : 0;
      const bCancelled = getSubscriptionStatus(b) === "CANCELLED" ? 1 : 0;
      return aCancelled - bCancelled;
    });
    if (filter === "ALL") return ordered;
    return ordered.filter((s) => getSubscriptionStatus(s) === filter);
  }, [subscriptions, filter]);

  const handleAmountFormat = (val: string) => {
    if (!val) {
      setAmount("");
      return;
    }

    if (val.endsWith(".") && !amount.endsWith(".")) {
      const d = amount.replace(/\D/g, "");
      setAmount(parseInt(d || "0", 10).toString() + ".");
      return;
    }

    if (amount.endsWith(".") || amount.match(/\.\d$/)) {
      const parts = amount.split(".");
      const newChar = val.length > amount.length ? val.slice(-1) : "";
      if (/\d/.test(newChar)) {
        if (parts[1] === "") {
          setAmount(parts[0] + "." + newChar);
          return;
        }
        if (parts[1].length === 1) {
          setAmount(parts[0] + "." + parts[1] + newChar);
          return;
        }
      }
    }

    const digits = val.replace(/\D/g, "");
    if (!digits) {
      setAmount("");
      return;
    }
    const cents = parseInt(digits, 10);
    setAmount((cents / 100).toFixed(2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !accountId || !categoryId || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const acc = accounts.find((a) => a.id === accountId);

      const newSub: Omit<Subscription, "userId"> = {
        id: crypto.randomUUID(),
        name,
        amount: parseFloat(amount),
        currency: acc?.currency || "MYR",
        accountId,
        categoryId,
        frequency,
        nextPaymentDate,
        lastSubscribeDate: nextPaymentDate,
        active: true,
      };

      await onAdd(newSub);
      setIsAdding(false);
      resetForm();
      setFilter("ALL");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setName("");
    setAmount("");
    setNextPaymentDate(new Date().toLocaleDateString("en-CA"));
  };

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "ALL", label: "All", count: subscriptions.length },
    { id: "ACTIVE", label: "Active", count: activeCount },
    { id: "CANCELLED", label: "Cancelled", count: cancelledCount },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 pb-2">
      {/* Page header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-surface via-surface to-primary/10 p-5 sm:p-6 shadow-2xl">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative">
          <button
            onClick={onBack}
            className="inline-flex min-h-10 items-center gap-2 -ml-2 px-2 rounded-xl text-xs font-bold uppercase tracking-widest text-gray-400 transition-colors hover:bg-white/5 hover:text-white"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Profile
          </button>

          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/15 text-primary">
              <CalendarDaysIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Subscriptions
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm font-medium text-gray-400">
                Track recurring charges and manage what stays active
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.06] p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400/80">
                Active
              </p>
              <p className="mt-1 text-xl sm:text-2xl font-black tabular-nums text-white">
                {activeCount}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-500/15 bg-amber-500/[0.06] p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-400/80">
                Cancelled
              </p>
              <p className="mt-1 text-xl sm:text-2xl font-black tabular-nums text-white">
                {cancelledCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                Next due
              </p>
              <p className="mt-1 whitespace-nowrap text-xs sm:text-base font-bold leading-tight text-white">
                {nextChargeDate ? formatDate(nextChargeDate) : "—"}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          onClick={() => setIsAdding((open) => !open)}
          className={`order-first sm:order-last inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-bold transition-all active:scale-[0.98] ${
            isAdding
              ? "border border-white/10 bg-surface text-gray-300 hover:bg-white/5"
              : "bg-primary text-white shadow-lg shadow-primary/20 hover:bg-primary-hover"
          }`}
        >
          {isAdding ? (
            <>
              <XMarkIcon className="h-5 w-5" />
              Close form
            </>
          ) : (
            <>
              <PlusIcon className="h-5 w-5" />
              New subscription
            </>
          )}
        </button>

        <div
          className="order-last sm:order-first grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-surface p-1"
          role="group"
          aria-label="Filter subscriptions by status"
        >
          {filters.map((item) => {
            const selected = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(item.id)}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all ${
                  selected
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-gray-500 hover:text-gray-300"
                }`}
              >
                {item.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    selected
                      ? "bg-primary/20 text-primary"
                      : "bg-white/[0.04] text-gray-500"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Add form */}
      {isAdding && (
        <section className="overflow-hidden rounded-3xl border border-primary/25 bg-surface/80 shadow-xl motion-safe:animate-slideDown">
          <div className="flex items-start justify-between gap-4 border-b border-white/5 p-4 sm:p-5">
            <div>
              <h2 className="text-base font-bold text-white">
                New subscription
              </h2>
              <p className="mt-0.5 text-xs font-medium text-gray-500">
                We&apos;ll set the first payment date as its last subscribe date.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-white/5 hover:text-white"
              aria-label="Close add subscription form"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="subscription-name"
                  className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-gray-500"
                >
                  Name
                </label>
                <input
                  id="subscription-name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Netflix, Spotify..."
                  className="w-full rounded-xl border border-gray-700 bg-background px-4 py-3 text-base text-white outline-none transition-colors placeholder:text-gray-600 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="subscription-amount"
                  className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-gray-500"
                >
                  Amount
                </label>
                <input
                  id="subscription-amount"
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(e) => handleAmountFormat(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-gray-700 bg-background px-4 py-3 text-base text-white outline-none transition-colors placeholder:text-gray-600 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="subscription-account"
                  className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-gray-500"
                >
                  Deduct from
                </label>
                <select
                  id="subscription-account"
                  name="accountId"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="min-h-11 w-full appearance-none rounded-xl border border-gray-700 bg-background px-4 py-3 text-base font-medium text-white outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.currency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="subscription-category"
                  className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-gray-500"
                >
                  Category
                </label>
                <select
                  id="subscription-category"
                  name="categoryId"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="min-h-11 w-full appearance-none rounded-xl border border-gray-700 bg-background px-4 py-3 text-base font-medium text-white outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.icon && cat.icon + " "}
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="subscription-frequency"
                  className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-gray-500"
                >
                  Frequency
                </label>
                <select
                  id="subscription-frequency"
                  name="frequency"
                  value={frequency}
                  onChange={(e) =>
                    setFrequency(e.target.value as SubscriptionFrequency)
                  }
                  className="min-h-11 w-full appearance-none rounded-xl border border-gray-700 bg-background px-4 py-3 text-base font-medium text-white outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
                >
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
              </div>
              <div role="group" aria-labelledby="subscription-next-payment-label">
                <span
                  id="subscription-next-payment-label"
                  className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-gray-500"
                >
                  Next payment
                </span>
                <DatePicker value={nextPaymentDate} onChange={setNextPaymentDate} />
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className={`min-h-12 flex-1 rounded-xl text-sm font-bold text-white transition-all active:scale-[0.98] ${
                  isSubmitting
                    ? "cursor-not-allowed bg-gray-700 text-gray-400"
                    : "bg-primary shadow-lg shadow-primary/20 hover:bg-primary-hover"
                }`}
              >
                {isSubmitting ? "Saving..." : "Save subscription"}
              </button>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="min-h-12 rounded-xl border border-white/10 bg-background px-5 text-sm font-bold text-gray-300 transition-colors hover:bg-white/5"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* List */}
      {subscriptions.length === 0 && !isAdding ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-surface/50 px-6 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
            <CalendarDaysIcon className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            No subscriptions yet
          </h2>
          <p className="mx-auto mt-1 max-w-xs text-sm font-medium text-gray-500">
            Add recurring bills and memberships so they stay visible and easy to
            cancel later.
          </p>
          <button
            onClick={() => setIsAdding(true)}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white shadow-lg shadow-primary/20 transition-colors hover:bg-primary-hover"
          >
            <PlusIcon className="h-5 w-5" />
            Add your first subscription
          </button>
        </div>
      ) : visibleSubscriptions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-surface/40 px-6 py-10 text-center">
          <p className="text-sm font-bold text-white">
            No {filter === "ACTIVE" ? "active" : "cancelled"} subscriptions
          </p>
          <p className="mt-1 text-xs font-medium text-gray-500">
            Try another filter or add a new subscription.
          </p>
          <button
            onClick={() => setFilter("ALL")}
            className="mt-4 min-h-10 rounded-xl border border-white/10 bg-background px-4 text-xs font-bold text-gray-300 transition-colors hover:bg-white/5"
          >
            Show all
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {visibleSubscriptions.map((sub) => {
            const account = accounts.find((a) => a.id === sub.accountId);
            const accountName = account?.name || "Unknown account";
            const category = categories.find((c) => c.id === sub.categoryId);
            const status = getSubscriptionStatus(sub);
            const isCancelled = status === "CANCELLED";
            const lastSubscribeDate = isCancelled
              ? resolveLastSubscribeDate(sub, transactions)
              : undefined;
            const confirmingDelete = pendingDeleteId === sub.id;

            return (
              <article
                key={sub.id}
                className={`flex min-w-0 flex-col gap-4 rounded-3xl border p-4 transition-all sm:p-5 ${
                  isCancelled
                    ? "border-amber-500/20 bg-amber-500/[0.03]"
                    : "border-white/10 bg-surface/70 hover:border-white/20 hover:bg-surface"
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-inner ${
                      category?.color || "bg-indigo-500"
                    } bg-opacity-20 ${isCancelled ? "opacity-55" : ""}`}
                  >
                    {category?.icon || "📅"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3
                          className={`break-words text-base font-bold leading-tight ${
                            isCancelled ? "text-gray-400" : "text-white"
                          }`}
                        >
                          {maskText(sub.name)}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-gray-500">
                          {category?.name || "Uncategorised"} ·{" "}
                          {FREQUENCY_LABELS[sub.frequency] || sub.frequency}
                        </p>
                      </div>
                      <p
                        className={`shrink-0 whitespace-nowrap font-mono text-base font-black tabular-nums sm:text-lg ${
                          isCancelled
                            ? "text-gray-500 line-through"
                            : "text-white"
                        }`}
                      >
                        {sub.currency === "MYR" ? "RM" : "$"}{" "}
                        {maskAmount(
                          sub.amount.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          }),
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${
                    isCancelled
                      ? "border-amber-500/15 bg-amber-500/[0.04]"
                      : "border-white/5 bg-background/50"
                  }`}
                >
                  {isCancelled ? (
                    <>
                      <ClockIcon className="h-5 w-5 shrink-0 text-amber-400/80" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-400/70">
                          Last subscribe date
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-amber-100">
                          {lastSubscribeDate
                            ? formatDate(lastSubscribeDate)
                            : "Not available"}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-400/80" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                          Next payment
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-white">
                          {formatDate(sub.nextPaymentDate)}
                        </p>
                      </div>
                      <p className="max-w-[40%] truncate text-right text-[10px] font-bold uppercase tracking-wider text-gray-500">
                        {maskText(accountName)}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div
                    className="grid w-full grid-cols-2 gap-1 rounded-xl border border-white/10 bg-background/70 p-1 sm:w-[200px]"
                    role="group"
                    aria-label={`Status for ${sub.name}`}
                  >
                    <button
                      type="button"
                      aria-pressed={status === "ACTIVE"}
                      onClick={() => onUpdateStatus(sub.id, "ACTIVE")}
                      className={`min-h-10 rounded-lg px-3 text-xs font-bold transition-all ${
                        status === "ACTIVE"
                          ? "bg-emerald-500/15 text-emerald-400 shadow-sm ring-1 ring-inset ring-emerald-500/30"
                          : "text-gray-500 hover:bg-white/5 hover:text-gray-300"
                      }`}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      aria-pressed={isCancelled}
                      onClick={() => onUpdateStatus(sub.id, "CANCELLED")}
                      className={`min-h-10 rounded-lg px-3 text-xs font-bold transition-all ${
                        isCancelled
                          ? "bg-amber-500/15 text-amber-400 shadow-sm ring-1 ring-inset ring-amber-500/30"
                          : "text-gray-500 hover:bg-white/5 hover:text-gray-300"
                      }`}
                    >
                      Cancelled
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {onRecordPayment && !isCancelled && (
                      <button
                        onClick={() => onRecordPayment(sub)}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3.5 text-xs font-bold text-primary transition-colors hover:bg-primary/15 sm:flex-none"
                      >
                        <CalendarDaysIcon className="h-4 w-4" />
                        Record payment
                      </button>
                    )}

                    {confirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            onDelete(sub.id);
                            setPendingDeleteId(null);
                          }}
                          className="min-h-11 rounded-xl bg-red-500/90 px-3 text-xs font-bold text-white transition-colors hover:bg-red-500"
                        >
                          Delete
                        </button>
                        <button
                          onClick={() => setPendingDeleteId(null)}
                          className="min-h-11 rounded-xl border border-white/10 bg-background px-3 text-xs font-bold text-gray-300 transition-colors hover:bg-white/5"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setPendingDeleteId(sub.id)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-gray-500 transition-colors hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-400"
                        aria-label={`Delete ${sub.name}`}
                      >
                        <TrashIcon className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SubscriptionManager;
