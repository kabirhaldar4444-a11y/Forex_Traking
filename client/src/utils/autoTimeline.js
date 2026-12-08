import { TRACKING_STATUSES, AUTO_TIMELINE_NOTES } from '../constants/tracking';

const MIN_DAY_OFFSET = 6;
const MAX_DAY_OFFSET = 7;
const WINDOW_START_HOUR = 12; // 12:00 PM
const WINDOW_END_HOUR = 18; // up to 5:59:59 PM (between 12 PM and 6 PM)

/**
 * Deterministic 32-bit FNV-1a hash so each tracking ID + step gets a stable schedule.
 */
const hashSeed = (input) => {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

/**
 * Mulberry32 PRNG producing deterministic floats in [0, 1) from a 32-bit seed.
 */
const createSeededRng = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const pickWindowTime = (rng) => ({
  hour: WINDOW_START_HOUR + Math.floor(rng() * (WINDOW_END_HOUR - WINDOW_START_HOUR)),
  minute: Math.floor(rng() * 60),
  second: Math.floor(rng() * 60),
});

const getStatusIndex = (status) =>
  TRACKING_STATUSES.findIndex((item) => item.value === status);

const normalizeHistory = (order, nowMs) => {
  if (Array.isArray(order?.status_history) && order.status_history.length > 0) {
    let changed = false;
    const normalized = [];

    for (const entry of order.status_history) {
      const base = {
        status: entry.status || order.current_status || TRACKING_STATUSES[0].value,
        note: entry.note || '',
        timestamp: entry.timestamp || order.created_at || new Date().toISOString(),
        ...(entry.auto ? { auto: true } : {}),
      };

      if (base.auto) {
        const d = new Date(base.timestamp);
        if (!Number.isNaN(d.getTime()) && (d.getHours() < WINDOW_START_HOUR || d.getHours() >= WINDOW_END_HOUR)) {
          const rng = createSeededRng(
            hashSeed(`${order?.tracking_id || ''}|window|${base.status}|${d.toISOString()}`)
          );
          const { hour, minute, second } = pickWindowTime(rng);
          const adjusted = new Date(
            d.getFullYear(),
            d.getMonth(),
            d.getDate(),
            hour,
            minute,
            second,
            0
          );
          changed = true;
          if (adjusted.getTime() <= nowMs) {
            base.timestamp = adjusted.toISOString();
          } else {
            // Adjusted time hasn't occurred yet today; let the scheduler emit it when due
            continue;
          }
        }
      }

      normalized.push(base);
    }

    if (normalized.length > 0) {
      return { history: normalized, changed };
    }
  }

  const initialStatus = order?.current_status || TRACKING_STATUSES[0].value;
  return {
    history: [
      {
        status: initialStatus,
        note: AUTO_TIMELINE_NOTES[initialStatus] || 'Order created and pickup scheduled',
        timestamp: order?.created_at || new Date().toISOString(),
      },
    ],
    changed: false,
  };
};

/**
 * Computes the next scheduled timeline entry on either the 6th or 7th day
 * after `prevTimestamp` at a deterministic random time between 12:00 PM and 6:00 PM.
 */
export const computeNextScheduledUpdate = (trackingId, prevTimestamp, nextStatus) => {
  const prevDate = new Date(prevTimestamp);
  const safePrev = Number.isNaN(prevDate.getTime()) ? new Date() : prevDate;

  const seed = hashSeed(`${trackingId || ''}|${nextStatus}|${safePrev.toISOString()}`);
  const rng = createSeededRng(seed);

  const dayOffset = rng() < 0.5 ? MIN_DAY_OFFSET : MAX_DAY_OFFSET;
  const { hour, minute, second } = pickWindowTime(rng);

  const scheduledDate = new Date(
    safePrev.getFullYear(),
    safePrev.getMonth(),
    safePrev.getDate() + dayOffset,
    hour,
    minute,
    second,
    0
  );

  return {
    status: nextStatus,
    note: AUTO_TIMELINE_NOTES[nextStatus] || '',
    timestamp: scheduledDate.toISOString(),
    auto: true,
  };
};

/**
 * Advances an order's shipment timeline sequentially through TRACKING_STATUSES
 * for every due 6th/7th-day checkpoint (12 PM - 6 PM) up to `now`.
 */
export const advanceOrderTimeline = (order, now = new Date()) => {
  if (!order) {
    return { order, addedCount: 0, hasChanges: false, nextScheduledUpdate: null };
  }

  const nowMs = now.getTime();
  const { history, changed: historyChanged } = normalizeHistory(order, nowMs);
  const latestEntry = history[history.length - 1];
  const latestStatus = latestEntry?.status || order.current_status || TRACKING_STATUSES[0].value;
  let currentIndex = getStatusIndex(latestStatus);

  if (currentIndex < 0) {
    return { order, addedCount: 0, hasChanges: false, nextScheduledUpdate: null };
  }

  let addedCount = 0;
  let nextScheduledUpdate = null;

  while (currentIndex + 1 < TRACKING_STATUSES.length) {
    const prevTimestamp = history[history.length - 1].timestamp;
    const nextStatus = TRACKING_STATUSES[currentIndex + 1].value;
    const candidate = computeNextScheduledUpdate(order.tracking_id, prevTimestamp, nextStatus);
    const candidateMs = new Date(candidate.timestamp).getTime();

    if (candidateMs <= nowMs) {
      history.push(candidate);
      currentIndex += 1;
      addedCount += 1;
    } else {
      nextScheduledUpdate = candidate;
      break;
    }
  }

  const hasChanges = historyChanged || addedCount > 0;
  const finalStatus = history[history.length - 1]?.status || order.current_status;
  const updatedOrder = hasChanges
    ? {
        ...order,
        current_status: finalStatus,
        status_history: history,
      }
    : {
        ...order,
        status_history: history,
      };

  return {
    order: updatedOrder,
    addedCount,
    hasChanges,
    nextScheduledUpdate,
  };
};
