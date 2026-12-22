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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDispatch } from 'react-redux';
import { submitTripDvir } from '../../../services/fleetApi';
import { extractApiError } from '../../../services/apiClient';
import { getBookedTrips, getTripDetails, startAssignedTrip } from '../../../redux/homeThunks';
import { getCurrentGPSPosition } from '../../../utils/locationUtils';
import { safeJsonParse } from '../../../utils/apiUtils';

const CHECKLIST_ITEMS = [
  { key: 'brakes', label: 'Brakes & Air Pressure', icon: 'car-brake-alert' },
  { key: 'tires', label: 'Tires, Tread & Lug Nuts', icon: 'tire' },
  { key: 'lights', label: 'Headlights, Signals & Reflectors', icon: 'car-light-high' },
  { key: 'fluids', label: 'Engine Oil, Coolant & Wipers', icon: 'oil-level' },
  { key: 'mirrors', label: 'Mirrors, Horn & Seatbelt', icon: 'seatbelt' },
  { key: 'documents', label: 'Insurance, Permit & Registration', icon: 'file-document-check-outline' },
  { key: 'cargoSeal', label: 'Cargo Straps, Door Latch & Seal', icon: 'lock-check' },
];

export default function PreTripDvirScreen() {
  const { tripId, tripNo, autoStart, data } = useLocalSearchParams();
  const parsedTrip = safeJsonParse(data, null);
  const router = useRouter();
  const dispatch = useDispatch();

  const [checks, setChecks] = useState(
    CHECKLIST_ITEMS.reduce((acc, i) => ({ ...acc, [i.key]: true }), {})
  );
  const [odometerKm, setOdometerKm] = useState(
    parsedTrip?.vehicle?.currentMileageKm ? String(parsedTrip.vehicle.currentMileageKm) : ''
  );
  const [overallStatus, setOverallStatus] = useState('PASS');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const toggleItem = (key) => {
    setChecks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const anyFailed = Object.values(next).some((v) => v === false);
      if (anyFailed && overallStatus === 'PASS') setOverallStatus('DEFECT_MINOR');
      if (!anyFailed) setOverallStatus('PASS');
      return next;
    });
  };

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });
    if (!res.canceled && res.assets?.length) {
      setPhotos((prev) => [...prev, ...res.assets]);
    }
  };

  const handleSubmit = async () => {
    if (!tripId) {
      Alert.alert('Missing Trip', 'No trip selected for inspection.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('inspectionType', 'PRE_TRIP');
      formData.append('overallStatus', overallStatus);
      formData.append('checklist', JSON.stringify(checks));
      if (odometerKm) formData.append('odometerKm', odometerKm);
      if (notes.trim()) formData.append('notes', notes.trim());
      photos.forEach((p, idx) => {
        formData.append('photos', {
          uri: p.uri,
          name: p.fileName || `dvir_${idx}.jpg`,
          type: p.mimeType || 'image/jpeg',
        });
      });

      const dvirRes = await submitTripDvir(tripId, formData, true);

      if (overallStatus === 'DEFECT_CRITICAL') {
        Alert.alert(
          'Critical Defect Logged',
          'Fleet Maintenance & Control has been alerted automatically. Trip will not start until cleared.'
        );
        dispatch(getBookedTrips());
        router.back();
        return;
      }

      if (autoStart === '1') {
        const gps = await getCurrentGPSPosition({ silent: true });
        const startRes = await dispatch(
          startAssignedTrip({
            tripId,
            lat: gps?.latitude,
            lng: gps?.longitude,
            odometerKm: odometerKm ? Number(odometerKm) : undefined,
          })
        ).unwrap();
        await Promise.all([dispatch(getTripDetails()), dispatch(getBookedTrips())]);
        Alert.alert('DVIR Passed & Trip Started', startRes?.message || 'Safe travels!');
        router.replace({
          pathname: '/screens/ViewMap',
          params: { data: JSON.stringify(startRes?.data || parsedTrip) },
        });
      } else {
        await Promise.all([dispatch(getTripDetails()), dispatch(getBookedTrips())]);
        Alert.alert('DVIR Recorded', dvirRes?.createdIncident ? 'Minor defect logged to Fleet Control.' : 'Pre-trip safety check passed!');
        router.back();
      }
    } catch (err) {
      Alert.alert('DVIR Submission Error', extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.heroBanner}>
        <Ionicons name="shield-checkmark" size={28} color="#10B981" />
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>Pre-Trip Safety Checklist (DVIR)</Text>
          <Text style={styles.heroSub}>
            Trip {tripNo || ''} • Tap any item below to flag a defect. Critical defects alert ERP Maintenance automatically.
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Current Odometer Reading (km)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="e.g. 48250"
          value={odometerKm}
          onChangeText={setOdometerKm}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>7-Point Safety Inspection</Text>
        {CHECKLIST_ITEMS.map((item) => {
          const passed = checks[item.key];
          return (
            <TouchableOpacity key={item.key} style={styles.checkRow} onPress={() => toggleItem(item.key)}>
              <MaterialCommunityIcons name={item.icon} size={22} color={passed ? '#10B981' : '#EF4444'} />
              <Text style={styles.checkLabel}>{item.label}</Text>
              <View style={[styles.statusChip, passed ? styles.passChip : styles.failChip]}>
                <Text style={[styles.statusChipText, passed ? styles.passText : styles.failText]}>
                  {passed ? 'OK' : 'DEFECT'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Overall Vehicle Safety Status</Text>
        <View style={styles.statusRow}>
          {[
            { key: 'PASS', label: 'Safe to Drive', color: '#16A34A' },
            { key: 'DEFECT_MINOR', label: 'Minor Defect', color: '#D97706' },
            { key: 'DEFECT_CRITICAL', label: 'Critical Hold', color: '#DC2626' },
          ].map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[
                styles.optBtn,
                overallStatus === opt.key && { backgroundColor: opt.color, borderColor: opt.color },
              ]}
              onPress={() => setOverallStatus(opt.key)}
            >
              <Text style={[styles.optText, overallStatus === opt.key && { color: '#FFFFFF' }]}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.label, { marginTop: 12 }]}>Inspector Notes (Optional)</Text>
        <TextInput
          style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
          multiline
          placeholder="Describe any wear, tire pressure issue, or cargo seal number..."
          value={notes}
          onChangeText={setNotes}
        />

        <TouchableOpacity style={styles.photoBtn} onPress={pickPhoto}>
          <Ionicons name="camera" size={18} color="#4F46E5" />
          <Text style={styles.photoBtnText}>Attach Inspection Photo ({photos.length})</Text>
        </TouchableOpacity>

        {photos.length > 0 && (
          <ScrollView horizontal style={{ marginTop: 10 }}>
            {photos.map((p, idx) => (
              <Image key={idx} source={{ uri: p.uri }} style={styles.thumb} />
            ))}
          </ScrollView>
        )}
      </View>

      <TouchableOpacity
        style={[
          styles.submitBtn,
          overallStatus === 'DEFECT_CRITICAL' && { backgroundColor: '#DC2626' },
          submitting && { opacity: 0.7 },
        ]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.submitText}>
            {overallStatus === 'DEFECT_CRITICAL'
              ? 'Log Critical Defect & Alert Maintenance'
              : autoStart === '1'
                ? 'Confirm DVIR & Start Trip'
                : 'Submit DVIR Inspection'}
          </Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 16 },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  heroSub: { color: '#CBD5E1', fontSize: 12, marginTop: 3 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 11,
    fontSize: 14,
    color: '#0F172A',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  checkLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: '#1E293B' },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  passChip: { backgroundColor: '#DCFCE7' },
  failChip: { backgroundColor: '#FEE2E2' },
  statusChipText: { fontSize: 11, fontWeight: '800' },
  passText: { color: '#15803D' },
  failText: { color: '#B91C1C' },
  statusRow: { flexDirection: 'row', gap: 8 },
  optBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  optText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
  },
  photoBtnText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  thumb: { width: 64, height: 64, borderRadius: 10, marginRight: 8 },
  submitBtn: { backgroundColor: '#16A34A', paddingVertical: 15, borderRadius: 14, alignItems: 'center', elevation: 3 },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
