import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { homeValue } from '../../../redux/homeSlice';
import { getFleetDetails } from '../../../redux/homeThunks';
import { formatShortDate } from '../../../utils/config';

function getDocBadge(dateVal) {
  if (!dateVal) return { text: 'Not Set', color: '#64748B', bg: '#F1F5F9' };
  const days = Math.ceil((new Date(dateVal).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { text: 'Expired', color: '#B91C1C', bg: '#FEE2E2' };
  if (days <= 30) return { text: `${days}d left`, color: '#B45309', bg: '#FEF3C7' };
  return { text: `Valid • ${formatShortDate(dateVal)}`, color: '#15803D', bg: '#DCFCE7' };
}

export default function VehicleScreen() {
  const fleetDetails = useSelector(homeValue)?.fleetDetails?.data;
  const fleetLoading = useSelector(homeValue)?.fleetDetails?.loading;
  const isFocused = useIsFocused();
  const dispatch = useDispatch();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const loadVehicle = useCallback(async () => {
    await dispatch(getFleetDetails());
  }, [dispatch]);

  useEffect(() => {
    if (isFocused) loadVehicle();
  }, [isFocused, loadVehicle]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadVehicle();
    setRefreshing(false);
  };

  const docs = [
    { label: 'Insurance', badge: getDocBadge(fleetDetails?.insuranceExpiry) },
    { label: 'Road Tax', badge: getDocBadge(fleetDetails?.roadTaxExpiry) },
    { label: 'Fitness', badge: getDocBadge(fleetDetails?.fitnessExpiry) },
    { label: 'Permit', badge: getDocBadge(fleetDetails?.permitExpiry) },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#9F2779']} />}
    >
      <Text style={styles.pageTitle}>My Vehicle</Text>

      {fleetLoading && !fleetDetails ? (
        <ActivityIndicator size="large" color="#9F2779" style={{ marginTop: 60 }} />
      ) : !fleetDetails ? (
        <View style={styles.emptyCard}>
          <MaterialCommunityIcons name="truck-outline" size={48} color="#94A3B8" />
          <Text style={styles.emptyTitle}>No Vehicle Assigned</Text>
          <Text style={styles.emptySub}>Your assigned truck or van will appear here once dispatch links it to you.</Text>
        </View>
      ) : (
        <>
          {/* Clean Vehicle Hero Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.iconWrap}>
                <MaterialCommunityIcons name="truck" size={30} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.plateText}>{fleetDetails.plateNumber}</Text>
                <Text style={styles.modelText}>
                  {fleetDetails.make || fleetDetails.vehicleType} {fleetDetails.model || ''}
                </Text>
              </View>
              <View style={styles.statusPill}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>
                  {String(fleetDetails.status || 'READY').replace(/_/g, ' ')}
                </Text>
              </View>
            </View>

            <View style={styles.heroFooter}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Odometer</Text>
                <Text style={styles.heroStatVal}>
                  {Number(fleetDetails.currentMileageKm || 0).toLocaleString()} km
                </Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Fuel Type</Text>
                <Text style={styles.heroStatVal}>{fleetDetails.fuelType || 'DIESEL'}</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Capacity</Text>
                <Text style={styles.heroStatVal}>
                  {fleetDetails.capacityKg ? `${fleetDetails.capacityKg} kg` : 'Standard'}
                </Text>
              </View>
            </View>
          </View>

          {/* Vehicle Documents */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Vehicle Papers</Text>
            {docs.map((item, index) => (
              <View
                key={item.label}
                style={[styles.row, index === docs.length - 1 && styles.lastRow]}
              >
                <Text style={styles.rowLabel}>{item.label}</Text>
                <View style={[styles.badge, { backgroundColor: item.badge.bg }]}>
                  <Text style={[styles.badgeText, { color: item.badge.color }]}>
                    {item.badge.text}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Service Due (only if present) */}
          {fleetDetails.maintenancePlans?.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Service Due</Text>
              {fleetDetails.maintenancePlans.map((plan, index) => {
                const isOverdue = plan.dueStatus === 'OVERDUE';
                const isDueSoon = plan.dueStatus === 'DUE_SOON';
                const bg = isOverdue ? '#FEE2E2' : isDueSoon ? '#FEF3C7' : '#DCFCE7';
                const color = isOverdue ? '#B91C1C' : isDueSoon ? '#B45309' : '#15803D';
                return (
                  <View
                    key={plan.id}
                    style={[
                      styles.row,
                      index === fleetDetails.maintenancePlans.length - 1 && styles.lastRow,
                    ]}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.rowLabel}>{plan.title}</Text>
                      <Text style={styles.rowSub}>At {Number(plan.nextDueKm || 0).toLocaleString()} km</Text>
                    </View>
                    <View style={[styles.badge, { backgroundColor: bg }]}>
                      <Text style={[styles.badgeText, { color }]}>
                        {isOverdue
                          ? `Overdue ${Math.abs(plan.remainingKm)} km`
                          : `${plan.remainingKm} km left`}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Simple Action */}
          <TouchableOpacity
            style={styles.reportBtn}
            onPress={() => router.push('/screens/AddReport')}
          >
            <Ionicons name="construct-outline" size={20} color="#B91C1C" />
            <Text style={styles.reportBtnText}>Report a Vehicle Problem</Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F8' },
  content: { padding: 16, paddingBottom: 40 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 14 },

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

  heroCard: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    elevation: 3,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#9F2779',
    justifyContent: 'center',
    alignItems: 'center',
  },
  plateText: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.4 },
  modelText: { fontSize: 13, color: '#CBD5E1', marginTop: 2 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(34,197,94,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  statusText: { fontSize: 11, fontWeight: '800', color: '#86EFAC' },

  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  heroStat: { flex: 1, alignItems: 'center' },
  heroStatLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  heroStatVal: { fontSize: 14, color: '#FFFFFF', fontWeight: '800', marginTop: 3 },
  heroDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.12)' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  lastRow: { borderBottomWidth: 0, paddingBottom: 4 },
  rowLabel: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  rowSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeText: { fontSize: 12, fontWeight: '700' },

  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 14,
  },
  reportBtnText: { fontSize: 14, fontWeight: '800', color: '#B91C1C' },
});
