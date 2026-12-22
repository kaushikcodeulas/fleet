import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../utils/config';
import { safeJsonParse } from '../utils/apiUtils';

function makeEventId(prefix = 'evt') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function getOfflineQueue() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_QUEUE);
    const parsed = safeJsonParse(raw, []);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveOfflineQueue(items) {
  await AsyncStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(items));
}

export async function enqueueOfflineAction(type, endpoint, payload) {
  const queue = await getOfflineQueue();
  const entry = {
    id: makeEventId(type.toLowerCase()),
    type,
    endpoint,
    payload: {
      ...payload,
      clientEventId: payload?.clientEventId || makeEventId(type.toLowerCase()),
    },
    queuedAt: new Date().toISOString(),
  };
  queue.push(entry);
  // Cap offline buffer at 250 items to protect device storage
  const trimmed = queue.slice(-250);
  await saveOfflineQueue(trimmed);
  return { entry, pendingCount: trimmed.length };
}

export async function getOfflineQueueCount() {
  const q = await getOfflineQueue();
  return q.length;
}

export async function flushOfflineQueue(apiClient) {
  const queue = await getOfflineQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining = [];
  let synced = 0;

  // Coalesce consecutive LOCATION_PING events per tripId into batch pings
  for (const item of queue) {
    try {
      await apiClient.post(item.endpoint, item.payload);
      synced += 1;
    } catch (err) {
      const status = err?.response?.status;
      // Drop permanently invalid 4xx payloads (except 401/408/429) so queue never deadlocks
      if (status && status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429) {
        continue;
      }
      remaining.push(item);
    }
  }

  await saveOfflineQueue(remaining);
  return { synced, remaining: remaining.length };
}
