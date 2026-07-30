import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api, { endpoints } from '../api/api';
import ReceiptCard from '../components/ReceiptCard';
import { useAuth } from '../context/AuthContext';

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const [receipts, setReceipts] = useState([]);
  const [summary, setSummary] = useState({ today: { total: 0, count: 0 }, month: { total: 0, count: 0 } });
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [receiptsRes, summaryRes] = await Promise.all([
        api.get(endpoints.receipts, { params: { limit: 20 } }),
        api.get(endpoints.dashboardSummary),
      ]);
      setReceipts(receiptsRes.data.receipts);
      setSummary(summaryRes.data);
    } catch (err) {
      console.error('Failed to load home data:', err.message);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Hi, {user?.name?.split(' ')[0] || 'there'} 👋</Text>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Today</Text>
          <Text style={styles.summaryValue}>₱{summary.today.total.toFixed(2)}</Text>
          <Text style={styles.summaryCount}>{summary.today.count} receipt(s)</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>This Month</Text>
          <Text style={styles.summaryValue}>₱{summary.month.total.toFixed(2)}</Text>
          <Text style={styles.summaryCount}>{summary.month.count} receipt(s)</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.scanBtn} onPress={() => navigation.navigate('Scan')}>
        <Text style={styles.scanBtnText}>＋ Scan New Receipt</Text>
      </TouchableOpacity>

      <FlatList
        data={receipts}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No receipts yet. Scan your first one!</Text>
        }
        renderItem={({ item }) => (
          <ReceiptCard
            receipt={item}
            onPress={() =>
              navigation.navigate('ReceiptDetail', { extracted: item, isNew: false })
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F5FA', padding: 20 },
  header: { fontSize: 26, fontWeight: '800', color: '#1A1A1A', marginBottom: 16 },
  summaryRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
  },
  summaryLabel: { fontSize: 12, color: '#888', marginBottom: 4 },
  summaryValue: { fontSize: 20, fontWeight: '800', color: '#4A55E8' },
  summaryCount: { fontSize: 11, color: '#AAA', marginTop: 2 },
  scanBtn: {
    backgroundColor: '#4A55E8',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  scanBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  emptyText: { textAlign: 'center', color: '#999', marginTop: 40 },
});
