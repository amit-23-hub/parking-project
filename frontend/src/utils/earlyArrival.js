/**
 * PARK SYNC Early Arrival Logic
 *
 * Determines entry permission based on how early the user arrives
 * relative to their booking start time.
 */

/**
 * Evaluate early arrival and return the appropriate action.
 *
 * @param {string} bookingStartTime - ISO string of booking start
 * @param {number} ratePerHour - Rate in ₹/hr for extra charge calculation
 * @param {Date} [arrivalTime] - Current time (defaults to now)
 * @returns {{
 *   status: 'allowed' | 'grace' | 'too_early' | 'on_time',
 *   message: string,
 *   subMessage: string,
 *   minutesEarly: number,
 *   gateOpensAt: Date,
 *   canStartEarly: boolean,
 *   extraCharge: number,
 *   color: 'success' | 'warning' | 'error' | 'info'
 * }}
 */
export function evaluateArrival(bookingStartTime, ratePerHour = 50, arrivalTime = new Date()) {
  const start = new Date(bookingStartTime);
  const diffMs = start - arrivalTime;
  const minutesEarly = Math.round(diffMs / (1000 * 60));

  const gateOpensAt = new Date(start.getTime() - 15 * 60 * 1000); // 15 min before start

  // Already past start time or within 0 min → on time
  if (minutesEarly <= 0) {
    return {
      status: 'on_time',
      message: 'Welcome! You\'re right on time.',
      subMessage: 'Entry granted. Proceed to your slot.',
      minutesEarly: 0,
      gateOpensAt,
      canStartEarly: false,
      extraCharge: 0,
      color: 'success',
    };
  }

  // 0-15 min early → allowed normally
  if (minutesEarly <= 15) {
    return {
      status: 'allowed',
      message: 'Welcome! Entry granted.',
      subMessage: `Your booking starts in ${minutesEarly} min. No extra charge.`,
      minutesEarly,
      gateOpensAt,
      canStartEarly: false,
      extraCharge: 0,
      color: 'success',
    };
  }

  // 15-30 min early → grace period
  if (minutesEarly <= 30) {
    return {
      status: 'grace',
      message: 'You\'re early! Entry allowed.',
      subMessage: `Your booking starts at ${formatTime(start)}. No extra charge for arriving within the grace period.`,
      minutesEarly,
      gateOpensAt,
      canStartEarly: false,
      extraCharge: 0,
      color: 'warning',
    };
  }

  // More than 30 min early → deny (but offer early start)
  const extraMinutes = minutesEarly - 0; // charge for the full early period
  const extraCharge = Math.round((extraMinutes / 60) * ratePerHour);

  return {
    status: 'too_early',
    message: `Too early. Your booking starts at ${formatTime(start)}.`,
    subMessage: `Please come back at ${formatTime(gateOpensAt)} (gate opens 15 min before).`,
    minutesEarly,
    gateOpensAt,
    canStartEarly: true,
    extraCharge,
    earlyStartMessage: `Start now? Extra ₹${extraCharge} will be charged for ${minutesEarly} min early access.`,
    color: 'error',
  };
}

/**
 * Format a Date object to HH:MM AM/PM format.
 * @param {Date} date
 * @returns {string}
 */
export function formatTime(date) {
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Calculate the gate opens time (15 min before booking start).
 * @param {string} bookingStartTime - ISO string
 * @returns {Date}
 */
export function getGateOpensTime(bookingStartTime) {
  const start = new Date(bookingStartTime);
  return new Date(start.getTime() - 15 * 60 * 1000);
}

/**
 * Get arrival guidance text for display on QR Pass.
 * @param {string} bookingStartTime - ISO string
 * @returns {{ gateOpens: string, arriveWindow: string }}
 */
export function getArrivalGuidance(bookingStartTime) {
  const start = new Date(bookingStartTime);
  const gateOpens = getGateOpensTime(bookingStartTime);

  return {
    gateOpens: formatTime(gateOpens),
    arriveWindow: `${formatTime(gateOpens)} – ${formatTime(start)}`,
    startTime: formatTime(start),
  };
}
