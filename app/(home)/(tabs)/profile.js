import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDispatch, useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { homeValue, resetFleetState } from '../../../redux/homeSlice';
import { getDriverProfile } from '../../../redux/homeThunks';
import { fetchDriverWallet, logoutDriver } from '../../../services/fleetApi';
import { getMediaUrl } from '../../../services/apiClient';
import { formatShortDate } from '../../../utils/config';

export default function ProfileScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const isFocused = useIsFocused();

  const homeData = useSelector(homeValue);
  const driver = homeData?.details || {};
  const userData = homeData?.userData || {};
  const stats = homeData?.profileStats || {};
  const vehicle = userData?.vehicle || homeData?.fleetDetails?.data || null;

  const [refreshing, setRefreshing] = useState(false);
  const [walletNet, setWalletNet] = useState(null);

  const loadProfile = useCallback(async () => {
    await dispatch(getDriverProfile());
    try {
      const w = await fetchDriverWallet();
      if (w?.summary) {
        setWalletNet(Number(w.summary.unsettledNetBalance || 0));
      }
    } catch {
      // ignore optional wallet fetch error
    }
  }, [dispatch]);

  useEffect(() => {
    if (isFocused) loadProfile();
  }, [isFocused, loadProfile]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Do you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logoutDriver();
          dispatch(resetFleetState());
          router.replace('/signin');
        },
      },
    ]);
  };

  const driverName = driver?.fullName || userData?.user?.fullName || 'Fleet Driver';
  const avatarUri = getMediaUrl(driver?.avatarUrl, userData?.accessToken);
  const ratingScore = stats?.overallScore ?? driver?.performanceScore ?? 100;

  const getInitials = (name) => {
    const parts = String(name || 'FD').trim().split(' ');
    return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : name.slice(0, 2).toUpperCase();
  };

  const walletDisplay =
    walletNet === null
      ? 'View'
      : walletNet >= 0
      ? `$${walletNet.toFixed(0)}`
      : `-$${Math.abs(walletNet).toFixed(0)}`;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#9F2779']} />}
    >
      {/* Clean Driver Card */}
      <View style={styles.profileCard}>
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.avatar} />
        ) : (
          <View style={styles.fallbackAvatar}>
            <Text style={styles.avatarInitials}>{getInitials(driverName)}</Text>
          </View>
        )}

        <Text style={styles.name}>{driverName}</Text>
        <Text style={styles.subText}>
          {driver?.code || 'Driver'}
          {driver?.phone ? ` • ${driver.phone}` : ''}
        </Text>

        <View style={styles.ratingPill}>
          <Ionicons name="star" size={14} color="#F59E0B" />
          <Text style={styles.ratingText}>{ratingScore} / 100 Driver Score</Text>
        </View>
      </View>

      {/* 3 Simple Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statVal}>{stats?.totalTrips || 0}</Text>
          <Text style={styles.statLbl}>Trips</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={styles.statVal}>{stats?.totalKm || 0}</Text>
          <Text style={styles.statLbl}>KM Driven</Text>
        </View>
        <View style={styles.statDivider} />
        <TouchableOpacity style={styles.statBox} onPress={() => router.push('/screens/Wallet')}>
          <Text style={[styles.statVal, { color: '#16A34A' }]}>{walletDisplay}</Text>
          <Text style={styles.statLbl}>Wallet</Text>
        </TouchableOpacity>
      </View>

      {/* Clean Action List */}
      <View style={styles.menuCard}>
        <MenuRow
          icon="wallet-outline"
          iconBg="#ECFDF5"
          iconColor="#16A34A"
          title="My Wallet & Advances"
          subtitle="Trip cash advances & payouts"
          onPress={() => router.push('/screens/Wallet')}
        />
        <MenuRow
          icon="chatbubbles-outline"
          iconBg="#EEF2FF"
          iconColor="#4F46E5"
          title="Dispatch Chat"
          subtitle="Message Fleet Control"
          onPress={() => router.push('/screens/DispatchChat')}
        />
        <MenuRow
          icon="person-outline"
          iconBg="#FDF2F8"
          iconColor="#9F2779"
          title="Edit Profile & Photo"
          subtitle="Phone, photo & emergency contact"
          onPress={() => router.push('/screens/ProfileEdit')}
        />
        <MenuRow
          icon="log-out-outline"
          iconBg="#FEE2E2"
          iconColor="#DC2626"
          title="Sign Out"
          titleColor="#DC2626"
          onPress={handleLogout}
          isLast
        />
      </View>

      {/* Compact License & Vehicle Summary */}
      <View style={styles.infoStrip}>
        <View style={styles.infoItem}>
          <MaterialCommunityIcons name="card-account-details-outline" size={16} color="#64748B" />
          <Text style={styles.infoText}>
            License: {driver?.licenseNo || 'N/A'}
            {driver?.licenseExpiry ? ` (Exp ${formatShortDate(driver.licenseExpiry)})` : ''}
          </Text>
        </View>
        {vehicle?.plateNumber && (
          <View style={styles.infoItem}>
            <MaterialCommunityIcons name="truck-outline" size={16} color="#64748B" />
            <Text style={styles.infoText}>Assigned Vehicle: {vehicle.plateNumber}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const MenuRow = ({ icon, iconBg, iconColor, title, subtitle, titleColor, onPress, isLast }) => (
  <TouchableOpacity style={[styles.menuRow, isLast && styles.lastRow]} onPress={onPress}>
    <View style={[styles.menuIcon, { backgroundColor: iconBg }]}>
      <Ionicons name={icon} size={20} color={iconColor} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={[styles.menuTitle, titleColor ? { color: titleColor } : null]}>{title}</Text>
      {subtitle ? <Text style={styles.menuSub}>{subtitle}</Text> : null}
    </View>
    <Feather name="chevron-right" size={20} color="#94A3B8" />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F8' },
  content: { padding: 16, paddingBottom: 40 },

  profileCard: {
    backgroundColor: '#1E293B',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    marginBottom: 14,
    elevation: 3,
  },
  avatar: { width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: '#FFFFFF', marginBottom: 10 },
  fallbackAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#9F2779',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    marginBottom: 10,
  },
  avatarInitials: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  subText: { fontSize: 13, color: '#CBD5E1', marginTop: 3 },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    marginTop: 12,
  },
  ratingText: { color: '#FEF3C7', fontSize: 12, fontWeight: '700' },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  statLbl: { fontSize: 12, color: '#64748B', marginTop: 2, fontWeight: '600' },
  statDivider: { width: 1, height: 32, backgroundColor: '#E2E8F0' },

  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  lastRow: { borderBottomWidth: 0 },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  menuSub: { fontSize: 12, color: '#64748B', marginTop: 1 },

  infoStrip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 12, color: '#475569', fontWeight: '600' },
});
