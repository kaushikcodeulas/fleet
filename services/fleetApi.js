import { apiClient, saveStoredSession, getStoredSession } from './apiClient';
import { enqueueOfflineAction, flushOfflineQueue } from './offlineQueue';

function isNetworkFailure(err) {
  return !err?.response || err?.message === 'Network Error' || err?.code === 'ECONNABORTED';
}

export async function loginDriver({ email, password, tenantCode }) {
  const body = {
    email: email.trim().toLowerCase(),
    password,
    ...(tenantCode && tenantCode.trim() ? { tenantCode: tenantCode.trim().toUpperCase() } : {}),
  };
  const res = await apiClient.post('/auth/login', body);
  const data = res.data?.data;
  if (!data?.accessToken) {
    throw new Error('Authentication succeeded without an access token');
  }

  const session = {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    user: data.user,
    tenant: data.tenant,
  };
  await saveStoredSession(session);

  // Immediately hydrate linked fleet driver profile
  const profileRes = await apiClient.get('/fleet/mobile/profile');
  const profileData = profileRes.data?.data;
  const fullSession = {
    ...session,
    driver: profileData?.driver || null,
    vehicle: profileData?.vehicle || null,
  };
  await saveStoredSession(fullSession);
  return { session: fullSession, profile: profileData };
}

export async function logoutDriver() {
  try {
    const session = await getStoredSession();
    if (session?.accessToken) {
      await apiClient.post('/auth/logout', { refreshToken: session.refreshToken || undefined });
    }
  } catch {
    // Ignore logout network errors; always clear local session
  } finally {
    await saveStoredSession(null);
  }
}

export async function fetchMobileDashboard() {
  const res = await apiClient.get('/fleet/mobile/dashboard');
  return res.data?.data;
}

export async function fetchMobileVehicle() {
  const res = await apiClient.get('/fleet/mobile/vehicle');
  return res.data?.data;
}

export async function fetchMobileProfile() {
  const res = await apiClient.get('/fleet/mobile/profile');
  return res.data?.data;
}

export async function updateMobileProfile(payload, isMultipart = false) {
  const res = await apiClient.patch('/fleet/mobile/profile', payload, {
    headers: isMultipart ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
  });
  return res.data?.data;
}

export async function fetchMobileTrips(status = 'ALL') {
  const res = await apiClient.get('/fleet/mobile/trips', { params: { status } });
  return res.data?.data || [];
}

export async function fetchActiveTrip() {
  const res = await apiClient.get('/fleet/mobile/trips/active');
  return res.data?.data || null;
}

export async function fetchBookedTrips() {
  const res = await apiClient.get('/fleet/mobile/trips/booked');
  return res.data?.data || [];
}

export async function fetchTripById(tripId) {
  const res = await apiClient.get(`/fleet/mobile/trips/${tripId}`);
  return res.data?.data;
}

export async function submitTripDvir(tripId, payload, isMultipart = false) {
  const res = await apiClient.post(`/fleet/mobile/trips/${tripId}/dvir`, payload, {
    headers: isMultipart ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
  });
  return res.data?.data;
}

export async function startTrip(tripId, { lat, lng, odometerKm, overrideGeofence = false } = {}) {
  const res = await apiClient.post(`/fleet/mobile/trips/${tripId}/start`, {
    ...(lat != null ? { lat } : {}),
    ...(lng != null ? { lng } : {}),
    ...(odometerKm != null ? { odometerKm } : {}),
    overrideGeofence,
  });
  return res.data;
}

export async function updateStopStatus(tripId, stopId, { status, notes }) {
  const endpoint = `/fleet/mobile/trips/${tripId}/stops/${stopId}/status`;
  try {
    const res = await apiClient.post(endpoint, { status, notes });
    return { queued: false, data: res.data?.data, message: res.data?.message };
  } catch (err) {
    if (isNetworkFailure(err)) {
      const q = await enqueueOfflineAction('STOP_STATUS', endpoint, { status, notes });
      return { queued: true, pendingCount: q.pendingCount, message: 'Offline: stop update queued for auto-sync' };
    }
    throw err;
  }
}

