export enum TransactionType {
  EXPENSE = "EXPENSE",
  INCOME = "INCOME",
  TRANSFER = "TRANSFER",
  ADJUSTMENT = "ADJUSTMENT",
  ACCOUNT_DELETE = "ACCOUNT_DELETE",
  ACCOUNT_OPENING = "ACCOUNT_OPENING",
}

export type Currency = "MYR" | "USD" | string;

export interface ExchangeRateData {
  rate: number;
  date: string;
  source: string;
  lastUpdated?: string;
  history?: {
    date: string;
    rate: number;
  }[];
}

export interface AccountDetails {
  accountNumber?: string;
  cardNumber?: string;
  holderName?: string;
  expiry?: string;
  cvv?: string;
  note?: string;
}

export interface Account {
  id: string;
  name: string;
  balance: number;
  currency: Currency;
  type: "BANK" | "E-WALLET" | "CASH" | "INVESTMENT" | "CRYPTO";
  color: string;
  iconType: "EMOJI" | "IMAGE";
  iconValue: string; // Emoji char or Image URL
  updatedAt?: string; // Timestamp for sync
  userId: string; // User ID owner
  providerId?: string;
  details?: AccountDetails | string;
  isEncrypted?: boolean;
}

export interface Category {
  id: string;
  userId?: string;
  name: string;
  icon: string;
  budgetLimit: number;
  budgetPeriod?: "WEEKLY" | "MONTHLY";
  color: string;
  updatedAt?: string;
  isDefault?: boolean;
}

export interface AmountBreakdownItem {
  id: string;
  description: string;
  amount: number;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  toAccountId?: string;
  amount: number;
  currency: Currency;
  type: TransactionType;
  categoryId?: string;
  shopName: string;
  date: string; // ISO String (YYYY-MM-DD or full ISO)
  time?: string; // Optional time (HH:mm)
  amountBreakdown?: AmountBreakdownItem[];
  fee?: number; // Optional transaction fee for transfers
  feeType?: "INCLUSIVE" | "EXCLUSIVE"; // INCLUSIVE: Add to total (Target gets full), EXCLUSIVE: Deduct from total (Target gets less)
  isSubsidized?: boolean; // If true, amount is effectively 0, but marketValue tracks value received
  marketValue?: number; // Value of the subsidy/benefit
  isHistorical?: boolean; // If true, this transaction does not affect account balance
  createdAt: string; // ISO 8601 timestamp for sorting and conflict resolution
  note?: string;
  updatedAt?: string;
  linkedTransactionId?: string; // For split transfers
  transferDirection?: "OUT" | "IN";
  potId?: string; // Linked Spending Pot / Limit
  savingPocketId?: string; // Linked Saving Pocket
  toSavingPocketId?: string; // Destination Saving Pocket (for transfers)
  subscriptionId?: string; // Linked Subscription
}

export interface UserCloudSettings {
  isSecurityEnabled?: boolean; // Replaces isVaultEnabled - enables encryption for sensitive data
  // Legacy vault fields still present in previously stored profiles and cloud
  // rows. Read only for migration; new code uses isSecurityEnabled.
  /** @deprecated Migrated to isSecurityEnabled. */
  isVaultEnabled?: boolean;
  /** @deprecated Vault creation state, superseded by isSecurityEnabled. */
  isVaultCreated?: boolean;
  /**
   * @deprecated DataProvider still reads this in its remote-lock effect and
   * writes it in lockVault/unlockVault*, so the active lock-state handling
   * must be migrated before the field can be removed.
   */
  isVaultLocked?: boolean;
  /** @deprecated Salt of the retired vault password scheme. */
  vaultSalt?: string;
  /** @deprecated Use biometricCredIds[0]. */
  biometricCredId?: string;
  totpSecret?: string; // TOTP secret for 2FA (stored encrypted in cloud)
  totpEnabled?: boolean; // Whether 2FA is enabled
  biometricEnabled?: boolean; // Whether biometrics is enabled on this device
  encryptionKey?: string; // Encrypted master key for data encryption (encrypted with biometric + 2FA)
  biometricCredIds?: string[]; // Credential ID for WebAuthn biometric auth
  devices?: string[]; // List of registered devices for biometric auth
  privacyMode?: boolean;
  lastSyncAt?: string;
  lastUpdatedAt?: string; // Timestamp when data was last modified in Sheets (for re-linking comparison)
}

export interface UserProfile extends UserCloudSettings {
  id?: string;
  name: string;
  email: string;
  photoUrl?: string;
  isLoggedIn: boolean;
  updatedAt?: string;
  showAIAssistant?: boolean;
  geminiApiKey?: string;
  syncChatToSheets?: boolean;
  offlineMode?: boolean;
}

export interface Goal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  currency: Currency;
  deadline?: string;
  type: "SHORT_TERM" | "LONG_TERM";
  linkedAccountId?: string; // If linked, currentAmount updates automatically
  color: string;
  icon: string;
  updatedAt?: string;
}

export interface Pot {
  id: string;
  userId: string;
  accountId: string; // Linked bank account/e-wallet
  name: string;
  limitAmount: number; // The total budget limit for this pot
  usedAmount: number; // How much has been spent/used so far
  amountLeft: number; // The remaining balance available to spend
  currency: Currency;
  color: string;
  icon: string;
  resetDate?: string; // Cutoff date (YYYY-MM-DD) for recalculation - only count transactions from this date onwards
  updatedAt?: string;
}

export interface SavingPocket {
  id: string;
  userId: string;
  accountId?: string; // Linked Bank Account
  name: string;
  currentAmount: number; // Balance in this pocket
  currency: Currency;
  pocketType?: "SAVING_POCKET" | "BONUS_POCKET"; // For GXBANK provider
  tenureMonths?: 2 | 3; // For BONUS_POCKET
  color: string;
  icon: string;
  resetDate?: string; // Cutoff date (YYYY-MM-DD) for recalculation - only count transactions from this date onwards
  updatedAt?: string;
}

