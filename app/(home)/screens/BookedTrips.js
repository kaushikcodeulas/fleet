import React, { useCallback, useEffect } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { homeValue } from '../../../redux/homeSlice';
import { getBookedTrips, getTripDetails, startAssignedTrip } from '../../../redux/homeThunks';
import { geocodeAddress, getCurrentGPSPosition, getDistanceInMeters } from '../../../utils/locationUtils';
import { formatShortDate } from '../../../utils/config';
import LoadingComp from '../../../component/common/LoadingComp';
import LottieFileView from '../../../component/common/LottieFileView';

const { width } = Dimensions.get('window');

export default function BookedTripsScreen() {
  const bookedTripsData = useSelector(homeValue)?.bookedTrips?.data || [];
  const bookedTripsLoading = useSelector(homeValue)?.bookedTrips?.loading;
  const isFocused = useIsFocused();
  const dispatch = useDispatch();
  const router = useRouter();

  const fetchTrips = useCallback(() => {
    dispatch(getBookedTrips());
  }, [dispatch]);

  useEffect(() => {
    if (isFocused) fetchTrips();
  }, [isFocused, fetchTrips]);

  const executeStartTrip = async (item) => {
    try {
      const gps = await getCurrentGPSPosition({ silent: !item.enforceGeofence });

      if (item.enforceGeofence) {
        let pickupGeo =
          item.originLat != null && item.originLng != null
            ? { latitude: Number(item.originLat), longitude: Number(item.originLng) }
            : null;
        if (!pickupGeo) {
          pickupGeo = await geocodeAddress(item.originAddress || item.origin);
        }
        const radius = item.geofenceRadiusMeters || 200;
        if (gps && pickupGeo) {
          const dist = getDistanceInMeters(gps.latitude, gps.longitude, pickupGeo.latitude, pickupGeo.longitude);
          if (dist != null && dist > radius) {
            Alert.alert(
              'Proximity Restricted',
              `You must be within ${radius}m of pickup to start this trip.\n\nCurrent distance: ${Math.round(dist)}m.`
            );
            return;
          }
        }
      }

      const res = await dispatch(
        startAssignedTrip({
          tripId: item.id,
          lat: gps?.latitude,
          lng: gps?.longitude,
        })
      ).unwrap();

      Alert.alert('Trip Started', res?.message || `Trip ${item.tripNo} is now live!`);
      await Promise.all([dispatch(getTripDetails()), dispatch(getBookedTrips())]);
      router.push({
        pathname: '/screens/ViewMap',
        params: { data: JSON.stringify(res?.data || { ...item, status: 'IN_TRANSIT' }) },
      });
    } catch (err) {
      Alert.alert('Cannot Start Trip', typeof err === 'string' ? err : err?.message || 'Failed to start trip.');
    }
  };

  const handleStartFlow = (item) => {
    if (!item.dvirCompleted) {
      Alert.alert(
        'Pre-Trip Safety Checklist (DVIR)',
        `Complete the 20-second vehicle safety inspection before starting ${item.tripNo}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Run DVIR (Recommended)',
            onPress: () =>
              router.push({
                pathname: '/screens/PreTripDvir',
                params: { tripId: item.id, tripNo: item.tripNo, autoStart: '1', data: JSON.stringify(item) },
              }),
          },
          { text: 'Skip & Start', style: 'default', onPress: () => executeStartTrip(item) },
        ]
      );
      return;
    }

    Alert.alert('Start Trip', `Confirm starting ${item.tripNo}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start Now', onPress: () => executeStartTrip(item) },
    ]);
  };

  const renderTripCard = ({ item }) => {
    const isShipment = item.tripCategory === 'SHIPMENT_ORDER';
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.9}
        onPress={() =>
          router.push({
            pathname: '/screens/TripDetails',
            params: { id: item.id, data: JSON.stringify(item) },
          })
        }
      >
        <View style={styles.cardHeader}>
          <View style={styles.tripBadgeContainer}>
            <View style={styles.badgeIconBg}>
              <FontAwesome5 name={isShipment ? 'boxes' : 'route'} size={13} color="#0284C7" />
            </View>
            <Text style={styles.tripCategoryText}>
              {isShipment ? 'Shipment Order' : 'Route Trip'}
            </Text>
          </View>

          <View style={styles.bookedStatusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.bookedStatusText}>Booked</Text>
          </View>
        </View>

        <View style={styles.titleRow}>
          <Text style={styles.tripIdTitle}>{item.tripNo}</Text>
          {item.dvirCompleted ? (
            <View style={styles.dvirOkPill}>
              <Ionicons name="shield-checkmark" size={13} color="#15803D" />
              <Text style={styles.dvirOkText}>DVIR Passed</Text>
            </View>
          ) : (
            <View style={styles.dvirPendingPill}>
              <Ionicons name="clipboard-outline" size={13} color="#B45309" />
              <Text style={styles.dvirPendingText}>DVIR Pending</Text>
            </View>
          )}
        </View>

        {/* Vehicle Box */}
        <View style={styles.fleetCardBox}>
          <View style={styles.fleetHeaderRow}>
            <MaterialCommunityIcons name="truck-outline" size={20} color="#0F172A" />
            <Text style={styles.fleetCardTitle}>
              {item.vehicle?.make || item.vehicle?.vehicleType || 'Assigned Vehicle'} — {item.vehicle?.plateNumber || 'N/A'}
            </Text>
          </View>
          <Text style={styles.fleetSubLine}>
            {item.vehicle?.vehicleType || 'Fleet'} • {item.vehicle?.fuelType || 'DIESEL'} • Odo:{' '}
            {item.vehicle?.currentMileageKm || 0} km
          </Text>
        </View>

        {/* Route Visualizer */}
        <View style={styles.routeBox}>
          <View style={styles.timelineRow}>
            <View style={styles.timelineLeft}>
              <View style={[styles.timelineDot, { backgroundColor: '#10B981' }]} />
              <View style={styles.timelineLine} />
            </View>
            <View style={styles.timelineRight}>
              <Text style={styles.locationRoleText}>PICKUP / ORIGIN</Text>
              <Text style={styles.locationNameText}>{item.origin}</Text>
              {item.originAddress ? <Text style={styles.addressText}>{item.originAddress}</Text> : null}
            </View>
          </View>

          <View style={styles.timelineRow}>
            <View style={styles.timelineLeft}>
              <View style={[styles.timelineDot, { backgroundColor: '#EF4444' }]} />
            </View>
            <View style={styles.timelineRight}>
              <Text style={styles.locationRoleText}>DESTINATION</Text>
              <Text style={styles.locationNameText}>{item.destination}</Text>
              {item.destinationAddress ? <Text style={styles.addressText}>{item.destinationAddress}</Text> : null}
            </View>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <FontAwesome5 name="route" size={12} color="#64748B" />
            <Text style={styles.metaText}>{item.approxKm || 0} km</Text>
          </View>
          <View style={styles.metaItem}>
            <FontAwesome5 name="gas-pump" size={12} color="#64748B" />
            <Text style={styles.metaText}>{item.estimatedFuelLiters || 0} L</Text>
          </View>
          <View style={styles.metaItem}>
            <FontAwesome5 name="calendar-alt" size={12} color="#64748B" />
            <Text style={styles.metaText}>{formatShortDate(item.scheduledAt || item.createdAt)}</Text>
          </View>
        </View>

        <View style={styles.cardFooterRow}>
          <TouchableOpacity style={styles.startTripBtn} onPress={() => handleStartFlow(item)}>
            <FontAwesome5 name="play-circle" size={15} color="#FFFFFF" />
            <Text style={styles.startTripBtnText}>Start Trip</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapPreviewBtn}
            onPress={() =>
              router.push({
                pathname: '/screens/ViewMap',
                params: { data: JSON.stringify(item) },
              })
            }
          >
            <FontAwesome5 name="map-marked-alt" size={14} color="#4F46E5" />
            <Text style={styles.mapPreviewText}>Map</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.detailsBtn}
            onPress={() =>
              router.push({
                pathname: '/screens/TripDetails',
                params: { id: item.id, data: JSON.stringify(item) },
              })
            }
          >
            <Text style={styles.viewDetailsText}>Details</Text>
            <Ionicons name="chevron-forward" size={15} color="#0284C7" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topNav}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.navTitle}>Assigned Booked Trips</Text>
          <Text style={styles.navSubTitle}>Dispatched from NaraCoo ERP & ready to start</Text>
        </View>
      </View>

      {bookedTripsLoading && bookedTripsData.length === 0 ? (
        <View style={styles.loadingContainer}>
          <LoadingComp />
        </View>
      ) : bookedTripsData.length > 0 ? (
        <FlatList
          data={bookedTripsData}
          keyExtractor={(item) => item.id}
          renderItem={renderTripCard}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={bookedTripsLoading} onRefresh={fetchTrips} colors={['#0284C7']} />}
        />
      ) : (
        <View style={styles.emptyContainer}>
          <LottieFileView
            file={require('../../../assets/lottiefiles/nodata.json')}
            title="No Booked Trips Queued"
            message="You have no scheduled trips waiting to start."
            width={220}
            height={170}
          />
          <TouchableOpacity style={styles.refreshBtn} onPress={fetchTrips}>
            <Ionicons name="refresh" size={18} color="#FFFFFF" />
            <Text style={styles.refreshBtnText}>Refresh Queue</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 48 : 20,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  navTitle: { fontSize: 19, fontWeight: '800', color: '#0F172A' },
  navSubTitle: { fontSize: 12, color: '#64748B', marginTop: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContainer: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  tripBadgeContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badgeIconBg: { width: 26, height: 26, borderRadius: 8, backgroundColor: '#E0F2FE', justifyContent: 'center', alignItems: 'center' },
  tripCategoryText: { fontSize: 12, fontWeight: '700', color: '#0284C7' },
  bookedStatusBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D97706' },
  bookedStatusText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  tripIdTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  dvirOkPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  dvirOkText: { fontSize: 11, fontWeight: '700', color: '#15803D' },
  dvirPendingPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  dvirPendingText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  fleetCardBox: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12 },
  fleetHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fleetCardTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  fleetSubLine: { fontSize: 11, color: '#64748B', marginTop: 4 },
  routeBox: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12 },
  timelineRow: { flexDirection: 'row' },
  timelineLeft: { alignItems: 'center', width: 20, marginRight: 10 },
  timelineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#E2E8F0', marginVertical: 4 },
  timelineRight: { flex: 1, paddingBottom: 10 },
  locationRoleText: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  locationNameText: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 1 },
  addressText: { fontSize: 11, color: '#64748B', marginTop: 2 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 9, backgroundColor: '#F8FAFC', borderRadius: 10, marginBottom: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  cardFooterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  startTripBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  startTripBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  mapPreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 5,
  },
  mapPreviewText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  detailsBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F5F9', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 12, gap: 3 },
  viewDetailsText: { fontSize: 12, fontWeight: '700', color: '#0284C7' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0284C7', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 12, gap: 8, marginTop: 14 },
  refreshBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
