import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { homeValue, setOfflinePendingCount } from '../../../redux/homeSlice';
import {
  getAllTrips,
  getBookedTrips,
  getDashboardSummary,
  getTripDetails,
  startAssignedTrip,
} from '../../../redux/homeThunks';
import { sendTripLocation, updateStopStatus } from '../../../services/fleetApi';
import { extractApiError } from '../../../services/apiClient';
import { getCurrentGPSPosition } from '../../../utils/locationUtils';
import { startBackgroundGpsTracking, stopBackgroundGpsTracking } from '../../../utils/backgroundLocation';
import { DEFAULT_WEB_URL, formatShortDate } from '../../../utils/config';
import TripCard from '../../../component/trip/TripCard';

export default function TripsScreen() {
  const home = useSelector(homeValue);
  const tripDetails = home?.tripDetails?.data;
  const bookedTrips = home?.bookedTrips?.data || [];
  const allTrips = home?.allTrips?.data || [];
  const loadingActive = home?.tripDetails?.loading;
  const loadingBooked = home?.bookedTrips?.loading;
  const loadingHistory = home?.allTrips?.loading;

  const isFocused = useIsFocused();
  const dispatch = useDispatch();
  const router = useRouter();

  const [tab, setTab] = useState('ACTIVE'); // 'ACTIVE' | 'BOOKED' | 'HISTORY'
  const [refreshing, setRefreshing] = useState(false);
  const [startingId, setStartingId] = useState(null);
  const [updatingStopId, setUpdatingStopId] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('GPS Ready');

  const loadAll = useCallback(async () => {
    await Promise.all([
      dispatch(getTripDetails()),
      dispatch(getBookedTrips()),
      dispatch(getAllTrips('ALL')),
    ]);
  }, [dispatch]);

  useEffect(() => {
    if (isFocused) {
      loadAll();
    }
  }, [isFocused, loadAll]);

  // Keep Background Foreground-Service GPS + 20s heartbeat running whenever a trip is IN_TRANSIT
  useEffect(() => {
    if (!tripDetails?.id || tripDetails?.status !== 'IN_TRANSIT') {
      stopBackgroundGpsTracking();
      return;
    }
    let active = true;

    startBackgroundGpsTracking(tripDetails.id, tripDetails.tripNo).then((res) => {
      if (active && res?.mode === 'background-active') {
        setGpsStatus('GPS Live');
      }
    });

    const pushTelemetry = async () => {
      try {
        const gps = await getCurrentGPSPosition({ silent: true });
        if (!gps || !active) return;
        const res = await sendTripLocation(tripDetails.id, {
          lat: gps.latitude,
          lng: gps.longitude,
          speedKmh: gps.speedKmh,
          heading: gps.heading,
          accuracyMeters: gps.accuracyMeters,
        });
        if (!active) return;
        if (res?.queued) {
          dispatch(setOfflinePendingCount(res.pendingCount));
          setGpsStatus('Offline • Queued');
        } else {
          setGpsStatus('GPS Live');
        }
      } catch {
        // silent telemetry failure
      }
    };

    pushTelemetry();
    const timer = setInterval(pushTelemetry, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [tripDetails?.id, tripDetails?.status, dispatch]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const handleStopProgress = async (stop) => {
    const nextStatus = stop.status === 'PENDING' ? 'ARRIVED' : 'COMPLETED';
    setUpdatingStopId(stop.id);
    try {
      const res = await updateStopStatus(tripDetails.id, stop.id, { status: nextStatus });
      if (res.queued) {
        dispatch(setOfflinePendingCount(res.pendingCount));
        Alert.alert('Saved Offline', 'Will sync automatically when back online.');
      } else {
        await dispatch(getTripDetails());
      }
    } catch (err) {
      Alert.alert('Update Failed', extractApiError(err));
    } finally {
      setUpdatingStopId(null);
    }
  };

  const handleStartTrip = (trip) => {
    Alert.alert(
      `Start ${trip.tripNo}?`,
      `${trip.origin} → ${trip.destination}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start Now',
          onPress: async () => {
            setStartingId(trip.id);
            try {
              const gps = await getCurrentGPSPosition({ silent: true });
              await dispatch(
                startAssignedTrip({
                  tripId: trip.id,
                  lat: gps?.latitude,
                  lng: gps?.longitude,
                })
              ).unwrap();
              await Promise.all([
                dispatch(getTripDetails()),
                dispatch(getBookedTrips()),
                dispatch(getDashboardSummary()),
              ]);
              setTab('ACTIVE');
            } catch (err) {
              Alert.alert('Could Not Start Trip', typeof err === 'string' ? err : 'Please try again.');
            } finally {
              setStartingId(null);
            }
          },
        },
      ]
    );
  };

  const handleShareTrackingLink = async () => {
    if (!tripDetails?.trackingToken) return;
    const trackingUrl = `${DEFAULT_WEB_URL}/track/${tripDetails.trackingToken}`;
    try {
      await Share.share({
        message: `Track Trip ${tripDetails.tripNo} live:\n${trackingUrl}`,
        url: trackingUrl,
      });
    } catch {
      // ignore cancel
    }
  };

  const historyTrips = useMemo(() => {
    const past = allTrips.filter((t) => t.status === 'COMPLETED' || t.status === 'CANCELLED');
    return past.length > 0 ? past : allTrips;
  }, [allTrips]);

  return (
    <View style={styles.screen}>
      {/* Simple Header */}
      <View style={styles.topHeader}>
        <Text style={styles.pageTitle}>My Trips</Text>
        {tripDetails?.status === 'IN_TRANSIT' && (
          <View style={styles.gpsPill}>
            <View style={styles.gpsDot} />
            <Text style={styles.gpsText}>{gpsStatus}</Text>
          </View>
        )}
      </View>

      {/* Clean 3-Segment Switcher */}
      <View style={styles.segmentBar}>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'ACTIVE' && styles.segmentBtnActive]}
          onPress={() => setTab('ACTIVE')}
        >
          {tripDetails && <View style={styles.activeMiniDot} />}
          <Text style={[styles.segmentText, tab === 'ACTIVE' && styles.segmentTextActive]}>Active</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'BOOKED' && styles.segmentBtnActive]}
          onPress={() => setTab('BOOKED')}
        >
          <Text style={[styles.segmentText, tab === 'BOOKED' && styles.segmentTextActive]}>
            Booked{bookedTrips.length > 0 ? ` (${bookedTrips.length})` : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'HISTORY' && styles.segmentBtnActive]}
          onPress={() => setTab('HISTORY')}
        >
          <Text style={[styles.segmentText, tab === 'HISTORY' && styles.segmentTextActive]}>History</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#9F2779']} />}
      >
        {/* ================= ACTIVE TAB ================= */}
        {tab === 'ACTIVE' && (
          <>
            {loadingActive && !tripDetails ? (
              <ActivityIndicator size="large" color="#9F2779" style={{ marginTop: 60 }} />
            ) : tripDetails ? (
              <View style={styles.activeCard}>
                {/* Trip ID & Status */}
                <View style={styles.cardTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tripNoText}>{tripDetails.tripNo}</Text>
                    <Text style={styles.metaSubText} numberOfLines={1}>
                      {tripDetails.vehicle?.plateNumber || 'Assigned Vehicle'}
                      {tripDetails.approxKm ? ` • ${tripDetails.approxKm} km` : ''}
                      {tripDetails.customerName ? ` • ${tripDetails.customerName}` : ''}
                    </Text>
                  </View>
                  <View style={styles.onTripPill}>
                    <View style={styles.onTripDot} />
                    <Text style={styles.onTripText}>On Trip</Text>
                  </View>
                </View>

                {/* Clean Route Timeline */}
                <View style={styles.timelineBox}>
                  {/* Origin */}
                  <View style={styles.stopRow}>
                    <View style={styles.dotCol}>
                      <View style={[styles.routeDot, { backgroundColor: '#16A34A' }]} />
                      <View style={styles.routeLine} />
                    </View>
                    <View style={styles.stopInfo}>
                      <Text style={styles.stopLabel}>PICKUP</Text>
                      <Text style={styles.stopTitle}>{tripDetails.origin}</Text>
                      {tripDetails.originAddress ? (
                        <Text style={styles.stopAddress} numberOfLines={1}>
                          {tripDetails.originAddress}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Intermediate Stops */}
                  {(tripDetails.stops || []).map((stop, idx) => {
                    const done = stop.status === 'COMPLETED';
                    const arrived = stop.status === 'ARRIVED';
                    return (
                      <View key={stop.id} style={styles.stopRow}>
                        <View style={styles.dotCol}>
                          <View
                            style={[
                              styles.routeDot,
                              { backgroundColor: done ? '#16A34A' : '#F59E0B' },
                            ]}
                          />
                          <View style={styles.routeLine} />
                        </View>
                        <View style={styles.stopInfoRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.stopLabel}>STOP {idx + 1}</Text>
                            <Text style={styles.stopTitle}>{stop.stopName}</Text>
                          </View>
                          {done ? (
                            <View style={styles.doneBadge}>
                              <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                              <Text style={styles.doneBadgeText}>Done</Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={[styles.stopBtn, arrived && { backgroundColor: '#16A34A' }]}
                              disabled={updatingStopId === stop.id}
                              onPress={() => handleStopProgress(stop)}
                            >
                              {updatingStopId === stop.id ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                              ) : (
                                <Text style={styles.stopBtnText}>
                                  {arrived ? 'Mark Done' : 'Arrived'}
                                </Text>
                              )}
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })}

                  {/* Destination */}
                  <View style={styles.stopRow}>
                    <View style={styles.dotCol}>
                      <Ionicons name="location-sharp" size={16} color="#DC2626" />
                    </View>
                    <View style={styles.stopInfo}>
                      <Text style={styles.stopLabel}>DROP-OFF</Text>
                      <Text style={styles.stopTitle}>{tripDetails.destination}</Text>
                      {tripDetails.destinationAddress ? (
                        <Text style={styles.stopAddress} numberOfLines={1}>
                          {tripDetails.destinationAddress}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>

                {/* Two Big Primary Driver Actions */}
                <TouchableOpacity
                  style={styles.primaryMapBtn}
                  onPress={() =>
                    router.push({
                      pathname: '/screens/ViewMap',
                      params: { data: JSON.stringify(tripDetails) },
                    })
                  }
                >
                  <Ionicons name="navigate" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Navigate on Map</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.primaryFinishBtn}
                  onPress={() =>
                    router.push({
                      pathname: '/screens/PodComplete',
                      params: { tripId: tripDetails.id, data: JSON.stringify(tripDetails) },
                    })
                  }
                >
                  <Ionicons name="checkmark-done-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Finish Delivery (e-POD)</Text>
                </TouchableOpacity>

                {/* Simple Utility Chips */}
                <View style={styles.chipRow}>
                  <TouchableOpacity style={styles.chip} onPress={() => router.push('/screens/Activity')}>
                    <FontAwesome5 name="gas-pump" size={13} color="#D97706" />
                    <Text style={styles.chipText}>Fuel / Bill</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.chip} onPress={() => router.push('/screens/Report')}>
                    <Ionicons name="warning" size={14} color="#DC2626" />
                    <Text style={styles.chipText}>Problem</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.chip}
                    onPress={() =>
                      router.push({
                        pathname: '/screens/PreTripDvir',
                        params: { tripId: tripDetails.id, tripNo: tripDetails.tripNo },
                      })
                    }
                  >
                    <MaterialCommunityIcons
                      name="clipboard-check-outline"
                      size={15}
                      color={tripDetails.dvirCompleted ? '#16A34A' : '#EA580C'}
                    />
                    <Text style={styles.chipText}>Safety Check</Text>
                  </TouchableOpacity>

                  {tripDetails.trackingToken && (
                    <TouchableOpacity style={styles.chip} onPress={handleShareTrackingLink}>
                      <Ionicons name="share-social" size={14} color="#4F46E5" />
                      <Text style={styles.chipText}>Share</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Ionicons name="car-outline" size={44} color="#94A3B8" />
                <Text style={styles.emptyTitle}>No Active Trip</Text>
                <Text style={styles.emptySub}>
                  {bookedTrips.length > 0
                    ? `You have ${bookedTrips.length} booked trip${bookedTrips.length > 1 ? 's' : ''} ready to start.`
                    : 'Pull down to check for newly assigned trips.'}
                </Text>
                {bookedTrips.length > 0 && (
                  <TouchableOpacity style={styles.emptyBtn} onPress={() => setTab('BOOKED')}>
                    <Text style={styles.emptyBtnText}>View Booked Trips</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}

        {/* ================= BOOKED TAB ================= */}
        {tab === 'BOOKED' && (
          <>
            {loadingBooked && bookedTrips.length === 0 ? (
              <ActivityIndicator size="large" color="#9F2779" style={{ marginTop: 60 }} />
            ) : bookedTrips.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="calendar-outline" size={44} color="#94A3B8" />
                <Text style={styles.emptyTitle}>No Booked Trips</Text>
                <Text style={styles.emptySub}>New scheduled trips from dispatch will appear here.</Text>
              </View>
            ) : (
              bookedTrips.map((trip) => (
                <View key={trip.id} style={styles.bookedCard}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.tripNoText}>{trip.tripNo}</Text>
                    <Text style={styles.dateBadge}>
                      {formatShortDate(trip.scheduledAt || trip.createdAt)}
                    </Text>
                  </View>

                  <View style={styles.compactRoute}>
                    <View style={styles.compactRow}>
                      <View style={[styles.smallDot, { backgroundColor: '#16A34A' }]} />
                      <Text style={styles.compactPlace} numberOfLines={1}>
                        {trip.origin}
                      </Text>
                    </View>
                    <View style={styles.compactRow}>
                      <Ionicons name="location-sharp" size={14} color="#DC2626" />
                      <Text style={styles.compactPlace} numberOfLines={1}>
                        {trip.destination}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.metaSubText}>
                    {trip.approxKm ? `${trip.approxKm} km` : 'Distance TBD'}
                    {trip.vehicle?.plateNumber ? ` • ${trip.vehicle.plateNumber}` : ''}
                    {trip.stops?.length ? ` • ${trip.stops.length} stop${trip.stops.length > 1 ? 's' : ''}` : ''}
                  </Text>

                  <View style={styles.bookedBtnRow}>
                    <TouchableOpacity
                      style={styles.mapOutlineBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/screens/ViewMap',
                          params: { data: JSON.stringify(trip) },
                        })
                      }
                    >
                      <Ionicons name="map-outline" size={17} color="#0F172A" />
                      <Text style={styles.mapOutlineText}>Map</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.startGreenBtn}
                      disabled={startingId === trip.id}
                      onPress={() => handleStartTrip(trip)}
                    >
                      {startingId === trip.id ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="play" size={17} color="#FFFFFF" />
                          <Text style={styles.startGreenText}>Start Trip</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>

                  {!trip.dvirCompleted && (
                    <TouchableOpacity
                      style={styles.dvirLinkRow}
                      onPress={() =>
                        router.push({
                          pathname: '/screens/PreTripDvir',
                          params: { tripId: trip.id, tripNo: trip.tripNo },
                        })
                      }
                    >
                      <MaterialCommunityIcons name="clipboard-check-outline" size={15} color="#4F46E5" />
                      <Text style={styles.dvirLinkText}>Do Pre-Trip Safety Check (Optional)</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </>
        )}

        {/* ================= HISTORY TAB ================= */}
        {tab === 'HISTORY' && (
          <>
            {loadingHistory && historyTrips.length === 0 ? (
              <ActivityIndicator size="large" color="#9F2779" style={{ marginTop: 60 }} />
            ) : historyTrips.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="time-outline" size={44} color="#94A3B8" />
                <Text style={styles.emptyTitle}>No Past Trips</Text>
                <Text style={styles.emptySub}>Your completed deliveries will appear here.</Text>
              </View>
            ) : (
              historyTrips.map((trip) => <TripCard key={trip.id} item={trip} />)
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F8' },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  gpsDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#16A34A' },
  gpsText: { fontSize: 12, fontWeight: '700', color: '#15803D' },

  segmentBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  segmentBtnActive: { backgroundColor: '#9F2779' },
  segmentText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  segmentTextActive: { color: '#FFFFFF' },
  activeMiniDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },

  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },

  activeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  tripNoText: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  metaSubText: { fontSize: 12, color: '#64748B', marginTop: 2, fontWeight: '500' },
  onTripPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  onTripDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#16A34A' },
  onTripText: { fontSize: 12, fontWeight: '800', color: '#15803D' },

  timelineBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  stopRow: { flexDirection: 'row', alignItems: 'stretch' },
  dotCol: { width: 22, alignItems: 'center' },
  routeDot: { width: 11, height: 11, borderRadius: 6, marginTop: 4 },
  routeLine: { width: 2, flex: 1, backgroundColor: '#CBD5E1', marginVertical: 4, minHeight: 22 },
  stopInfo: { flex: 1, paddingLeft: 10, paddingBottom: 14 },
  stopInfoRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 10,
    paddingBottom: 14,
  },
  stopLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
  stopTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginTop: 1 },
  stopAddress: { fontSize: 12, color: '#64748B', marginTop: 1 },
  stopBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  stopBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  doneBadgeText: { fontSize: 12, fontWeight: '700', color: '#16A34A' },

  primaryMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#9F2779',
    paddingVertical: 15,
    borderRadius: 14,
    marginBottom: 10,
    elevation: 2,
  },
  primaryFinishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#16A34A',
    paddingVertical: 15,
    borderRadius: 14,
    marginBottom: 14,
    elevation: 2,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: '#1E293B' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 6, lineHeight: 19 },
  emptyBtn: {
    marginTop: 16,
    backgroundColor: '#9F2779',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },

  bookedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  dateBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  compactRoute: { gap: 8, marginBottom: 10 },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  smallDot: { width: 10, height: 10, borderRadius: 5, marginLeft: 2 },
  compactPlace: { flex: 1, fontSize: 15, fontWeight: '700', color: '#0F172A' },
  bookedBtnRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  mapOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  mapOutlineText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  startGreenBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#16A34A',
  },
  startGreenText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  dvirLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  dvirLinkText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
});
