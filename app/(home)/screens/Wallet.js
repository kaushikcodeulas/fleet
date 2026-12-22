import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { fetchDriverWallet } from '../../../services/fleetApi';
import { formatShortDate } from '../../../utils/config';

export default function DriverWalletScreen() {
  const isFocused = useIsFocused();
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState(null);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchDriverWallet();
      setWallet(data);
    } catch {
      // ignore error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) loadWallet();
  }, [isFocused, loadWallet]);

  const s = wallet?.summary || {};
  const ledger = wallet?.ledger || [];
  const net = Number(s.unsettledNetBalance || 0);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadWallet} colors={['#9F2779']} />}
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <MaterialCommunityIcons name="wallet" size={28} color="#34D399" />
          <Text style={styles.heroBadge}>NaraCoo Finance GL Synced</Text>
        </View>
        <Text style={styles.balanceLabel}>
          {net >= 0 ? 'Unsettled Net Payout (Due to You)' : 'Unused Trip Advance (Refundable)'}
        </Text>
        <Text style={styles.balanceVal}>
          {net >= 0 ? `+$${net.toFixed(2)}` : `-$${Math.abs(net).toFixed(2)}`}
        </Text>

        <View style={styles.miniStats}>
          <View style={styles.miniCol}>
            <Text style={styles.miniLbl}>Advances</Text>
            <Text style={styles.miniVal}>${Number(s.totalAdvances || 0).toFixed(2)}</Text>
          </View>
          <View style={styles.miniDivider} />
          <View style={styles.miniCol}>
            <Text style={styles.miniLbl}>Allowances</Text>
            <Text style={styles.miniVal}>${Number(s.totalAllowances || 0).toFixed(2)}</Text>
          </View>
          <View style={styles.miniDivider} />
          <View style={styles.miniCol}>
            <Text style={styles.miniLbl}>Expenses</Text>
            <Text style={styles.miniVal}>${Number(s.totalLoggedExpenses || 0).toFixed(2)}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Trip Settlement Ledger</Text>

      {loading && !wallet ? (
        <ActivityIndicator size="large" color="#9F2779" style={{ marginTop: 30 }} />
      ) : ledger.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="receipt-outline" size={32} color="#94A3B8" />
          <Text style={styles.emptyText}>No trip advances or allowances recorded yet.</Text>
        </View>
      ) : (
        ledger.map((row) => {
          const isSettled = row.settlementStatus === 'SETTLED';
          return (
            <View key={row.tripId} style={styles.card}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.tripNo}>{row.tripNo}</Text>
                  <Text style={styles.route} numberOfLines={1}>
                    {row.origin} → {row.destination}
                  </Text>
                </View>
                <View style={[styles.pill, isSettled ? styles.pillSettled : styles.pillPending]}>
                  <Text style={[styles.pillText, isSettled ? styles.pillSettledText : styles.pillPendingText]}>
                    {row.settlementStatus}
                  </Text>
                </View>
              </View>

              <View style={styles.grid}>
                <Cell label="Advance" value={`$${row.driverAdvance.toFixed(2)}`} />
                <Cell label="Allowance" value={`$${row.driverAllowance.toFixed(2)}`} />
                <Cell label="Expenses" value={`$${row.loggedExpenses.toFixed(2)}`} />
                <Cell
                  label="Net Balance"
                  value={`${row.netSettlement >= 0 ? '+' : '-'}$${Math.abs(row.netSettlement).toFixed(2)}`}
                  highlight={row.netSettlement >= 0 ? '#16A34A' : '#DC2626'}
                />
              </View>

              <Text style={styles.dateLine}>
                {isSettled ? `Settled on ${formatShortDate(row.settledAt)}` : `Trip ${row.tripStatus} • ${formatShortDate(row.createdAt)}`}
              </Text>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const Cell = ({ label, value, highlight }) => (
  <View style={styles.cell}>
    <Text style={styles.cellLbl}>{label}</Text>
    <Text style={[styles.cellVal, highlight && { color: highlight }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 16 },
  heroCard: { backgroundColor: '#0F172A', borderRadius: 20, padding: 18, marginBottom: 16, elevation: 4 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  heroBadge: { color: '#34D399', fontSize: 11, fontWeight: '700', backgroundColor: 'rgba(52,211,153,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  balanceLabel: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  balanceVal: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', marginTop: 4, marginBottom: 14 },
  miniStats: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 12, padding: 10 },
  miniCol: { flex: 1, alignItems: 'center' },
  miniLbl: { color: '#94A3B8', fontSize: 10 },
  miniVal: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', marginTop: 2 },
  miniDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.12)' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 30, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  emptyText: { fontSize: 13, color: '#64748B', marginTop: 8 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  tripNo: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  route: { fontSize: 12, color: '#64748B', marginTop: 2, maxWidth: 210 },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  pillSettled: { backgroundColor: '#DCFCE7' },
  pillPending: { backgroundColor: '#FEF3C7' },
  pillText: { fontSize: 10, fontWeight: '800' },
  pillSettledText: { color: '#15803D' },
  pillPendingText: { color: '#B45309' },
  grid: { flexDirection: 'row', backgroundColor: '#F8FAFC', borderRadius: 10, padding: 8, justifyContent: 'space-between' },
  cell: { flex: 1, alignItems: 'center' },
  cellLbl: { fontSize: 10, color: '#64748B' },
  cellVal: { fontSize: 12, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  dateLine: { fontSize: 11, color: '#94A3B8', marginTop: 8 },
});
