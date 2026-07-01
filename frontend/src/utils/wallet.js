/**
 * PARK SYNC Wallet System
 *
 * Wallet balance and transactions are managed by the backend API.
 * This utility provides helper functions for local state management
 * when components use a subscription pattern.
 */

// In-memory store (synced from API on load)
let walletState = {
  balance: 0,
  transactions: [],
};

// Listeners for state changes
const listeners = new Set();

function notifyListeners() {
  listeners.forEach((fn) => fn(getWalletSnapshot()));
}

/**
 * Subscribe to wallet changes.
 * @param {function} callback
 * @returns {function} unsubscribe
 */
export function subscribeToWallet(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

/**
 * Get current wallet state snapshot.
 */
export function getWalletSnapshot() {
  return {
    balance: walletState.balance,
    transactions: [...walletState.transactions],
  };
}

/**
 * Get current balance.
 * @returns {number}
 */
export function getBalance() {
  return walletState.balance;
}

/**
 * Get recent transactions.
 * @param {number} [limit=10]
 * @returns {Array}
 */
export function getTransactions(limit = 10) {
  return walletState.transactions.slice(0, limit);
}

/**
 * Update wallet state from API response.
 * Call this after fetching user data from the backend.
 * @param {number} balance
 * @param {Array} transactions
 */
export function syncFromAPI(balance, transactions = []) {
  walletState.balance = balance || 0;
  walletState.transactions = transactions || [];
  notifyListeners();
}

/**
 * Add a refund to local wallet state (also call API separately).
 * @param {number} amount
 * @param {string} reason
 */
export function addRefund(amount, reason = 'Refund') {
  if (amount <= 0) return;
  walletState.balance += amount;
  walletState.transactions.unshift({
    id: `t${Date.now()}`,
    date: new Date().toISOString(),
    type: 'credit',
    amount,
    description: reason,
    balance: walletState.balance,
  });
  notifyListeners();
}

/**
 * Deduct from local wallet state (also call API separately).
 * @param {number} amount
 * @param {string} reason
 */
export function deductFromWallet(amount, reason = 'Payment') {
  if (amount <= 0) return;
  walletState.balance = Math.max(0, walletState.balance - amount);
  walletState.transactions.unshift({
    id: `t${Date.now()}`,
    date: new Date().toISOString(),
    type: 'debit',
    amount,
    description: reason,
    balance: walletState.balance,
  });
  notifyListeners();
}

/**
 * Check if balance is low (below a threshold).
 * @param {number} [threshold=100]
 * @returns {boolean}
 */
export function isBalanceLow(threshold = 100) {
  return walletState.balance < threshold;
}
