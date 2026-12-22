import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome5, Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import LoadingComp from '../../../component/common/LoadingComp';
import { fetchTripById } from '../../../services/fleetApi';
import { safeJsonParse } from '../../../utils/apiUtils';
import { DEFAULT_WEB_URL, formatDateTime, getTripStatusMeta } from '../../../utils/config';

const screenHeight = Dimensions.get('screen').height;

export default function TripDetailsScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();

  const initialParsed = safeJsonParse(params?.data, null);
  const [loading, setLoading] = useState(!initialParsed);
  const [trip, setTrip] = useState(initialParsed);

  useEffect(() => {
    const idToLoad = params?.id || params?.tripPrimaryId || initialParsed?.id;
    if (!idToLoad) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const fresh = await fetchTripById(idToLoad);
        if (fresh) setTrip(fresh);
      } catch {
        // keep initial parsed fallback
      } finally {
        setLoading(false);
      }
    })();
  }, [params?.id, params?.tripPrimaryId]);

  const handleShareLink = async () => {
    if (!trip?.trackingToken) return;
    const url = `${DEFAULT_WEB_URL}/track/${trip.trackingToken}`;
    await Share.share({ message: `Live tracking for NaraCoo Trip ${trip.tripNo}:\n${url}`, url });
  };

  if (loading) {
    return (
      <View style={{ height: screenHeight / 1.2, justifyContent: 'center', alignItems: 'center' }}>
        <LoadingComp />
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={{ padding: 30, alignItems: 'center' }}>
        <Text style={{ fontSize: 15, color: '#64748B' }}>Trip details not found.</Text>
      </View>
    );
  }

  const st = getTripStatusMeta(trip.status);
  const isShipment = trip.tripCategory === 'SHIPMENT_ORDER';

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1E293B', '#0F172A']} style={styles.header}>
        <View style={styles.headerTopRow}>
          <View>
            <View style={styles.tripCategoryBadge}>
              <Text style={styles.tripCategoryText}>
                {isShipment ? 'Shipment Order Trip' : 'Route Trip'}
              </Text>
            </View>
            <Text style={styles.tripCodeText}>{trip.tripNo}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
            <Text style={[styles.statusBadgeText, { color: st.text }]}>{st.label}</Text>
          </View>
        </View>

        <View style={styles.timelineContainer}>
          <View style={styles.routeRow}>
            <Ionicons name="ellipse" size={13} color="#10B981" />
            <View style={{ flex: 1 }}>
              <Text style={styles.pointLabel}>ORIGIN</Text>
              <Text style={styles.routeText}>{trip.origin}</Text>
              {trip.originAddress ? <Text style={styles.routeSub}>{trip.originAddress}</Text> : null}
            </View>
          </View>
          <View style={styles.timelineLine} />
          <View style={styles.routeRow}>
            <Ionicons name="location-sharp" size={16} color="#EF4444" />
            <View style={{ flex: 1 }}>
              <Text style={styles.pointLabel}>DESTINATION</Text>
              <Text style={styles.routeText}>{trip.destination}</Text>
              {trip.destinationAddress ? <Text style={styles.routeSub}>{trip.destinationAddress}</Text> : null}
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Metrics */}
      <View style={styles.statsContainer}>
        <View style={styles.statBox}>
          <FontAwesome5 name="road" size={17} color="#4F46E5" />
          <Text style={styles.statValue}>{trip.approxKm || 0} km</Text>
          <Text style={styles.statLabel}>Distance</Text>
        </View>
        <View style={styles.statBox}>
          <FontAwesome5 name="gas-pump" size={17} color="#F59E0B" />
          <Text style={styles.statValue}>{trip.estimatedFuelLiters || 0} L</Text>
          <Text style={styles.statLabel}>Est. Fuel</Text>
        </View>
        <View style={styles.statBox}>
          <MaterialIcons name="schedule" size={19} color="#0284C7" />
          <Text style={styles.statValue}>
            {Math.floor((trip.estimatedDurationMin || 0) / 60)}h {(trip.estimatedDurationMin || 0) % 60}m
          </Text>
          <Text style={styles.statLabel}>Est. Time</Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.btnRow}>
        <TouchableOpacity
          style={[styles.mapBtn, { flex: 1 }]}
          onPress={() =>
            router.push({ pathname: '/screens/ViewMap', params: { data: JSON.stringify(trip) } })
          }
        >
          <FontAwesome5 name="map-marked-alt" size={16} color="#FFFFFF" />
          <Text style={styles.mapBtnText}>Interactive Map</Text>
        </TouchableOpacity>

        {trip.trackingToken && (
          <TouchableOpacity style={styles.shareBtn} onPress={handleShareLink}>
            <Ionicons name="share-social" size={16} color="#4F46E5" />
            <Text style={styles.shareBtnText}>Track Link</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Stops */}
      {trip.stops?.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Waypoints & Stops ({trip.stops.length})</Text>
          {trip.stops.map((s, idx) => (
            <View key={s.id} style={styles.stopRow}>
              <Ionicons name="location-sharp" size={15} color="#F59E0B" />
              <View style={{ flex: 1 }}>
                <Text style={styles.stopName}>
                  {idx + 1}. {s.stopName}
                </Text>
                {s.address ? <Text style={styles.stopAddr}>{s.address}</Text> : null}
              </View>
              <Text style={styles.stopBadge}>{s.status}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Shipment & Schedule */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Schedule & Shipment Details</Text>
        <InfoRow label="Customer" value={trip.customerName || 'N/A'} />
        <InfoRow label="Shipment Order #" value={trip.shipmentOrderNo || 'N/A'} />
        <InfoRow label="Delivery Note #" value={trip.deliveryReceiptNo || 'N/A'} />
        <InfoRow label="Scheduled" value={formatDateTime(trip.scheduledAt || trip.createdAt)} />
        <InfoRow label="Started" value={formatDateTime(trip.startedAt)} />
        <InfoRow label="Completed" value={formatDateTime(trip.completedAt)} />
        <InfoRow label="Pre-Trip DVIR" value={trip.dvirCompleted ? 'Completed ✓' : 'Pending'} />
      </View>

      {/* Vehicle */}
      {trip.vehicle && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Assigned Vehicle</Text>
          <InfoRow label="Vehicle" value={`${trip.vehicle.make || ''} ${trip.vehicle.model || trip.vehicle.vehicleType}`.trim()} />
          <InfoRow label="Plate Number" value={trip.vehicle.plateNumber} />
          <InfoRow label="VIN" value={trip.vehicle.vin || 'N/A'} />
          <InfoRow label="Fuel Type" value={trip.vehicle.fuelType || 'DIESEL'} />
        </View>
      )}

      {/* e-POD summary if completed */}
      {trip.status === 'COMPLETED' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Digital Proof of Delivery (e-POD)</Text>
          <InfoRow label="Signed By" value={trip.podSignedBy || 'Verified'} />
          <InfoRow label="Notes" value={trip.podNotes || '—'} />
          <InfoRow label="Freight + Fuel" value={`$${(Number(trip.freightCost || 0) + Number(trip.fuelCost || 0)).toFixed(2)}`} />
        </View>
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const InfoRow = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { padding: 20, paddingBottom: 34, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  tripCategoryBadge: { backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 4 },
  tripCategoryText: { color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
  tripCodeText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  statusBadgeText: { fontSize: 12, fontWeight: '700' },
  timelineContainer: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 12 },
  routeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  pointLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8' },
  routeText: { color: '#F8FAFC', fontSize: 14, fontWeight: '700' },
  routeSub: { color: '#CBD5E1', fontSize: 11, marginTop: 1 },
  timelineLine: { height: 14, width: 2, backgroundColor: 'rgba(255,255,255,0.2)', marginLeft: 6, marginVertical: 2 },
  statsContainer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -20, marginHorizontal: 16, marginBottom: 14 },
  statBox: { backgroundColor: '#FFFFFF', width: '31.5%', padding: 13, borderRadius: 14, alignItems: 'center', elevation: 3 },
  statValue: { fontWeight: '800', fontSize: 13, color: '#0F172A', marginTop: 5 },
  statLabel: { fontSize: 11, color: '#64748B', marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 14 },
  mapBtn: { backgroundColor: '#9F2779', borderRadius: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  mapBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  shareBtn: { backgroundColor: '#EEF2FF', borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  shareBtnText: { color: '#4F46E5', fontSize: 13, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  infoLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  infoValue: { fontSize: 13, color: '#0F172A', fontWeight: '700', flex: 1, textAlign: 'right' },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  stopName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  stopAddr: { fontSize: 11, color: '#64748B' },
  stopBadge: { fontSize: 11, fontWeight: '700', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
});
