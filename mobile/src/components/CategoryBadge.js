import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const CATEGORY_COLORS = {
  Groceries: '#4CAF50',
  'Restaurant & Dining': '#FF9800',
  'Fuel & Transportation': '#2196F3',
  'Health & Pharmacy': '#E91E63',
  'Retail & Shopping': '#9C27B0',
  Utilities: '#607D8B',
  Entertainment: '#F44336',
  Others: '#9E9E9E',
};

export default function CategoryBadge({ category }) {
  const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.Others;
  return (
    <View style={[styles.badge, { backgroundColor: `${color}22`, borderColor: color }]}>
      <Text style={[styles.text, { color }]}>{category}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
