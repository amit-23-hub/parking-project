/**
 * PARK SYNC Refund Policy Engine
 *
 * Handles cancellation refunds, early-exit refunds, and billing calculations.
 */

// Refund tiers for cancellation
const CANCELLATION_TIERS = [
  { minMinutes: 120, label: '> 2 hours before', percent: 85 },
  { minMinutes: 60, label: '1–2 hours before', percent: 60 },
  { minMinutes: 30, label: '30 min – 1 hour before', percent: 30 },
  { minMinutes: 0, label: '< 30 min before', percent: 0 },
];

const EARLY_EXIT_FEE_PERCENT = 10; // 10% processing fee on early-exit refunds
const MINIMUM_CHARGE_HOURS = 1;

/**
 * Calculate the cancellation refund based on time remaining before booking starts.
 *
 * @param {string} bookingStartTime - ISO string of when the booking starts
 * @param {number} totalAmount - Total amount paid for the booking (₹)
 * @param {Date} [now] - Current time (defaults to new Date())
 * @returns {{ refundPercent, refundAmount, tier, minutesUntilStart, originalAmount }}
 */
export function calculateCancellationRefund(bookingStartTime, totalAmount, now = new Date()) {
  const start = new Date(bookingStartTime);
  const diffMs = start - now;
  const minutesUntilStart = Math.max(0, diffMs / (1000 * 60));

  let tier = CANCELLATION_TIERS[CANCELLATION_TIERS.length - 1];
  for (const t of CANCELLATION_TIERS) {
    if (minutesUntilStart >= t.minMinutes) {
      tier = t;
      break;
    }
  }

  const refundPercent = tier.percent;
  const refundAmount = Math.round((totalAmount * refundPercent) / 100);

  return {
    refundPercent,
    refundAmount,
    deductionAmount: totalAmount - refundAmount,
    tier: tier.label,
    minutesUntilStart: Math.round(minutesUntilStart),
    originalAmount: totalAmount,
  };
}

/**
 * Calculate the early-exit refund when a user leaves before their booking ends.
 *
 * Billing: First hour is full rate. After that, per-minute billing.
 * Minimum charge: 1 hour.
 * Refund = (paid - actualCharge) - 10% processing fee
 *
 * @param {string} startTime - ISO string of check-in time
 * @param {string} exitTime - ISO string of actual exit time
 * @param {string} bookedEndTime - ISO string of originally booked end time
 * @param {number} ratePerHour - Rate in ₹ per hour
 * @returns {{ bookedHours, usedHours, usedMinutes, totalPaid, actualCharge, processingFee, refundAmount, savedAmount }}
 */
export function calculateEarlyExitRefund(startTime, exitTime, bookedEndTime, ratePerHour) {
  const start = new Date(startTime);
  const exit = new Date(exitTime);
  const bookedEnd = new Date(bookedEndTime);

  const bookedMs = bookedEnd - start;
  const usedMs = exit - start;

  const bookedHours = Math.ceil(bookedMs / (1000 * 60 * 60));
  const usedMinutes = Math.max(0, Math.round(usedMs / (1000 * 60)));

  // Calculate actual charge (min 1 hour)
  let actualCharge;
  if (usedMinutes <= 60) {
    // First hour: full rate
    actualCharge = ratePerHour;
  } else {
    // First hour full + remaining per-minute
    const extraMinutes = usedMinutes - 60;
    const perMinuteRate = ratePerHour / 60;
    actualCharge = ratePerHour + Math.ceil(extraMinutes * perMinuteRate);
  }

  const totalPaid = bookedHours * ratePerHour;

  // If user used more time than booked (somehow), no refund
  if (actualCharge >= totalPaid) {
    return {
      bookedHours,
      usedHours: Math.round((usedMinutes / 60) * 10) / 10,
      usedMinutes,
      totalPaid,
      actualCharge: totalPaid,
      processingFee: 0,
      refundAmount: 0,
      savedAmount: 0,
    };
  }

  const rawRefund = totalPaid - actualCharge;
  const processingFee = Math.round((rawRefund * EARLY_EXIT_FEE_PERCENT) / 100);
  const refundAmount = rawRefund - processingFee;

  return {
    bookedHours,
    usedHours: Math.round((usedMinutes / 60) * 10) / 10,
    usedMinutes,
    totalPaid,
    actualCharge,
    processingFee,
    refundAmount,
    savedAmount: rawRefund,
  };
}

/**
 * Calculate the cost for a given duration at a rate.
 * First hour: full rate. After: per-minute. Minimum: 1 hour.
 *
 * @param {number} minutes - Duration in minutes
 * @param {number} ratePerHour - ₹ per hour
 * @returns {number} Total cost in ₹
 */
export function calculateBookingCost(minutes, ratePerHour) {
  if (minutes <= 0) return 0;
  if (minutes <= 60) return ratePerHour; // Minimum 1 hour

  const extraMinutes = minutes - 60;
  const perMinuteRate = ratePerHour / 60;
  return Math.round(ratePerHour + extraMinutes * perMinuteRate);
}

/**
 * Format minutes into a human-readable string.
 * @param {number} minutes
 * @returns {string} e.g. "2 hours 30 min" or "45 min"
 */
export function formatTimeUntil(minutes) {
  if (minutes >= 60) {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  return `${minutes} min`;
}

/**
 * Get all cancellation policy tiers for display purposes.
 * @returns {Array<{label, percent}>}
 */
export function getCancellationTiers() {
  return [
    ...CANCELLATION_TIERS,
    { minMinutes: -1, label: 'No-show (after 50% of booking time)', percent: 0, penalty: true },
  ];
}

export { EARLY_EXIT_FEE_PERCENT };
