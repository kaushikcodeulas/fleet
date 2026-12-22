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
import * as ImagePicker from 'expo-image-picker';
import { Feather, FontAwesome5, Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useDispatch, useSelector } from 'react-redux';
import { homeValue, setDriverDetails } from '../../../redux/homeSlice';
import { updateMobileProfile } from '../../../services/fleetApi';
import { extractApiError, getMediaUrl } from '../../../services/apiClient';

export default function ProfileEditScreen() {
  const dispatch = useDispatch();
  const router = useRouter();
  const homeData = useSelector(homeValue);
  const driver = homeData?.details || {};
  const userData = homeData?.userData || {};

  const [fullName, setFullName] = useState(driver?.fullName || userData?.user?.fullName || '');
  const [phone, setPhone] = useState(driver?.phone || '');
  const [address, setAddress] = useState(driver?.address || '');
  const [emergencyContact, setEmergencyContact] = useState(driver?.emergencyContact || '');
  const [pickedAvatar, setPickedAvatar] = useState(null);
  const [saving, setSaving] = useState(false);

  const existingAvatar = getMediaUrl(driver?.avatarUrl, userData?.accessToken);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission Denied', 'Media library access is needed to pick a profile photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.length) {
      setPickedAvatar(result.assets[0]);
    }
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Validation', 'Driver name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      let updated;
      if (pickedAvatar?.uri) {
        const formData = new FormData();
        formData.append('fullName', fullName.trim());
        formData.append('phone', phone.trim());
        formData.append('address', address.trim());
        formData.append('emergencyContact', emergencyContact.trim());
        formData.append('avatar', {
          uri: pickedAvatar.uri,
          name: pickedAvatar.fileName || 'driver_avatar.jpg',
          type: pickedAvatar.mimeType || 'image/jpeg',
        });
        updated = await updateMobileProfile(formData, true);
      } else {
        updated = await updateMobileProfile(
          {
            fullName: fullName.trim(),
            phone: phone.trim(),
            address: address.trim(),
            emergencyContact: emergencyContact.trim(),
          },
          false
        );
      }

      if (updated) {
        dispatch(setDriverDetails({ details: updated }));
      }
      Alert.alert('Profile Updated', 'Your driver details and photo are synced with NaraCoo ERP.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err) {
      Alert.alert('Update Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const displayAvatarUri = pickedAvatar?.uri || existingAvatar;

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
      <Stack.Screen
        options={{
          title: 'Edit Driver Profile',
          headerStyle: { backgroundColor: '#1E1B4B' },
          headerTintColor: '#FFFFFF',
        }}
      />

      <View style={styles.avatarCard}>
        <TouchableOpacity style={styles.imageWrapper} onPress={pickImage} activeOpacity={0.8}>
          {displayAvatarUri ? (
            <Image source={{ uri: displayAvatarUri }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <FontAwesome5 name="user" size={38} color="#94A3B8" />
            </View>
          )}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={16} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
        <Text style={styles.avatarHint}>Tap photo to upload new avatar</Text>
      </View>

      <View style={styles.formCard}>
        <InputBox label="Full Name" icon="id-badge" value={fullName} onChangeText={setFullName} placeholder="Driver full name" />
        <InputBox label="Phone Number" icon="phone-alt" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+1-555-..." />
        <InputBox label="Emergency Contact" icon="first-aid" value={emergencyContact} onChangeText={setEmergencyContact} placeholder="SOS emergency phone" />
        <InputBox label="Operating Base / Address" icon="map-marker-alt" value={address} onChangeText={setAddress} placeholder="Depot / home city" />

        <View style={styles.readOnlyBox}>
          <View style={styles.readOnlyRow}>
            <Feather name="mail" size={15} color="#64748B" />
            <Text style={styles.readOnlyText}>Email: {driver?.email || userData?.user?.email || 'N/A'}</Text>
          </View>
          <View style={[styles.readOnlyRow, { marginTop: 6 }]}>
            <Feather name="shield" size={15} color="#64748B" />
            <Text style={styles.readOnlyText}>
              Driver Code: {driver?.code || 'N/A'} • CDL: {driver?.licenseNo || 'N/A'}
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={[styles.button, saving && { opacity: 0.7 }]} onPress={handleSave} disabled={saving}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Save Changes</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const InputBox = ({ label, icon, ...props }) => (
  <View style={styles.inputGroup}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputWrapper}>
      <FontAwesome5 name={icon} size={15} color="#4F46E5" style={{ width: 22 }} />
      <TextInput style={styles.input} placeholderTextColor="#94A3B8" {...props} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  avatarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  imageWrapper: { position: 'relative', width: 96, height: 96, borderRadius: 48 },
  avatar: { width: 96, height: 96, borderRadius: 48 },
  avatarPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#CBD5E1',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#4F46E5',
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarHint: { fontSize: 12, color: '#64748B', marginTop: 8 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  inputGroup: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  inputWrapper: {
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  input: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0F172A', padding: 0 },
  readOnlyBox: { backgroundColor: '#F1F5F9', borderRadius: 10, padding: 12, marginTop: 4 },
  readOnlyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  readOnlyText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  button: { backgroundColor: '#4F46E5', paddingVertical: 15, borderRadius: 14, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
