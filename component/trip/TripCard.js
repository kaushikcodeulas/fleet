import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons, FontAwesome5, MaterialIcons, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { formatShortDate, getTripStatusMeta } from '../../utils/config';

const TripCard = ({ item }) => {
  const router = useRouter();
  const statusConfig = getTripStatusMeta(item?.status);
  const isShipmentTrip = item?.tripCategory === 'SHIPMENT_ORDER';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={() => {
        router.push({
          pathname: '/screens/TripDetails',
          params: { id: item?.id, data: JSON.stringify(item) },
        });
      }}
    >
      <View style={styles.cardHeader}>
        <View style={styles.idBadgeRow}>
          <View style={styles.iconBox}>
            <FontAwesome5 name={isShipmentTrip ? 'boxes' : 'route'} size={14} color="#4F46E5" />
          </View>
          <Text style={styles.tripIdText}>{item?.tripNo || 'TRIP'}</Text>
          {isShipmentTrip && (
            <View style={styles.shipmentBadge}>
              <Text style={styles.shipmentBadgeText}>Shipment</Text>
            </View>
          )}
        </View>

        <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: statusConfig.dot }]} />
          <Text style={[styles.statusText, { color: statusConfig.text }]}>{statusConfig.label}</Text>
        </View>
      </View>

      <View style={styles.routeContainer}>
        <View style={styles.routeRow}>
          <Ionicons name="ellipse" size={11} color="#10B981" style={styles.dotIcon} />
          <View style={styles.routeTextCol}>
            <Text style={styles.pointLabel}>{isShipmentTrip ? 'ORIGIN WAREHOUSE' : 'PICKUP'}</Text>
            <Text style={styles.routeAddress} numberOfLines={1}>
              {item?.origin || 'Origin'}
            </Text>
            {item?.originAddress ? (
              <Text style={styles.routeSubAddress} numberOfLines={1}>
                {item.originAddress}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.timelineConnectorLine} />

        <View style={styles.routeRow}>
          <Ionicons name="location-sharp" size={14} color="#EF4444" style={styles.pinIcon} />
          <View style={styles.routeTextCol}>
            <Text style={styles.pointLabel}>{isShipmentTrip ? 'DESTINATION' : 'DROP-OFF'}</Text>
            <Text style={styles.routeAddress} numberOfLines={1}>
              {item?.destination || 'Destination'}
            </Text>
            {item?.destinationAddress ? (
              <Text style={styles.routeSubAddress} numberOfLines={1}>
                {item.destinationAddress}
              </Text>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaPill}>
          <FontAwesome5 name="road" size={11} color="#6366F1" />
          <Text style={styles.metaText}>{item?.approxKm || 0} km</Text>
        </View>

        <View style={styles.metaPill}>
          <FontAwesome5 name="truck" size={11} color="#0284C7" />
          <Text style={styles.metaText} numberOfLines={1}>
            {item?.vehicle?.plateNumber || 'Assigned Vehicle'}
          </Text>
        </View>

        <View style={styles.metaPill}>
          <MaterialIcons name="schedule" size={13} color="#64748B" />
          <Text style={styles.metaText}>
            {formatShortDate(item?.completedAt || item?.startedAt || item?.scheduledAt || item?.createdAt)}
          </Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.detailsBtnText}>
          {item?.stops?.length ? `${item.stops.length} stop(s) • ` : ''}View Full Overview
        </Text>
        <Feather name="chevron-right" size={16} color="#9F2779" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  idBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E0E7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tripIdText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  shipmentBadge: { backgroundColor: '#F3E8FF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  shipmentBadgeText: { fontSize: 10, fontWeight: '700', color: '#7E22CE' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '700' },
  routeContainer: { backgroundColor: '#F8FAFC', borderRadius: 14, padding: 12, marginBottom: 14 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dotIcon: { width: 16, textAlign: 'center' },
  pinIcon: { width: 16, textAlign: 'center' },
  routeTextCol: { flex: 1 },
  pointLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  routeAddress: { fontSize: 13, fontWeight: '700', color: '#1E293B', marginTop: 1 },
  routeSubAddress: { fontSize: 11, color: '#64748B', marginTop: 1 },
  timelineConnectorLine: { height: 14, width: 2, backgroundColor: '#CBD5E1', marginLeft: 7, marginVertical: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  metaText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  detailsBtnText: { fontSize: 13, fontWeight: '700', color: '#9F2779' },
});

export default TripCard;
