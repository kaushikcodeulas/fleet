import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { triggerSosAlert } from '../../services/fleetApi';
import { extractApiError } from '../../services/apiClient';
import { getCurrentGPSPosition } from '../../utils/locationUtils';

export default function SosButton({ tripId = null, compact = false }) {
  const [sending, setSending] = useState(false);

  const handlePress = () => {
    Alert.alert(
      'Trigger Emergency SOS?',
      'This will immediately send your live GPS location, vehicle plate, and driver contact as a CRITICAL alert to NaraCoo Fleet Control.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'SEND SOS NOW',
          style: 'destructive',
          onPress: async () => {
            setSending(true);
            try {
              const gps = await getCurrentGPSPosition({ silent: true });
              const res = await triggerSosAlert({
                tripId,
                lat: gps?.latitude ?? null,
                lng: gps?.longitude ?? null,
              });
              Alert.alert(
                'SOS Transmitted',
                res?.message || 'Emergency SOS alert sent to Fleet Dispatch Control with your GPS location.'
              );
            } catch (err) {
              Alert.alert('SOS Failed', extractApiError(err, 'Could not transmit SOS alert.'));
            } finally {
              setSending(false);
            }
          },
        },
      ]
    );
  };

  return (
    <TouchableOpacity
      style={[styles.btn, compact && styles.btnCompact]}
      onPress={handlePress}
      disabled={sending}
      activeOpacity={0.85}
    >
      {sending ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <>
          <MaterialIcons name="sos" size={compact ? 18 : 22} color="#FFFFFF" />
          <Text style={[styles.text, compact && styles.textCompact]}>
            {compact ? 'SOS' : 'Emergency SOS Alert'}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#DC2626',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
    elevation: 4,
  },
  btnCompact: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 4,
  },
  text: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  textCompact: { fontSize: 12 },
});
