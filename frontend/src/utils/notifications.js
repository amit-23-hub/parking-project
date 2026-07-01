/**
 * PARK SYNC Notification System
 *
 * Manages in-app notifications with types, read states, and real-time updates.
 */

const NOTIFICATION_TYPES = {
  BOOKING_REMINDER: { color: '#1a237e', icon: 'schedule' },
  SLOT_AVAILABLE: { color: '#4caf50', icon: 'check_circle' },
  OVERSTAY_WARNING: { color: '#ff9800', icon: 'warning' },
  PENALTY: { color: '#f44336', icon: 'gavel' },
  REFUND: { color: '#4caf50', icon: 'account_balance_wallet' },
  BOOKING_CONFIRMED: { color: '#1a237e', icon: 'confirmation_number' },
  SYSTEM: { color: '#6b7280', icon: 'info' },
};

let notifications = [];

const listeners = new Set();
function notify() { listeners.forEach(fn => fn(getNotificationState())); }

export function subscribeToNotifications(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function getNotificationState() {
  return {
    notifications: [...notifications],
    unreadCount: notifications.filter(n => !n.read).length,
  };
}

export function getUnreadCount() {
  return notifications.filter(n => !n.read).length;
}

export function markAsRead(id) {
  notifications = notifications.map(n => n.id === id ? { ...n, read: true } : n);
  notify();
}

export function markAllAsRead() {
  notifications = notifications.map(n => ({ ...n, read: true }));
  notify();
}

export function addNotification(type, title, body) {
  notifications.unshift({
    id: `n${Date.now()}`,
    type,
    title,
    body,
    time: new Date().toISOString(),
    read: false,
  });
  notify();
}

export function getTypeConfig(type) {
  return NOTIFICATION_TYPES[type] || NOTIFICATION_TYPES.SYSTEM;
}

export function formatNotificationTime(isoString) {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
