import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'expo-router';
import { homeValue, setOfflinePendingCount } from '../../../redux/homeSlice';
import { createTripActivity } from '../../../services/fleetApi';
import { extractApiError } from '../../../services/apiClient';

const TYPES = [
  { key: 'FUEL', label: 'Fuel' },
  { key: 'TOLL', label: 'Toll' },
  { key: 'TRIP_EXPENSE', label: 'Trip Expense' },
  { key: 'MAINTENANCE', label: 'Repair' },
  { key: 'OTHER', label: 'Other' },
];

export default function AddActivityScreen() {
  const homeData = useSelector(homeValue);
  const activeTrip = homeData?.tripDetails?.data || homeData?.allTrips?.data?.[0];
  const dispatch = useDispatch();
  const router = useRouter();

  const [activityType, setActivityType] = useState('FUEL');
  const [amount, setAmount] = useState('');
  const [liters, setLiters] = useState('');
  const [odometerKm, setOdometerKm] = useState(
    activeTrip?.vehicle?.currentMileageKm ? String(activeTrip.vehicle.currentMileageKm) : ''
  );
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({ multiple: true });
    if (!result.canceled && result.assets) {
      setFiles((prev) => [...prev, ...result.assets]);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets) {
      setFiles((prev) => [...prev, ...result.assets]);
    }
  };

  const handleSubmit = async () => {
    if (!activeTrip?.id) {
      Alert.alert('No Active Trip', 'Start an assigned trip before logging fuel or trip expenses.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      Alert.alert('Validation', 'Please enter a valid expense amount.');
      return;
    }

    setLoading(true);
    try {
      let res;
      if (files.length > 0) {
        const formData = new FormData();
        formData.append('activityType', activityType);
        formData.append('amount', amount);
        if (liters) formData.append('liters', liters);
        if (odometerKm) formData.append('odometerKm', odometerKm);
        formData.append('description', description);
        files.forEach((file, idx) => {
          formData.append('files', {
            uri: file.uri,
            name: file.name || file.fileName || `receipt_${idx}.jpg`,
            type: file.mimeType || file.type || 'image/jpeg',
          });
        });
        res = await createTripActivity(activeTrip.id, formData, true);
      } else {
        res = await createTripActivity(
          activeTrip.id,
          {
            activityType,
            amount: Number(amount),
            liters: liters ? Number(liters) : undefined,
            odometerKm: odometerKm ? Number(odometerKm) : undefined,
            description,
          },
          false
        );
      }

      if (res.queued) {
        dispatch(setOfflinePendingCount(res.pendingCount));
        Alert.alert('Queued Offline', res.message, [{ text: 'OK', onPress: () => router.back() }]);
      } else {
        const anomaly = res.data?.fuelAnomalyFlag;
        Alert.alert(
          anomaly ? 'Logged with Fuel Alert' : 'Expense Submitted',
          anomaly ? res.data.fuelAnomalyReason : res.message || 'Activity synced with NaraCoo ERP.',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      }
    } catch (err) {
      Alert.alert('Submission Failed', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={styles.header}>Log Trip Activity</Text>
      <Text style={styles.subHeader}>
        {activeTrip ? `Linked to ${activeTrip.tripNo} (${activeTrip.origin} → ${activeTrip.destination})` : 'No active trip selected'}
      </Text>

      <Text style={styles.label}>Category</Text>
      <View style={styles.typeContainer}>
        {TYPES.map((item) => (
          <TouchableOpacity
            key={item.key}
            style={[styles.typeButton, activityType === item.key && styles.typeActive]}
            onPress={() => setActivityType(item.key)}
          >
            <Text style={[styles.typeText, activityType === item.key && { color: '#FFFFFF' }]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Amount ($ USD) *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. 95.50"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />

      {activityType === 'FUEL' && (
        <View style={styles.fuelBox}>
          <Text style={styles.fuelBoxTitle}>Smart Fuel Efficiency Audit</Text>
          <View style={styles.rowTwo}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Fuel Liters</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 55"
                value={liters}
                onChangeText={setLiters}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Odometer (km)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 48520"
                value={odometerKm}
                onChangeText={setOdometerKm}
                keyboardType="numeric"
              />
            </View>
          </View>
        </View>
      )}

      <Text style={styles.label}>Description / Station Notes</Text>
      <TextInput
        style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
        placeholder="Pump station name, toll plaza, or receipt notes..."
        multiline
        value={description}
        onChangeText={setDescription}
      />

      <Text style={styles.label}>Receipt Photos / Files ({files.length})</Text>
      <View style={styles.uploadRow}>
        <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
          <Ionicons name="image" size={18} color="#FFFFFF" />
          <Text style={styles.uploadText}>Receipt Photo</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.uploadBtn, { backgroundColor: '#4F46E5' }]} onPress={pickDocument}>
          <Ionicons name="document" size={18} color="#FFFFFF" />
          <Text style={styles.uploadText}>Attach PDF/Doc</Text>
        </TouchableOpacity>
      </View>

      {files.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {files.map((file, idx) => (
            <View key={idx} style={styles.filePreview}>
              {String(file.mimeType || file.type || '').includes('image') ? (
                <Image source={{ uri: file.uri }} style={styles.image} />
              ) : (
                <Ionicons name="document-text" size={32} color="#475569" />
              )}
            </View>
          ))}
        </ScrollView>
      )}

      <TouchableOpacity style={[styles.submitBtn, loading && { opacity: 0.7 }]} onPress={handleSubmit} disabled={loading}>
        {loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.submitText}>Submit Activity</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FB', padding: 16 },
  header: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subHeader: { fontSize: 12, color: '#64748B', marginBottom: 14, marginTop: 2 },
  label: { marginTop: 8, marginBottom: 6, fontSize: 12, fontWeight: '700', color: '#334155' },
  typeContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  typeButton: { paddingHorizontal: 13, paddingVertical: 8, backgroundColor: '#E2E8F0', borderRadius: 10 },
  typeActive: { backgroundColor: '#9F2779' },
  typeText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    color: '#0F172A',
    fontSize: 14,
  },
  fuelBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  fuelBoxTitle: { fontSize: 12, fontWeight: '800', color: '#1D4ED8', marginBottom: 4 },
  rowTwo: { flexDirection: 'row', gap: 10 },
  uploadRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  uploadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 6,
  },
  uploadText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  filePreview: {
    marginRight: 10,
    width: 68,
    height: 68,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  submitBtn: { marginTop: 22, backgroundColor: '#9F2779', padding: 15, borderRadius: 14, alignItems: 'center' },
  submitText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});
