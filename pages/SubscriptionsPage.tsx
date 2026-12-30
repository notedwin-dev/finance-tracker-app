import React from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import SubscriptionManager from "../components/SubscriptionManager";
import { useAuth } from "../services/auth.services";
import { useFinanceStore } from "../src/stores/finance.store";
import {
  addSubscription,
  deleteSubscription,
  updateSubscriptionStatus,
} from "../src/lib/application/commands";
import { Transaction, TransactionType } from "../types";

const SubscriptionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const subscriptions = useFinanceStore((s) => s.subscriptions);
  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const transactions = useFinanceStore((s) => s.transactions);
  const { setShowAddModal, setEditingTransaction } = useOutletContext<{
    setShowAddModal: (value: boolean) => void;
    setEditingTransaction: (tx: Transaction | undefined) => void;
  }>();

  const handleRecordSubscriptionPayment = (sub: (typeof subscriptions)[number]) => {
    setEditingTransaction({
      id: crypto.randomUUID(),
      userId: profile.id || "local",
      accountId: sub.accountId,
      amount: sub.amount,
      currency: sub.currency,
      type: TransactionType.EXPENSE,
      categoryId: sub.categoryId,
      shopName: sub.name,
      date: new Date().toLocaleDateString("en-CA"),
      createdAt: new Date().toISOString(),
      subscriptionId: sub.id,
    } as Transaction);
    setShowAddModal(true);
  };

  return (
    <div className="motion-safe:animate-fadeIn max-w-5xl mx-auto w-full">
      <SubscriptionManager
        subscriptions={subscriptions}
        accounts={accounts}
        categories={categories}
        transactions={transactions}
        onAdd={(sub) =>
          addSubscription(sub, subscriptions, profile.id || "local")
        }
        onDelete={(id) => deleteSubscription(id, subscriptions)}
        onUpdateStatus={(id, status) =>
          updateSubscriptionStatus(id, status, subscriptions, transactions)
        }
        onRecordPayment={handleRecordSubscriptionPayment}
        onBack={() => navigate("/app/profile")}
      />
    </div>
  );
};

export default SubscriptionsPage;
