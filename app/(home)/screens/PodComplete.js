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
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDispatch } from 'react-redux';
import SignaturePad from '../../../component/common/SignaturePad';
import { completeAssignedTrip, getDashboardSummary, getTripDetails } from '../../../redux/homeThunks';
import { geocodeAddress, getCurrentGPSPosition, getDistanceInMeters } from '../../../utils/locationUtils';
import { safeJsonParse } from '../../../utils/apiUtils';

export default function PodCompleteScreen() {
  const { tripId, data } = useLocalSearchParams();
  const trip = safeJsonParse(data, null);
  const dispatch = useDispatch();
  const router = useRouter();

  const [podSignedBy, setPodSignedBy] = useState(trip?.customerName || '');
  const [podOtp, setPodOtp] = useState('');
  const [endOdometerKm, setEndOdometerKm] = useState(
    trip?.vehicle?.currentMileageKm ? String(trip.vehicle.currentMileageKm) : ''
  );
  const [podNotes, setPodNotes] = useState('');
  const [signatureData, setSignatureData] = useState(null);
  const [podPhoto, setPodPhoto] = useState(null);
  const [showOptional, setShowOptional] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const capturePhoto = async (useCamera = false) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow camera or photo access.');
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.75,
        });
    if (!result.canceled && result.assets?.length) {
      setPodPhoto(result.assets[0]);
    }
  };

  const handleComplete = async () => {
    if (!podSignedBy.trim()) {
      Alert.alert('Receiver Name Needed', 'Please enter who received this delivery.');
      return;
    }

    setSubmitting(true);
    try {
      const gps = await getCurrentGPSPosition({ silent: !trip?.enforceGeofence });

      if (trip?.enforceGeofence) {
        let dropGeo =
          trip.destinationLat != null && trip.destinationLng != null
            ? { latitude: Number(trip.destinationLat), longitude: Number(trip.destinationLng) }
            : null;
        if (!dropGeo) {
          dropGeo = await geocodeAddress(trip.destinationAddress || trip.destination);
        }
        const radius = trip.geofenceRadiusMeters || 200;
        if (gps && dropGeo) {
          const dist = getDistanceInMeters(gps.latitude, gps.longitude, dropGeo.latitude, dropGeo.longitude);
          if (dist != null && dist > radius) {
            Alert.alert(
              'Too Far from Drop-off',
              `Move within ${radius}m of the destination to finish.\nCurrent distance: ${Math.round(dist)}m.`
            );
            setSubmitting(false);
            return;
          }
        }
      }

      const formData = new FormData();
      formData.append('podSignedBy', podSignedBy.trim());
      if (podOtp.trim()) formData.append('podOtp', podOtp.trim());
      if (endOdometerKm.trim()) formData.append('endOdometerKm', endOdometerKm.trim());
      if (podNotes.trim()) formData.append('podNotes', podNotes.trim());
      if (signatureData) formData.append('podSignatureData', signatureData);
      if (gps?.latitude != null) formData.append('lat', String(gps.latitude));
      if (gps?.longitude != null) formData.append('lng', String(gps.longitude));
      if (podPhoto?.uri) {
        formData.append('podPhoto', {
          uri: podPhoto.uri,
          name: podPhoto.fileName || 'pod_delivery.jpg',
          type: podPhoto.mimeType || 'image/jpeg',
        });
      }

      await dispatch(
        completeAssignedTrip({ tripId: tripId || trip?.id, payload: formData, isMultipart: true })
      ).unwrap();

      await Promise.all([dispatch(getTripDetails()), dispatch(getDashboardSummary())]);

      Alert.alert('Delivery Completed', 'Trip finished and proof of delivery saved.', [
        { text: 'OK', onPress: () => router.replace('/(home)/(tabs)/home') },
      ]);
    } catch (err) {
      Alert.alert('Could Not Finish', typeof err === 'string' ? err : err?.message || 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      {/* Simple Trip Summary Header */}
      <View style={styles.tripBanner}>
        <Text style={styles.bannerTitle}>{trip?.tripNo || 'Finish Delivery'}</Text>
        {trip?.destination ? (
          <Text style={styles.bannerSub} numberOfLines={1}>
            Drop-off: {trip.destination}
          </Text>
        ) : null}
      </View>

      {/* Step 1: Receiver Name */}
      <View style={styles.card}>
        <Text style={styles.stepLabel}>1. Receiver Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="Who received the delivery?"
          placeholderTextColor="#94A3B8"
          value={podSignedBy}
          onChangeText={setPodSignedBy}
        />
      </View>

      {/* Step 2: Delivery Photo */}
      <View style={styles.card}>
        <Text style={styles.stepLabel}>2. Delivery Photo</Text>
        <View style={styles.photoBtnRow}>
          <TouchableOpacity style={styles.cameraBtn} onPress={() => capturePhoto(true)}>
            <Ionicons name="camera" size={20} color="#FFFFFF" />
            <Text style={styles.photoBtnText}>Take Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.galleryBtn} onPress={() => capturePhoto(false)}>
            <Ionicons name="images-outline" size={20} color="#1E293B" />
            <Text style={styles.galleryBtnText}>Gallery</Text>
          </TouchableOpacity>
        </View>
        {podPhoto && <Image source={{ uri: podPhoto.uri }} style={styles.previewImg} />}
      </View>

      {/* Step 3: Receiver Signature */}
      <View style={styles.card}>
        <Text style={styles.stepLabel}>3. Receiver Signature</Text>
        <SignaturePad onChange={setSignatureData} height={150} />
      </View>

      {/* Collapsible Optional Fields */}
      <TouchableOpacity
        style={styles.optionalToggle}
        onPress={() => setShowOptional((prev) => !prev)}
      >
        <Ionicons
          name={showOptional ? 'chevron-up-circle-outline' : 'add-circle-outline'}
          size={19}
          color="#4F46E5"
        />
        <Text style={styles.optionalToggleText}>
          {showOptional ? 'Hide Optional Details' : 'Add OTP, Odometer or Notes (Optional)'}
        </Text>
      </TouchableOpacity>

      {showOptional && (
        <View style={styles.card}>
          <View style={styles.rowTwo}>
            <View style={{ flex: 1 }}>
              <Text style={styles.subLabel}>Delivery OTP</Text>
              <TextInput
                style={styles.input}
                placeholder="4-digit code"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                maxLength={6}
                value={podOtp}
                onChangeText={setPodOtp}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.subLabel}>End Odometer (km)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 48705"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={endOdometerKm}
                onChangeText={setEndOdometerKm}
              />
            </View>
          </View>

          <Text style={styles.subLabel}>Notes</Text>
          <TextInput
            style={[styles.input, { minHeight: 65, textAlignVertical: 'top', marginBottom: 0 }]}
            multiline
            placeholder="Any delivery notes..."
            placeholderTextColor="#94A3B8"
            value={podNotes}
            onChangeText={setPodNotes}
          />
        </View>
      )}

      {/* Big Green Submit Button */}
      <TouchableOpacity
        style={[styles.completeBtn, submitting && { opacity: 0.7 }]}
        onPress={handleComplete}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="checkmark-done-circle" size={22} color="#FFFFFF" />
            <Text style={styles.completeBtnText}>Finish Delivery</Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F8', padding: 16 },
  tripBanner: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  bannerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  bannerSub: { color: '#CBD5E1', fontSize: 13, marginTop: 3 },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepLabel: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  subLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 8,
  },
  rowTwo: { flexDirection: 'row', gap: 10 },
  photoBtnRow: { flexDirection: 'row', gap: 10 },
  cameraBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    paddingVertical: 13,
    borderRadius: 12,
  },
  galleryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    paddingVertical: 13,
    borderRadius: 12,
  },
  photoBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  galleryBtnText: { color: '#1E293B', fontSize: 14, fontWeight: '700' },
  previewImg: { width: '100%', height: 170, borderRadius: 12, marginTop: 12, resizeMode: 'cover' },

  optionalToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    marginBottom: 10,
  },
  optionalToggleText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },

  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16A34A',
    paddingVertical: 16,
    borderRadius: 14,
    elevation: 3,
    marginTop: 4,
  },
  completeBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