export type SubscriptionFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export interface Subscription {
  id: string;
  userId: string;
  name: string;
  amount: number;
  currency: Currency;
  accountId: string;
  categoryId: string;
  nextPaymentDate: string; // YYYY-MM-DD
  frequency: SubscriptionFrequency;
  active: boolean;
  createdAt?: string; // ISO 8601 timestamp
  updatedAt?: string;
}

export interface ChatMessage {
  role: "user" | "model" | "system";
  content: string;
  timestamp: string; // ISO 8601 timestamp
  functionCall?: {
    name: string;
    args: any;
  };
  thoughtSignature?: string;
  functionResponse?: {
    name: string;
    response: any;
  };
  status?: "pending" | "approved" | "rejected";
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

// Asset Providers Data
export const ASSET_PROVIDERS = [
  // Banks
  {
    id: "MAYBANK",
    name: "Maybank",
    type: "BANK",
    color: "bg-[#FFC83D]",
    icon: "https://cdn.brandfetch.io/idDo5CJ-3c/w/358/h/356/theme/dark/icon.jpeg?c=1bxid64Mup7aczewSAYMX&t=1724338872456",
  },
  {
    id: "CIMB",
    name: "CIMB",
    type: "BANK",
    color: "bg-[#ED1C24]",
    icon: "https://cdn.brandfetch.io/idYFvu8CRF/w/400/h/400/theme/dark/icon.png?c=1bxid64Mup7aczewSAYMX&t=1721275762535",
  },
  {
    id: "RHB",
    name: "RHB",
    type: "BANK",
    color: "bg-[#005DAA]",
    icon: "https://cdn.brandfetch.io/idhyeB4IhB/w/400/h/400/theme/dark/icon.jpeg?c=1bxid64Mup7aczewSAYMX&t=1721371610884",
  },
  {
    id: "PUBLIC",
    name: "Public Bank",
    type: "BANK",
    color: "bg-[#CD1316]",
    icon: "https://cdn.brandfetch.io/idV9lBkhx6/theme/dark/logo.svg?c=1bxid64Mup7aczewSAYMX&t=1668076463142",
  },
  {
    id: "HONGLEONG",
    name: "Hong Leong",
    type: "BANK",
    color: "bg-[#B01C2E]",
    icon: "https://cdn.brandfetch.io/idNujJaI1Q/theme/dark/symbol.svg?c=1bxid64Mup7aczewSAYMX&t=1668518680136",
  },
  {
    id: "GXBANK",
    name: "GX Bank",
    type: "BANK",
    color: "bg-[#300045]",
    icon: "https://cdn.brandfetch.io/idSuLRzhpk/w/400/h/400/theme/dark/icon.jpeg?c=1bxid64Mup7aczewSAYMX&t=1752670667181",
  },

  // E-Wallets
  {
    id: "TNG",
    name: "Touch 'n Go",
    type: "E-WALLET",
    color: "bg-[#005DAA]",
    icon: "https://cdn.brandfetch.io/idKZB3xtpl/w/316/h/316/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1690948653291",
  },
  {
    id: "GRAB",
    name: "GrabPay",
    type: "E-WALLET",
    color: "bg-[#00B14F]",
    icon: "https://cdn.brandfetch.io/idK7W5dzl2/theme/dark/logo.svg?c=1bxid64Mup7aczewSAYMX&t=1721634061201",
  },
  {
    id: "MAE",
    name: "MAE",
    type: "E-WALLET",
    color: "bg-[#FFC83D]",
    icon: "https://cdn.brandfetch.io/idDo5CJ-3c/w/358/h/356/theme/dark/icon.jpeg?c=1bxid64Mup7aczewSAYMX&t=1724338872456",
  },

  // Investments
  {
    id: "STASHAWAY",
    name: "StashAway",
    type: "INVESTMENT",
    color: "bg-[#372773]",
    icon: "https://cdn.brandfetch.io/idTClWz76O/w/1080/h/1080/theme/dark/icon.jpeg?c=1bxid64Mup7aczewSAYMX&t=1761496770408",
  },
  {
    id: "VERSA",
    name: "Versa",
    type: "INVESTMENT",
    color: "bg-[#FD3C4F]",
    icon: "https://cdn.brandfetch.io/idv0wZf6sa/w/1200/h/1200/theme/dark/icon.jpeg?c=1bxid64Mup7aczewSAYMX&t=1763065705582",
  },

  // Crypto
  {
    id: "BTC",
    name: "Bitcoin",
    type: "CRYPTO",
    color: "bg-[#F7931A]",
    icon: "https://cryptologos.cc/logos/bitcoin-btc-logo.png",
  },
  {
    id: "ETH",
    name: "Ethereum",
    type: "CRYPTO",
    color: "bg-[#627EEA]",
    icon: "https://cryptologos.cc/logos/ethereum-eth-logo.png",
  },
  {
    id: "SOL",
    name: "Solana",
    type: "CRYPTO",
    color: "bg-[#14F195]",
    icon: "https://cryptologos.cc/logos/solana-sol-logo.png",
  },
  {
    id: "TRX",
    name: "TRON",
    type: "CRYPTO",
    color: "bg-[#FF0013]",
    icon: "https://cryptologos.cc/logos/tron-trx-logo.png",
  },
  {
    id: "USDT",
    name: "Tether",
    type: "CRYPTO",
    color: "bg-[#26A17B]",
    icon: "https://cryptologos.cc/logos/tether-usdt-logo.png",
  },
];
