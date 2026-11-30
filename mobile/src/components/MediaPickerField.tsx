import React from 'react';
import { Alert, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { colors } from '../theme/tokens';
import { PickedMediaFile } from '../utils/multipart';

interface MediaPickerFieldProps {
  label: string;
  value: PickedMediaFile | null;
  onChange: (file: PickedMediaFile | null) => void;
  allowPdf?: boolean;
  helperText?: string;
}

export default function MediaPickerField({
  label,
  value,
  onChange,
  allowPdf = false,
  helperText,
}: MediaPickerFieldProps) {
  const handleCamera = async () => {
    if (Platform.OS === 'web') {
      await handleGallery();
      return;
    }
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Camera permission is required to capture a photo.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      onChange({
        uri: a.uri,
        name: a.fileName || `photo-${Date.now()}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
        webFile: (a as any).file,
      });
    }
  };

  const handleGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted && Platform.OS !== 'web') {
      Alert.alert('Permission needed', 'Photo library permission is required.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      onChange({
        uri: a.uri,
        name: a.fileName || `image-${Date.now()}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
        webFile: (a as any).file,
      });
    }
  };

  const handleDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: allowPdf ? ['image/*', 'application/pdf'] : ['image/*'],
      copyToCacheDirectory: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const d = res.assets[0];
      onChange({
        uri: d.uri,
        name: d.name || `document-${Date.now()}`,
        mimeType: d.mimeType || 'application/pdf',
        size: d.size,
        webFile: (d as any).file,
      });
    }
  };

  const isImage = value?.mimeType?.startsWith('image/');

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.btnRow}>
        {Platform.OS !== 'web' && (
          <TouchableOpacity onPress={handleCamera} style={styles.pickBtn}>
            <Text style={styles.pickBtnText}>📷 Camera</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={handleGallery} style={styles.pickBtn}>
          <Text style={styles.pickBtnText}>🖼️ Gallery</Text>
        </TouchableOpacity>
        {allowPdf && (
          <TouchableOpacity onPress={handleDocument} style={styles.pickBtn}>
            <Text style={styles.pickBtnText}>📄 File / PDF</Text>
          </TouchableOpacity>
        )}
      </View>

      {helperText && !value ? <Text style={styles.helper}>{helperText}</Text> : null}

      {value ? (
        <View style={styles.previewBox}>
          {isImage ? (
            <Image source={{ uri: value.uri }} style={styles.previewImg} resizeMode="cover" />
          ) : (
            <View style={styles.docChip}>
              <Text style={{ fontSize: 18 }}>📄</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {value.name}
            </Text>
            <Text style={styles.fileType}>{value.mimeType}</Text>
          </View>
          <TouchableOpacity onPress={() => onChange(null)} style={styles.removeBtn}>
            <Text style={styles.removeText}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '600', color: colors.text2, marginBottom: 6 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.bgHover,
    borderWidth: 1,
    borderColor: colors.border2,
  },
  pickBtnText: { color: colors.text1, fontSize: 12.5, fontWeight: '600' },
  helper: { color: colors.text3, fontSize: 11.5, marginTop: 6 },
  previewBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewImg: { width: 52, height: 52, borderRadius: 8, backgroundColor: colors.bgBase },
  docChip: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.indigoDim ?? 'rgba(99,102,241,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileName: { color: colors.text1, fontSize: 13, fontWeight: '600' },
  fileType: { color: colors.text3, fontSize: 11, marginTop: 2 },
  removeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.redDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: colors.redSoft, fontSize: 13, fontWeight: '700' },
});

