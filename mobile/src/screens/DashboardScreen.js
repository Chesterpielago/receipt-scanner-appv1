import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import api, { endpoints, BASE_URL } from '../api/api';
import ReceiptCard from '../components/ReceiptCard';

export default function DashboardScreen({ navigation }) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [daily, setDaily] = useState({ totals: { total: 0, vat: 0, vatableSales: 0 }, receipts: [], count: 0 });
  const [monthly, setMonthly] = useState({ monthlyTotal: 0, count: 0 });
  const [exporting, setExporting] = useState(false);

  const dateStr = selectedDate.toISOString().slice(0, 10);
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth() + 1;

  const loadData = async () => {
    try {
      const [dailyRes, monthlyRes] = await Promise.all([
        api.get(endpoints.dashboardDaily, { params: { date: dateStr } }),
        api.get(endpoints.dashboardMonthly, { params: { year, month } }),
      ]);
      setDaily(dailyRes.data);
      setMonthly(monthlyRes.data);
    } catch (err) {
      console.error('Failed to load dashboard:', err.message);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [selectedDate])
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const monthEnd = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

      const url = `${BASE_URL}${endpoints.exportExcel}?from=${monthStart}&to=${monthEnd}`;
      const fileUri = `${FileSystem.documentDirectory}receipts_${year}_${month}.xlsx`;

      const { uri } = await FileSystem.downloadAsync(url, fileUri);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          dialogTitle: 'Export Receipts to Excel',
        });
      } else {
        Alert.alert('Export complete', `File saved to: ${uri}`);
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Export failed', 'Could not export the Excel file. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
      <Text style={styles.header}>Dashboard</Text>

      {/* Monthly summary */}
      <View style={styles.monthCard}>
        <View>
          <Text style={styles.monthLabel}>
            {selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
          <Text style={styles.monthTotal}>₱{monthly.monthlyTotal?.toFixed(2) || '0.00'}</Text>
          <Text style={styles.monthCount}>{monthly.count || 0} receipts this month</Text>
        </View>
        <TouchableOpacity
          style={styles.exportBtn}
          onPress={handleExport}
          disabled={exporting}
        >
          {exporting ? (
            <ActivityIndicator color="#4A55E8" />
          ) : (
            <Text style={styles.exportBtnText}>📊 Export Excel</Text>
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.analyticsBtn}
        onPress={() => navigation.navigate('Analytics', { year, month })}
      >
        <Text style={styles.analyticsBtnText}>📈 View Graph Analytics</Text>
      </TouchableOpacity>

      {/* Day selector */}
      <Text style={styles.sectionTitle}>Daily Expenses</Text>
      <TouchableOpacity style={styles.dateSelector} onPress={() => setShowPicker(true)}>
        <Text style={styles.dateSelectorText}>{selectedDate.toDateString()}</Text>
        <Text style={{ color: '#4A55E8', fontWeight: '600' }}>Change</Text>
      </TouchableOpacity>
      {showPicker && (
        <DateTimePicker
          value={selectedDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, date) => {
            setShowPicker(Platform.OS === 'ios');
            if (date) setSelectedDate(date);
          }}
        />
      )}

      <View style={styles.dayTotalsBox}>
        <View style={styles.dayTotalsRow}>
          <Text style={styles.dayTotalsLabel}>Vatable Sales</Text>
          <Text style={styles.dayTotalsValue}>₱{daily.totals.vatableSales.toFixed(2)}</Text>
        </View>
        <View style={styles.dayTotalsRow}>
          <Text style={styles.dayTotalsLabel}>VAT (12%)</Text>
          <Text style={styles.dayTotalsValue}>₱{daily.totals.vat.toFixed(2)}</Text>
        </View>
        <View style={styles.dayTotalsRow}>
          <Text style={[styles.dayTotalsLabel, { fontWeight: '700' }]}>Total</Text>
          <Text style={[styles.dayTotalsValue, { fontWeight: '700' }]}>
            ₱{daily.totals.total.toFixed(2)}
          </Text>
        </View>
      </View>

      {daily.receipts.length === 0 ? (
        <Text style={styles.emptyText}>No receipts for this day.</Text>
      ) : (
        daily.receipts.map((r) => (
          <ReceiptCard
            key={r._id}
            receipt={r}
            onPress={() => navigation.navigate('ReceiptDetail', { extracted: r, isNew: false })}
          />
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F5FA' },
  header: { fontSize: 26, fontWeight: '800', color: '#1A1A1A', marginBottom: 16 },
  monthCard: {
    backgroundColor: '#4A55E8',
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  monthLabel: { color: '#DADEFF', fontSize: 13, fontWeight: '600' },
  monthTotal: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 4 },
  monthCount: { color: '#C7CCFA', fontSize: 12, marginTop: 4 },
  exportBtn: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  exportBtnText: { color: '#4A55E8', fontWeight: '700', fontSize: 12 },
  analyticsBtn: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 20,
  },
  analyticsBtnText: { color: '#4A55E8', fontWeight: '700', fontSize: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1A1A1A', marginBottom: 10 },
  dateSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  dateSelectorText: { fontWeight: '600', color: '#1A1A1A' },
  dayTotalsBox: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 16 },
  dayTotalsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  dayTotalsLabel: { color: '#666', fontSize: 13 },
  dayTotalsValue: { color: '#1A1A1A', fontSize: 13 },
  emptyText: { textAlign: 'center', color: '#999', marginTop: 20 },
});
