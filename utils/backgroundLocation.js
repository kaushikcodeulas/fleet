import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { sendTripLocation } from '../services/fleetApi';

export const BG_LOCATION_TASK = 'NARACOO_FLEET_BG_LOCATION_TASK';
const ACTIVE_BG_TRIP_KEY = 'naracoo_bg_active_trip_id';

let TaskManager = null;
try {
  TaskManager = require('expo-task-manager');
} catch {
  TaskManager = null;
}

if (TaskManager && Platform.OS !== 'web' && !TaskManager.isTaskDefined(BG_LOCATION_TASK)) {
  TaskManager.defineTask(BG_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;
    try {
      const tripId = await AsyncStorage.getItem(ACTIVE_BG_TRIP_KEY);
      if (!tripId) return;
      const loc = data.locations[data.locations.length - 1];
      if (!loc?.coords) return;
      await sendTripLocation(tripId, {
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        speedKmh: loc.coords.speed != null && loc.coords.speed >= 0 ? Number((loc.coords.speed * 3.6).toFixed(1)) : 0,
        heading: loc.coords.heading != null && loc.coords.heading >= 0 ? loc.coords.heading : 0,
        accuracyMeters: loc.coords.accuracy ?? null,
      });
    } catch {
      // Offline queue inside sendTripLocation handles network drops automatically
    }
  });
}

export async function startBackgroundGpsTracking(tripId, tripNo = '') {
  if (!tripId || Platform.OS === 'web' || !TaskManager) return { started: false, mode: 'foreground-only' };
  try {
    await AsyncStorage.setItem(ACTIVE_BG_TRIP_KEY, String(tripId));
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return { started: false, mode: 'denied' };

    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') return { started: false, mode: 'foreground-only' };

    const alreadyRunning = await Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK);
    if (alreadyRunning) return { started: true, mode: 'background-active' };

    await Location.startLocationUpdatesAsync(BG_LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 20000,
      distanceInterval: 50,
      deferredUpdatesInterval: 20000,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: `NaraCoo Fleet • Trip ${tripNo || 'Active'}`,
        notificationBody: 'Streaming live GPS telemetry to NaraCoo ERP Dispatch',
        notificationColor: '#9F2779',
      },
    });
    return { started: true, mode: 'background-active' };
  } catch (err) {
    console.warn('[backgroundLocation] Fallback to foreground GPS:', err?.message);
    return { started: false, mode: 'foreground-only' };
  }
}

export async function stopBackgroundGpsTracking() {
  try {
    await AsyncStorage.removeItem(ACTIVE_BG_TRIP_KEY);
    if (Platform.OS === 'web' || !TaskManager) return;
    const running = await Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK);
    if (running) {
      await Location.stopLocationUpdatesAsync(BG_LOCATION_TASK);
    }
  } catch {
    // ignore cleanup errors
  }
}
