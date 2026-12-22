import React, { useCallback, useEffect, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { homeValue } from '../../../redux/homeSlice';
import { fetchTripActivities } from '../../../services/fleetApi';
import { getMediaUrl } from '../../../services/apiClient';
import { formatDateTime } from '../../../utils/config';
import LoadingComp from '../../../component/common/LoadingComp';
import LottieFileView from '../../../component/common/LottieFileView';

const screenHeight = Dimensions.get('screen').height;

const getIcon = (type) => {
  switch (type) {
    case 'FUEL':
      return <Ionicons name="water" size={20} color="#0284C7" />;
    case 'TOLL':
      return <Ionicons name="card" size={20} color="#D97706" />;
    case 'TRIP_EXPENSE':
      return <Ionicons name="cash" size={20} color="#16A34A" />;
    default:
      return <Ionicons name="document-text" size={20} color="#7C3AED" />;
  }
};

export default function ActivityScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const homeData = useSelector(homeValue);
  const activeTrip = homeData?.tripDetails?.data;
  const accessToken = homeData?.userData?.accessToken;

  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState([]);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchTripActivities(activeTrip?.id || 'all');
      setActivities(Array.isArray(list) ? list : []);
    } catch {
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, [activeTrip?.id]);

  useEffect(() => {
    if (isFocused) loadActivities();
  }, [isFocused, loadActivities]);

  const renderCard = ({ item }) => (
    <View style={[styles.card, item.fuelAnomalyFlag && styles.anomalyCard]}>
      <View style={styles.rowBetween}>
        <View style={styles.row}>
          {getIcon(item.activityType)}
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.type}>{item.activityType.replace(/_/g, ' ')}</Text>
            <Text style={styles.amount}>${Number(item.amount || 0).toFixed(2)}</Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.statusPill}>{item.approvalStatus || 'LOGGED'}</Text>
          <Text style={styles.date}>{formatDateTime(item.createdAt)}</Text>
        </View>
      </View>

      {(item.liters != null || item.odometerKm != null || item.computedMileageKmL != null) && (
        <View style={styles.fuelStatsRow}>
          {item.liters != null && <Text style={styles.fuelMeta}>Fuel: {item.liters} L</Text>}
          {item.odometerKm != null && <Text style={styles.fuelMeta}>Odo: {item.odometerKm} km</Text>}
          {item.computedMileageKmL != null && (
            <Text style={styles.fuelMeta}>Efficiency: {item.computedMileageKmL} km/L</Text>
          )}
        </View>
      )}

      {item.fuelAnomalyFlag && (
        <View style={styles.anomalyBanner}>
          <Ionicons name="warning" size={16} color="#B91C1C" />
          <Text style={styles.anomalyText}>
            {item.fuelAnomalyReason || 'Abnormal fuel consumption flagged for Fleet Cost Audit.'}
          </Text>
        </View>
      )}

      {item.description ? <Text style={styles.description}>{item.description}</Text> : null}

      {Array.isArray(item.attachments) && item.attachments.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {item.attachments.map((file, idx) => {
            const uri = getMediaUrl(file.url, accessToken);
            const isImg = String(file.mimeType || '').startsWith('image/');
            return (
              <View key={idx} style={styles.fileBox}>
                {isImg && uri ? (
                  <Image source={{ uri }} style={styles.image} />
                ) : (
                  <Ionicons name="document-text" size={26} color="#475569" />
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      {loading && activities.length === 0 ? (
        <View style={{ height: screenHeight / 1.3, justifyContent: 'center', alignItems: 'center' }}>
          <LoadingComp />
        </View>
      ) : (
        <>
          <TouchableOpacity style={styles.fab} onPress={() => router.push('/screens/AddActivity')}>
            <Ionicons name="add" size={28} color="#FFFFFF" />
          </TouchableOpacity>
          {activities.length === 0 ? (
            <View style={{ height: screenHeight / 1.4, justifyContent: 'center', alignItems: 'center' }}>
              <LottieFileView
                file={require('../../../assets/lottiefiles/nodata.json')}
                title="No Expenses Logged"
                message="Tap + to record fuel refills, tolls, or trip expenses directly to NaraCoo ERP."
              />
            </View>
          ) : (
            <FlatList
              data={activities}
              keyExtractor={(item) => item.id}
              renderItem={renderCard}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 90 }}
              refreshControl={<RefreshControl onRefresh={loadActivities} refreshing={loading} colors={['#9F2779']} />}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FB', padding: 15 },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 14,
    marginBottom: 12,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  anomalyCard: { borderColor: '#FCA5A5', backgroundColor: '#FFFBFB' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  type: { fontWeight: '700', fontSize: 13, color: '#0F172A' },
  amount: { fontWeight: '800', fontSize: 16, color: '#16A34A', marginTop: 1 },
  statusPill: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4F46E5',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginBottom: 4,
  },
  date: { fontSize: 11, color: '#64748B' },
  fuelStatsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8, backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8 },
  fuelMeta: { fontSize: 11, fontWeight: '700', color: '#334155' },
  anomalyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  anomalyText: { flex: 1, fontSize: 11, fontWeight: '700', color: '#B91C1C' },
  description: { marginTop: 8, color: '#475569', fontSize: 13 },
  fileBox: {
    width: 68,
    height: 68,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  fab: {
    position: 'absolute',
    bottom: 22,
    right: 22,
    backgroundColor: '#9F2779',
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    zIndex: 99,
  },
});
