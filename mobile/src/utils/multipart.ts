import { Platform } from 'react-native';

export interface PickedMediaFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  webFile?: File;
}

export async function appendFileToFormData(
  formData: FormData,
  fieldName: string,
  file: PickedMediaFile,
): Promise<void> {
  if (Platform.OS === 'web') {
    if (file.webFile) {
      formData.append(fieldName, file.webFile, file.name);
      return;
    }
    const response = await fetch(file.uri);
    const blob = await response.blob();
    formData.append(fieldName, blob, file.name);
    return;
  }

  formData.append(fieldName, {
    uri: file.uri,
    name: file.name,
    type: file.mimeType || 'application/octet-stream',
  } as any);
}

