import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import CategoryBadge from './CategoryBadge';
import { imageUrl } from '../api/api';

export default function ReceiptCard({ receipt, onPress }) {
  const dateStr = new Date(receipt.date).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      {receipt.imagePath ? (
        <Image source={{ uri: imageUrl(receipt.imagePath) }} style={styles.thumb} />
      ) : (
        <View style={[styles.thumb, styles.thumbPlaceholder]}>
          <Text style={{ fontSize: 20 }}>🧾</Text>
        </View>
      )}
      <View style={styles.info}>
        <Text style={styles.store} numberOfLines={1}>
          {receipt.storeName}
        </Text>
        <Text style={styles.date}>{dateStr}</Text>
        <CategoryBadge category={receipt.category} />
      </View>
      <View style={styles.amounts}>
        <Text style={styles.total}>₱{receipt.totalAmount.toFixed(2)}</Text>
        <Text style={styles.vat}>VAT ₱{receipt.vatAmount.toFixed(2)}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    marginRight: 12,
  },
  thumbPlaceholder: {
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: { flex: 1, gap: 4 },
  store: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
  date: { fontSize: 12, color: '#888' },
  amounts: { alignItems: 'flex-end' },
  total: { fontSize: 15, fontWeight: '700', color: '#1A1A1A' },
  vat: { fontSize: 11, color: '#999', marginTop: 2 },
});
