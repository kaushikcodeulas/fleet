import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dimensions,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { homeValue } from '../../../redux/homeSlice';
import { getAllTrips } from '../../../redux/homeThunks';
import TripCard from '../../../component/trip/TripCard';
import LoadingComp from '../../../component/common/LoadingComp';
import LottieFileView from '../../../component/common/LottieFileView';

const screenHeight = Dimensions.get('screen').height;

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'SCHEDULED', label: 'Booked' },
  { key: 'COMPLETED', label: 'Completed' },
];

export default function AllTripsScreen() {
  const allTrips = useSelector(homeValue)?.allTrips?.data || [];
  const allTripsLoading = useSelector(homeValue)?.allTrips?.loading;
  const isFocused = useIsFocused();
  const dispatch = useDispatch();

  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchTrips = useCallback(() => {
    dispatch(getAllTrips('ALL'));
  }, [dispatch]);

  useEffect(() => {
    if (isFocused) fetchTrips();
  }, [isFocused, fetchTrips]);

  const filteredTrips = useMemo(() => {
    return allTrips.filter((trip) => {
      if (activeFilter !== 'ALL' && trip.status !== activeFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        String(trip.tripNo || '').toLowerCase().includes(q) ||
        String(trip.origin || '').toLowerCase().includes(q) ||
        String(trip.destination || '').toLowerCase().includes(q) ||
        String(trip.vehicle?.plateNumber || '').toLowerCase().includes(q) ||
        String(trip.customerName || '').toLowerCase().includes(q)
      );
    });
  }, [allTrips, activeFilter, searchQuery]);

  return (
    <View style={styles.container}>
      <View style={styles.headerBar}>
        <View>
          <Text style={styles.titleText}>Trip History</Text>
          <Text style={styles.subtitleText}>
            Showing {filteredTrips.length} of {allTrips.length} NaraCoo trips
          </Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>{allTrips.length}</Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color="#64748B" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search trip #, route, customer, plate..."
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Feather name="x" size={16} color="#64748B" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filterTabsRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, activeFilter === f.key && styles.filterChipActive]}
            onPress={() => setActiveFilter(f.key)}
          >
            <Text style={[styles.filterChipText, activeFilter === f.key && styles.filterChipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {allTripsLoading && allTrips.length === 0 ? (
        <View style={{ height: screenHeight / 1.6, justifyContent: 'center', alignItems: 'center' }}>
          <LoadingComp />
        </View>
      ) : filteredTrips.length === 0 ? (
        <View style={styles.emptyContainer}>
          <LottieFileView
            file={require('../../../assets/lottiefiles/nodata.json')}
            title="No Matching Trips"
            message={searchQuery ? `No trips matched "${searchQuery}".` : 'No trips in this status yet.'}
            width={220}
            height={170}
          />
        </View>
      ) : (
        <FlatList
          data={filteredTrips}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <TripCard item={item} />}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 30 }}
          refreshControl={<RefreshControl refreshing={allTripsLoading} onRefresh={fetchTrips} colors={['#9F2779']} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 16, paddingTop: 10 },
  headerBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  titleText: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subtitleText: { fontSize: 12, color: '#64748B', marginTop: 2 },
  countBadge: { backgroundColor: '#9F2779', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  countBadgeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  filterTabsRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#9F2779', borderColor: '#9F2779' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
});
