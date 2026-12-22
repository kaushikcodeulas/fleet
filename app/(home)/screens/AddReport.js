import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'expo-router';
import { homeValue, setOfflinePendingCount } from '../../../redux/homeSlice';
import { createIncident } from '../../../services/fleetApi';
import { extractApiError } from '../../../services/apiClient';
import { getCurrentGPSPosition } from '../../../utils/locationUtils';

const INCIDENT_TYPES = ['ISSUE', 'BREAKDOWN', 'DELAY', 'ACCIDENT'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function AddReportScreen() {
  const activeTrip = useSelector(homeValue)?.tripDetails?.data;
  const dispatch = useDispatch();
  const router = useRouter();

  const [incidentType, setIncidentType] = useState('BREAKDOWN');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('HIGH');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!subject.trim() || !description.trim()) {
      Alert.alert('Validation', 'Please enter both subject and description.');
      return;
    }

    setLoading(true);
    try {
      const gps = await getCurrentGPSPosition({ silent: true });
      const res = await createIncident(
        {
          tripId: activeTrip?.id || undefined,
          incidentType,
          subject: subject.trim(),
          description: description.trim(),
          priority,
          lat: gps?.latitude,
          lng: gps?.longitude,
        },
        false
      );

      if (res.queued) {
        dispatch(setOfflinePendingCount(res.pendingCount));
        Alert.alert('Queued Offline', res.message, [{ text: 'OK', onPress: () => router.back() }]);
      } else {
        Alert.alert('Report Submitted', res.message || 'Fleet Control Center has been notified.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      }
    } catch (err) {
      Alert.alert('Submission Failed', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={styles.header}>Report Fleet Issue</Text>
      <Text style={styles.subHeader}>GPS location is automatically tagged for rapid dispatch response.</Text>

      <Text style={styles.label}>Incident Category</Text>
      <View style={styles.chipRow}>
        {INCIDENT_TYPES.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.chip, incidentType === t && styles.chipActive]}
            onPress={() => setIncidentType(t)}
          >
            <Text style={[styles.chipText, incidentType === t && { color: '#FFFFFF' }]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Subject *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Rear left tire puncture on I-94"
        value={subject}
        onChangeText={setSubject}
      />

      <Text style={styles.label}>Description *</Text>
      <TextInput
        style={[styles.input, { height: 110, textAlignVertical: 'top' }]}
        placeholder="Describe vehicle symptoms, highway mile marker, or delay ETA..."
        multiline
        value={description}
        onChangeText={setDescription}
      />

      <Text style={styles.label}>Priority</Text>
      <View style={styles.priorityContainer}>
        {PRIORITIES.map((item) => (
          <TouchableOpacity
            key={item}
            style={[styles.priorityBtn, priority === item && styles.activePriority]}
            onPress={() => setPriority(item)}
          >
            <Text style={[styles.priorityText, { color: priority === item ? '#FFFFFF' : '#334155' }]}>
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={[styles.submitBtn, loading && { opacity: 0.7 }]} onPress={handleSubmit} disabled={loading}>
        {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.submitText}>Submit Incident Report</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#FFFFFF' },
  header: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subHeader: { fontSize: 12, color: '#64748B', marginBottom: 16, marginTop: 2 },
  label: { marginBottom: 6, fontWeight: '700', fontSize: 12, color: '#334155' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#F1F5F9' },
  chipActive: { backgroundColor: '#0F172A' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  priorityContainer: { flexDirection: 'row', gap: 6, marginBottom: 20 },
  priorityBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center' },
  activePriority: { backgroundColor: '#DC2626' },
  priorityText: { fontSize: 11, fontWeight: '800' },
  submitBtn: { backgroundColor: '#16A34A', padding: 15, borderRadius: 12, alignItems: 'center' },
  submitText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});
