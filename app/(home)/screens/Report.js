import React, { useCallback, useEffect, useState } from 'react';
import {
  Dimensions,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { fetchIncidents } from '../../../services/fleetApi';
import { formatDateTime } from '../../../utils/config';
import LoadingComp from '../../../component/common/LoadingComp';
import LottieFileView from '../../../component/common/LottieFileView';

const screenHeight = Dimensions.get('screen').height;

const getPriorityColor = (priority) => {
  switch (String(priority || '').toUpperCase()) {
    case 'CRITICAL':
      return '#DC2626';
    case 'HIGH':
      return '#EA580C';
    case 'MEDIUM':
      return '#D97706';
    default:
      return '#16A34A';
  }
};

export default function ReportScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchIncidents();
      setReports(Array.isArray(list) ? list : []);
    } catch {
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) loadReports();
  }, [isFocused, loadReports]);

  return (
    <View style={styles.container}>
      {loading && reports.length === 0 ? (
        <View style={{ height: screenHeight / 1.3, justifyContent: 'center', alignItems: 'center' }}>
          <LoadingComp />
        </View>
      ) : reports.length === 0 ? (
        <View style={{ height: screenHeight / 1.4, justifyContent: 'center', alignItems: 'center' }}>
          <LottieFileView
            file={require('../../../assets/lottiefiles/nodata.json')}
            title="No Incident Reports"
            message="Great job! Tap + if you need to log a breakdown, traffic delay, or vehicle issue."
          />
        </View>
      ) : (
        <FlatList
          data={reports}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 90 }}
          refreshControl={<RefreshControl onRefresh={loadReports} refreshing={loading} colors={['#9F2779']} />}
          renderItem={({ item }) => (
            <View style={[styles.card, item.incidentType === 'SOS' && styles.sosCard]}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.typeTag}>
                    {item.incidentType} {item.trip?.tripNo ? `• ${item.trip.tripNo}` : ''}
                  </Text>
                  <Text style={styles.subject}>{item.subject}</Text>
                </View>
                <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(item.priority) }]}>
                  <Text style={styles.priorityText}>{item.priority}</Text>
                </View>
              </View>
              <Text style={styles.description}>{item.description}</Text>
              <View style={styles.metaFooter}>
                <Text style={styles.statusText}>Status: {item.status}</Text>
                <Text style={styles.dateText}>{formatDateTime(item.createdAt)}</Text>
              </View>
              {item.resolutionNotes ? (
                <View style={styles.resolutionBox}>
                  <Text style={styles.resolutionText}>Dispatch Resolution: {item.resolutionNotes}</Text>
                </View>
              ) : null}
            </View>
          )}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => router.push('/screens/AddReport')}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15, backgroundColor: '#F5F6FA' },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 14,
    marginBottom: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sosCard: { borderColor: '#EF4444', backgroundColor: '#FEF2F2' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  typeTag: { fontSize: 10, fontWeight: '800', color: '#4F46E5', textTransform: 'uppercase' },
  subject: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  description: { marginTop: 6, color: '#475569', fontSize: 13 },
  priorityBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  priorityText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  metaFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  statusText: { fontSize: 11, fontWeight: '700', color: '#0284C7' },
  dateText: { fontSize: 11, color: '#64748B' },
  resolutionBox: { marginTop: 8, padding: 8, backgroundColor: '#ECFDF5', borderRadius: 8 },
  resolutionText: { fontSize: 12, fontWeight: '600', color: '#065F46' },
  fab: {
    position: 'absolute',
    bottom: 22,
    right: 22,
    backgroundColor: '#DC2626',
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
});
