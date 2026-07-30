import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Image,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import api, { endpoints, CATEGORIES, imageUrl } from '../api/api';

const VAT_RATE = 0.12;

export default function ReceiptDetailScreen({ route, navigation }) {
  const { extracted, isNew } = route.params;

  const [storeName, setStoreName] = useState(extracted.storeName || '');
  const [date, setDate] = useState(new Date(extracted.date));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [totalAmount, setTotalAmount] = useState(String(extracted.totalAmount ?? '0'));
  const [category, setCategory] = useState(extracted.category || 'Others');
  const [saving, setSaving] = useState(false);

  // Recompute VAT breakdown live as the user edits the total
  const total = parseFloat(totalAmount) || 0;
  const vatableSales = +(total / (1 + VAT_RATE)).toFixed(2);
  const vatAmount = +(total - vatableSales).toFixed(2);

  const handleSave = async () => {
    if (!storeName.trim()) {
      Alert.alert('Missing store name', 'Please enter the store name.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        storeName: storeName.trim(),
        date: date.toISOString(),
        vatableSales,
        vatAmount,
        totalAmount: total,
        vatRate: VAT_RATE,
        category,
        rawText: extracted.rawText || '',
        imagePath: extracted.imagePath || null,
        manuallyEdited: true,
      };

      if (isNew) {
        await api.post(endpoints.receipts, payload);
      } else {
        await api.put(endpoints.receipt(extracted._id), payload);
      }

      Alert.alert('Saved', 'Receipt saved successfully.', [
        { text: 'OK', onPress: () => navigation.navigate('Home') },
      ]);
    } catch (err) {
      console.error(err);
      Alert.alert('Save failed', err.response?.data?.error || 'Could not save the receipt.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Review Receipt</Text>
      <Text style={styles.subtitle}>
        We auto-extracted these details — double-check and edit anything before saving.
      </Text>

      {extracted.imagePath && (
        <Image source={{ uri: imageUrl(extracted.imagePath) }} style={styles.thumb} />
      )}

      <Text style={styles.label}>Store Name</Text>
      <TextInput style={styles.input} value={storeName} onChangeText={setStoreName} />

      <Text style={styles.label}>Date</Text>
      <TouchableOpacity style={styles.input} onPress={() => setShowDatePicker(true)}>
        <Text>{date.toDateString()}</Text>
      </TouchableOpacity>
      {showDatePicker && (
        <DateTimePicker
          value={date}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowDatePicker(Platform.OS === 'ios');
            if (selectedDate) setDate(selectedDate);
          }}
        />
      )}

      <Text style={styles.label}>Total Amount (VAT-inclusive)</Text>
      <TextInput
        style={styles.input}
        value={totalAmount}
        onChangeText={setTotalAmount}
        keyboardType="decimal-pad"
      />

      <View style={styles.vatBox}>
        <View style={styles.vatRow}>
          <Text style={styles.vatLabel}>Vatable Sales</Text>
          <Text style={styles.vatValue}>₱{vatableSales.toFixed(2)}</Text>
        </View>
        <View style={styles.vatRow}>
          <Text style={styles.vatLabel}>VAT (12%)</Text>
          <Text style={styles.vatValue}>₱{vatAmount.toFixed(2)}</Text>
        </View>
        <View style={[styles.vatRow, { marginTop: 4 }]}>
          <Text style={[styles.vatLabel, { fontWeight: '700' }]}>Total</Text>
          <Text style={[styles.vatValue, { fontWeight: '700' }]}>₱{total.toFixed(2)}</Text>
        </View>
      </View>

      <Text style={styles.label}>Category</Text>
      <View style={styles.pickerWrapper}>
        <Picker selectedValue={category} onValueChange={setCategory}>
          {CATEGORIES.map((c) => (
            <Picker.Item key={c} label={c} value={c} />
          ))}
        </Picker>
      </View>

      <TouchableOpacity
        style={[styles.saveBtn, saving && { opacity: 0.6 }]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Receipt'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 60 },
  title: { fontSize: 24, fontWeight: '800', color: '#1A1A1A' },
  subtitle: { fontSize: 13, color: '#777', marginTop: 6, marginBottom: 16, lineHeight: 18 },
  thumb: { width: '100%', height: 180, borderRadius: 14, marginBottom: 16, backgroundColor: '#eee' },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginTop: 14, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    backgroundColor: '#fff',
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  vatBox: {
    backgroundColor: '#F7F8FF',
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
  },
  vatRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  vatLabel: { color: '#666', fontSize: 13 },
  vatValue: { color: '#1A1A1A', fontSize: 13 },
  saveBtn: {
    backgroundColor: '#4A55E8',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 28,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