export async function completeTrip(tripId, formDataOrPayload, isMultipart = false) {
  const res = await apiClient.post(`/fleet/mobile/trips/${tripId}/complete`, formDataOrPayload, {
    headers: isMultipart ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
  });
  return res.data;
}

export async function sendTripLocation(tripId, { lat, lng, speedKmh, heading, accuracyMeters }) {
  const endpoint = `/fleet/mobile/trips/${tripId}/location`;
  const payload = {
    lat,
    lng,
    speedKmh: speedKmh != null ? Number(speedKmh) : undefined,
    heading: heading != null ? Number(heading) : undefined,
    accuracyMeters: accuracyMeters != null ? Number(accuracyMeters) : undefined,
    recordedAt: new Date().toISOString(),
  };
  try {
    const res = await apiClient.post(endpoint, payload);
    return { queued: false, data: res.data?.data };
  } catch (err) {
    if (isNetworkFailure(err)) {
      const q = await enqueueOfflineAction('LOCATION_PING', endpoint, payload);
      return { queued: true, pendingCount: q.pendingCount };
    }
    throw err;
  }
}

export async function fetchTripActivities(tripId = 'all') {
  const res = await apiClient.get(`/fleet/mobile/trips/${tripId || 'all'}/activities`);
  return res.data?.data || [];
}

export async function createTripActivity(tripId, payload, isMultipart = false) {
  const endpoint = `/fleet/mobile/trips/${tripId}/activities`;
  try {
    const res = await apiClient.post(endpoint, payload, {
      headers: isMultipart ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
    });
    return { queued: false, data: res.data?.data, message: res.data?.message };
  } catch (err) {
    if (!isMultipart && isNetworkFailure(err)) {
      const q = await enqueueOfflineAction('ACTIVITY_LOG', endpoint, payload);
      return { queued: true, pendingCount: q.pendingCount, message: 'Offline: activity queued for auto-sync' };
    }
    throw err;
  }
}

export async function fetchIncidents(tripId) {
  const res = await apiClient.get('/fleet/mobile/incidents', {
    params: tripId ? { tripId } : {},
  });
  return res.data?.data || [];
}

export async function createIncident(payload, isMultipart = false) {
  const endpoint = '/fleet/mobile/incidents';
  try {
    const res = await apiClient.post(endpoint, payload, {
      headers: isMultipart ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
    });
    return { queued: false, data: res.data?.data, message: res.data?.message };
  } catch (err) {
    if (!isMultipart && isNetworkFailure(err)) {
      const q = await enqueueOfflineAction('INCIDENT_REPORT', endpoint, payload);
      return { queued: true, pendingCount: q.pendingCount, message: 'Offline: report queued for auto-sync' };
    }
    throw err;
  }
}

export async function triggerSosAlert({ tripId, lat, lng, message }) {
  const res = await apiClient.post('/fleet/mobile/sos', { tripId, lat, lng, message });
  return res.data;
}

export async function syncOfflineActions() {
  return flushOfflineQueue(apiClient);
}

// Driver Trip Advance & Settlement Wallet
export async function fetchDriverWallet() {
  const res = await apiClient.get('/fleet/mobile/wallet');
  return res.data?.data;
}

// Two-Way NaraCoo ERP Dispatch Chat (Collaboration Module)
export async function fetchChatContacts() {
  const res = await apiClient.get('/collaboration/users');
  return res.data?.data || [];
}

export async function fetchChatUnreadCount() {
  const res = await apiClient.get('/collaboration/unread-count');
  return res.data?.data?.unreadCount ?? 0;
}

export async function fetchChatThread(peerId) {
  const res = await apiClient.get(`/collaboration/messages/${peerId}`);
  return res.data?.data;
}

export async function sendChatMessage(recipientId, body) {
  const res = await apiClient.post('/collaboration/messages', { recipientId, body });
  return res.data?.data;
}
