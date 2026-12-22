import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5, Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { homeValue } from '../../../redux/homeSlice';
import { flushOfflineSync, getBookedTrips, getDashboardSummary, getTripDetails, startAssignedTrip } from '../../../redux/homeThunks';
import { fetchChatUnreadCount } from '../../../services/fleetApi';
import { getCurrentGPSPosition } from '../../../utils/locationUtils';
import SosButton from '../../../component/common/SosButton';

export default function HomeScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const isFocused = useIsFocused();

  const homeData = useSelector(homeValue);
  const userData = homeData?.userData;
  const driverDetails = homeData?.details;
  const dashboardState = homeData?.dashboardSummary;
  const dashboardData = dashboardState?.data;
  const isLoading = dashboardState?.loading;
  const bookedTrips = homeData?.bookedTrips?.data || [];
  const offlinePending = homeData?.offlinePendingCount || 0;

  const [refreshing, setRefreshing] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [startingId, setStartingId] = useState(null);

  const loadHome = useCallback(async () => {
    if (!userData?.accessToken) return;
    await Promise.all([
      dispatch(getDashboardSummary()),
      dispatch(getBookedTrips()),
      dispatch(flushOfflineSync()),
      fetchChatUnreadCount().then(setUnreadChat).catch(() => {}),
    ]);
  }, [userData?.accessToken, dispatch]);

  useEffect(() => {
    if (isFocused) loadHome();
  }, [isFocused, loadHome]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHome();
    setRefreshing(false);
  };

  const currentTrip = dashboardData?.activeTrip || homeData?.tripDetails?.data;
  const nextBooked = bookedTrips[0] || null;
  const alerts = dashboardData?.alerts || [];
  const urgentAlert = alerts.find((a) => a.severity === 'danger') || alerts[0] || null;
  const driverName = (driverDetails?.fullName || userData?.user?.fullName || 'Driver').split(' ')[0];

  const handleQuickStart = (trip) => {
    Alert.alert('Start Trip', `Start ${trip.tripNo} (${trip.origin} → ${trip.destination})?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Start Now',
        onPress: async () => {
          setStartingId(trip.id);
          try {
            const gps = await getCurrentGPSPosition({ silent: !trip.enforceGeofence });
            const res = await dispatch(
              startAssignedTrip({ tripId: trip.id, lat: gps?.latitude, lng: gps?.longitude })
            ).unwrap();
            await Promise.all([dispatch(getTripDetails()), dispatch(getDashboardSummary()), dispatch(getBookedTrips())]);
            router.push({
              pathname: '/screens/ViewMap',
              params: { data: JSON.stringify(res?.data || { ...trip, status: 'IN_TRANSIT' }) },
            });
          } catch (err) {
            Alert.alert('Cannot Start Trip', typeof err === 'string' ? err : err?.message || 'Try again.');
          } finally {
            setStartingId(null);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 36 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#9F2779']} />}
    >
      {/* Clean Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.greeting}>Hi, {driverName}</Text>
          <View style={styles.statusRow}>
            <View style={[styles.dot, { backgroundColor: currentTrip ? '#16A34A' : '#64748B' }]} />
            <Text style={styles.statusText}>
              {currentTrip ? 'On Active Trip' : 'Ready for Trip'}
            </Text>
          </View>
        </View>
        <SosButton tripId={currentTrip?.id} compact />
      </View>

      {/* Offline Queue Pill (only if offline items exist) */}
      {offlinePending > 0 && (
        <TouchableOpacity style={styles.offlineBar} onPress={() => dispatch(flushOfflineSync())}>
          <Ionicons name="cloud-upload-outline" size={16} color="#92400E" />
          <Text style={styles.offlineText}>{offlinePending} update(s) waiting to sync • Tap to sync</Text>
        </TouchableOpacity>
      )}

      {/* Urgent Alert Pill (only if there is a real alert) */}
      {urgentAlert && (
        <TouchableOpacity
          style={[styles.alertStrip, urgentAlert.severity === 'danger' && styles.alertStripDanger]}
          onPress={() => router.push('/(home)/(tabs)/fleet')}
        >
          <Ionicons
            name="alert-circle"
            size={18}
            color={urgentAlert.severity === 'danger' ? '#DC2626' : '#D97706'}
          />
          <Text style={styles.alertStripText} numberOfLines={2}>
            {urgentAlert.title}
          </Text>
        </TouchableOpacity>
      )}

      {isLoading && !dashboardData ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#9F2779" />
          <Text style={styles.loaderText}>Loading your trip...</Text>
        </View>
      ) : currentTrip ? (
        /* MAIN FOCUS CARD: ACTIVE TRIP */
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.liveChip}>
              <View style={styles.livePulse} />
              <Text style={styles.liveChipText}>ACTIVE TRIP</Text>
            </View>
            <Text style={styles.tripNoText}>{currentTrip.tripNo}</Text>
          </View>

          <View style={styles.routeBox}>
            <View style={styles.routePoint}>
              <Ionicons name="radio-button-on" size={16} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.pointLbl}>PICKUP</Text>
                <Text style={styles.pointName} numberOfLines={1}>{currentTrip.origin}</Text>
              </View>
            </View>

            {currentTrip.stops?.length > 0 && (
              <View style={styles.stopSummary}>
                <View style={styles.vLine} />
                <Text style={styles.stopSummaryText}>
                  +{currentTrip.stops.length} stop ({currentTrip.stops[0]?.stopName})
                </Text>
              </View>
            )}
            {!currentTrip.stops?.length && <View style={styles.vLineOnly} />}

            <View style={styles.routePoint}>
              <Ionicons name="location" size={18} color="#EF4444" />
              <View style={{ flex: 1 }}>
                <Text style={styles.pointLbl}>DROP-OFF</Text>
                <Text style={styles.pointName} numberOfLines={1}>{currentTrip.destination}</Text>
              </View>
            </View>
          </View>

          <View style={styles.metaStrip}>
            <Text style={styles.metaChip}>🛣 {currentTrip.approxKm || 0} km</Text>
            <Text style={styles.metaChip}>
              ⏱ {Math.floor((currentTrip.estimatedDurationMin || 0) / 60)}h {(currentTrip.estimatedDurationMin || 0) % 60}m
            </Text>
            <Text style={styles.metaChip}>🚛 {currentTrip.vehicle?.plateNumber || 'Truck'}</Text>
          </View>

          {/* BIG PRIMARY BUTTON: NAVIGATE */}
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: '/screens/ViewMap',
                params: { data: JSON.stringify(currentTrip) },
              })
            }
          >
            <FontAwesome5 name="directions" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Open Map & Navigate</Text>
          </TouchableOpacity>

          {/* BIG SECONDARY BUTTON: FINISH DELIVERY */}
          <TouchableOpacity
            style={styles.completeBtn}
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: '/screens/PodComplete',
                params: { tripId: currentTrip.id, data: JSON.stringify(currentTrip) },
              })
            }
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Finish Delivery (e-POD)</Text>
          </TouchableOpacity>
        </View>
      ) : nextBooked ? (
        /* NEXT BOOKED TRIP READY TO START */
        <View style={styles.bookedCard}>
          <View style={styles.heroHeader}>
            <View style={styles.bookedChip}>
              <Text style={styles.bookedChipText}>NEXT ASSIGNED TRIP</Text>
            </View>
            <Text style={[styles.tripNoText, { color: '#475569' }]}>{nextBooked.tripNo}</Text>
          </View>

          <Text style={styles.bookedRoute}>
            {nextBooked.origin} → {nextBooked.destination}
          </Text>
          <Text style={styles.bookedMeta}>
            {nextBooked.approxKm || 0} km • {nextBooked.vehicle?.plateNumber || 'Assigned Vehicle'}
          </Text>

          <TouchableOpacity
            style={[styles.completeBtn, { marginTop: 14 }]}
            onPress={() => handleQuickStart(nextBooked)}
            disabled={startingId === nextBooked.id}
          >
            {startingId === nextBooked.id ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="play-circle" size={20} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Start Trip Now</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        /* CLEAN EMPTY STATE */
        <View style={styles.emptyCard}>
          <Ionicons name="checkmark-done-circle-outline" size={48} color="#10B981" />
          <Text style={styles.emptyTitle}>No Active Trip Right Now</Text>
          <Text style={styles.emptySub}>Pull down to refresh when dispatch assigns your next route.</Text>
        </View>
      )}

      {/* SIMPLE 2x2 DRIVER ACTIONS */}
      <Text style={styles.sectionLabel}>Quick Tools</Text>
      <View style={styles.grid}>
        <TouchableOpacity style={styles.tile} onPress={() => router.push('/(home)/(tabs)/manage')}>
          <View style={[styles.tileIcon, { backgroundColor: '#EEF2FF' }]}>
            <Ionicons name="list" size={24} color="#4F46E5" />
            {bookedTrips.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{bookedTrips.length}</Text>
              </View>
            )}
          </View>
          <Text style={styles.tileTitle}>All Trips</Text>
          <Text style={styles.tileSub}>{bookedTrips.length} upcoming</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tile} onPress={() => router.push('/screens/AddActivity')}>
          <View style={[styles.tileIcon, { backgroundColor: '#FEF3C7' }]}>
            <MaterialIcons name="local-gas-station" size={24} color="#D97706" />
          </View>
          <Text style={styles.tileTitle}>Add Fuel / Bill</Text>
          <Text style={styles.tileSub}>Upload receipt</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tile} onPress={() => router.push('/screens/DispatchChat')}>
          <View style={[styles.tileIcon, { backgroundColor: '#E0F2FE' }]}>
            <Ionicons name="chatbubbles" size={23} color="#0284C7" />
            {unreadChat > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadChat}</Text>
              </View>
            )}
          </View>
          <Text style={styles.tileTitle}>Chat Dispatch</Text>
          <Text style={styles.tileSub}>{unreadChat > 0 ? `${unreadChat} unread` : 'Message office'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tile} onPress={() => router.push('/screens/AddReport')}>
          <View style={[styles.tileIcon, { backgroundColor: '#FEE2E2' }]}>
            <MaterialCommunityIcons name="alert-outline" size={24} color="#DC2626" />
          </View>
          <Text style={styles.tileTitle}>Report Problem</Text>
          <Text style={styles.tileSub}>Breakdown / delay</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 16, paddingTop: 14 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  greeting: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  offlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    padding: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  offlineText: { fontSize: 12, fontWeight: '700', color: '#92400E', flex: 1 },
  alertStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    padding: 11,
    borderRadius: 12,
    marginBottom: 12,
  },
  alertStripDanger: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  alertStripText: { fontSize: 12, fontWeight: '700', color: '#1E293B', flex: 1 },
  loaderBox: { height: 220, justifyContent: 'center', alignItems: 'center' },
  loaderText: { marginTop: 10, fontSize: 13, color: '#64748B', fontWeight: '600' },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 18,
    marginBottom: 20,
    elevation: 5,
  },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  liveChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#16A34A', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  livePulse: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#FFFFFF' },
  liveChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  tripNoText: { color: '#94A3B8', fontSize: 13, fontWeight: '700' },
  routeBox: { backgroundColor: '#1E293B', borderRadius: 16, padding: 14, marginBottom: 12 },
  routePoint: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pointLbl: { fontSize: 10, fontWeight: '800', color: '#94A3B8' },
  pointName: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginTop: 1 },
  stopSummary: { flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 7, marginVertical: 5 },
  vLine: { width: 2, height: 18, backgroundColor: '#475569' },
  vLineOnly: { width: 2, height: 16, backgroundColor: '#475569', marginLeft: 7, marginVertical: 4 },
  stopSummaryText: { fontSize: 12, fontWeight: '600', color: '#FBBF24' },
  metaStrip: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, paddingHorizontal: 4 },
  metaChip: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: '#4F46E5',
    paddingVertical: 15,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  completeBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 15,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  bookedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  bookedChip: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  bookedChipText: { color: '#B45309', fontSize: 11, fontWeight: '800' },
  bookedRoute: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  bookedMeta: { fontSize: 13, color: '#64748B', marginTop: 4 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginTop: 10 },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 4 },
  sectionLabel: { fontSize: 14, fontWeight: '800', color: '#475569', marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  tile: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  tileIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    position: 'relative',
  },
  tileTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  tileSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#DC2626',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
