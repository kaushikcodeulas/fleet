import * as Location from 'expo-location';
import { GOOGLE_MAPS_API_KEY } from './config';

const geocodeAddressCache = {};

export async function geocodeAddress(addressString) {
  if (!addressString) return null;
  if (geocodeAddressCache[addressString]) {
    return geocodeAddressCache[addressString];
  }
  try {
    const isPlaceId = String(addressString).startsWith('place_id:');
    const queryParam = isPlaceId
      ? `place_id=${encodeURIComponent(addressString.replace('place_id:', ''))}`
      : `address=${encodeURIComponent(addressString)}`;
    const url = `https://maps.googleapis.com/maps/api/geocode/json?${queryParam}&key=${GOOGLE_MAPS_API_KEY}`;
    const response = await fetch(url);
    const data = await response.json();
    if (data.status === 'OK' && data.results && data.results.length > 0) {
      const loc = data.results[0].geometry.location;
      const res = { latitude: loc.lat, longitude: loc.lng };
      geocodeAddressCache[addressString] = res;
      return res;
    }
  } catch (e) {
    console.warn('[locationUtils] Geocoding error:', e?.message);
  }
  return null;
}

export function getDistanceInMeters(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371000;
  const radLat1 = (Number(lat1) * Math.PI) / 180;
  const radLat2 = (Number(lat2) * Math.PI) / 180;
  const deltaLat = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const deltaLon = ((Number(lon2) - Number(lon1)) * Math.PI) / 180;

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function getCurrentGPSPosition({ silent = false } = {}) {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      if (silent) return null;
      throw new Error('Location permission is required for GPS tracking and geofence checks.');
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      speedKmh: pos.coords.speed != null && pos.coords.speed >= 0 ? Number((pos.coords.speed * 3.6).toFixed(1)) : 0,
      heading: pos.coords.heading != null && pos.coords.heading >= 0 ? pos.coords.heading : 0,
      accuracyMeters: pos.coords.accuracy ?? null,
    };
  } catch (err) {
    if (silent) return null;
    throw err;
  }
}
