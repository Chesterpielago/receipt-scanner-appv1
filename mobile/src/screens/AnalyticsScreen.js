import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions, TouchableOpacity } from 'react-native';
import { BarChart, PieChart } from 'react-native-chart-kit';
import api, { endpoints } from '../api/api';

const screenWidth = Dimensions.get('window').width;

const PIE_COLORS = [
  '#4A55E8', '#4CAF50', '#FF9800', '#E91E63', '#9C27B0', '#607D8B', '#F44336', '#9E9E9E',
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function AnalyticsScreen({ route }) {
  const now = new Date();
  const [year, setYear] = useState(route.params?.year || now.getFullYear());
  const [month, setMonth] = useState(route.params?.month || now.getMonth() + 1);
  const [data, setData] = useState({ dailyBreakdown: [], categoryBreakdown: [], monthlyTotal: 0 });

  useEffect(() => {
    api
      .get(endpoints.dashboardMonthly, { params: { year, month } })
      .then((res) => setData(res.data))
      .catch((err) => console.error('Failed to load analytics:', err.message));
  }, [year, month]);

  const changeMonth = (delta) => {
    let newMonth = month + delta;
    let newYear = year;
    if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    } else if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    }
    setMonth(newMonth);
    setYear(newYear);
  };

  const barData = {
    labels: data.dailyBreakdown.map((d) => d.day.slice(-2)),
    datasets: [{ data: data.dailyBreakdown.length ? data.dailyBreakdown.map((d) => d.total) : [0] }],
  };

  const pieData = data.categoryBreakdown.map((c, i) => ({
    name: c.category,
    population: c.total,
    color: PIE_COLORS[i % PIE_COLORS.length],
    legendFontColor: '#555',
    legendFontSize: 12,
  }));

  const chartConfig = {
    backgroundGradientFrom: '#fff',
    backgroundGradientTo: '#fff',
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(74, 85, 232, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(60, 60, 60, ${opacity})`,
    barPercentage: 0.6,
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
      <Text style={styles.header}>Analytics</Text>

      <View style={styles.monthNav}>
        <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navBtn}>
          <Text style={styles.navBtnText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.monthLabel}>{MONTH_NAMES[month - 1]} {year}</Text>
        <TouchableOpacity onPress={() => changeMonth(1)} style={styles.navBtn}>
          <Text style={styles.navBtnText}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.totalText}>Total: ₱{data.monthlyTotal.toFixed(2)}</Text>

      <Text style={styles.sectionTitle}>Daily Spending Trend</Text>
      {data.dailyBreakdown.length > 0 ? (
        <BarChart
          data={barData}
          width={screenWidth - 40}
          height={220}
          chartConfig={chartConfig}
          fromZero
          yAxisLabel="₱"
          yAxisSuffix=""
          style={styles.chart}
        />
      ) : (
        <Text style={styles.emptyText}>No data for this month yet.</Text>
      )}

      <Text style={styles.sectionTitle}>Spending by Category</Text>
      {pieData.length > 0 ? (
        <PieChart
          data={pieData}
          width={screenWidth - 40}
          height={220}
          chartConfig={chartConfig}
          accessor="population"
          backgroundColor="transparent"
          paddingLeft="8"
          style={styles.chart}
        />
      ) : (
        <Text style={styles.emptyText}>No category data for this month yet.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F5FA' },
  header: { fontSize: 26, fontWeight: '800', color: '#1A1A1A', marginBottom: 16 },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 20,
  },
  navBtn: {
    backgroundColor: '#fff',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnText: { fontSize: 20, fontWeight: '700', color: '#4A55E8' },
  monthLabel: { fontSize: 16, fontWeight: '700', color: '#1A1A1A', minWidth: 140, textAlign: 'center' },
  totalText: { textAlign: 'center', color: '#4A55E8', fontWeight: '800', fontSize: 20, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1A1A1A', marginBottom: 10 },
  chart: { borderRadius: 16, marginBottom: 24 },
  emptyText: { textAlign: 'center', color: '#999', marginBottom: 24 },
});
