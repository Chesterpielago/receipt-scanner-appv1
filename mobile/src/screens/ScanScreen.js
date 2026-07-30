import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import api, { endpoints } from '../api/api';

export default function ScanScreen({ navigation }) {
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);

  const pickFromCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Camera access is required to capture receipts.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      allowsEditing: true,
    });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const pickFromGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Photo library access is required to upload receipts.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: true,
    });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const processReceipt = async () => {
    if (!imageUri) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('image', {
        uri: imageUri,
        name: 'receipt.jpg',
        type: 'image/jpeg',
      });

      const { data } = await api.post(endpoints.scan, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      navigation.navigate('ReceiptDetail', { extracted: data, isNew: true });
      setImageUri(null);
    } catch (err) {
      console.error(err);
      Alert.alert(
        'Processing failed',
        err.response?.data?.error || 'Could not process the receipt image. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Scan a Receipt</Text>
      <Text style={styles.subtitle}>
        Capture with your camera or upload an existing photo. We'll extract the store, date,
        and total (incl. 12% VAT) automatically.
      </Text>

      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />
      ) : (
        <View style={styles.placeholder}>
          <Text style={{ fontSize: 40 }}>🧾</Text>
          <Text style={styles.placeholderText}>No image selected</Text>
        </View>
      )}

      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.actionBtn} onPress={pickFromCamera}>
          <Text style={styles.actionBtnText}>📷 Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={pickFromGallery}>
          <Text style={styles.actionBtnText}>🖼️ Upload</Text>
        </TouchableOpacity>
      </View>

      {imageUri && (
        <TouchableOpacity
          style={[styles.processBtn, loading && styles.processBtnDisabled]}
          onPress={processReceipt}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.processBtnText}>Extract Receipt Data</Text>
          )}
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 60 },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 6, color: '#1A1A1A' },
  subtitle: { fontSize: 13, color: '#777', marginBottom: 20, lineHeight: 18 },
  placeholder: {
    height: 260,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    marginBottom: 20,
  },
  placeholderText: { color: '#AAA', marginTop: 8 },
  preview: { height: 320, borderRadius: 16, marginBottom: 20, backgroundColor: '#000' },
  buttonRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  actionBtn: {
    flex: 1,
    backgroundColor: '#F0F2FF',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: '#4A55E8' },
  processBtn: {
    backgroundColor: '#4A55E8',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  processBtnDisabled: { opacity: 0.6 },
  processBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
