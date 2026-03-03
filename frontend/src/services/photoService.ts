import * as ImagePicker from 'expo-image-picker';
import { Platform, Alert } from 'react-native';

export interface PhotoResult {
  uri: string;
  base64?: string;
  width: number;
  height: number;
}

/**
 * Request camera permissions
 */
export async function requestCameraPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return true;
  }

  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Permission Required',
      'Camera access is needed to take photos. Please enable it in your device settings.',
      [{ text: 'OK' }]
    );
    return false;
  }
  return true;
}

/**
 * Request media library permissions
 */
export async function requestMediaLibraryPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return true;
  }

  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Permission Required',
      'Photo library access is needed to select photos. Please enable it in your device settings.',
      [{ text: 'OK' }]
    );
    return false;
  }
  return true;
}

/**
 * Take a photo with the camera
 */
export async function takePhoto(): Promise<PhotoResult | null> {
  const hasPermission = await requestCameraPermissions();
  if (!hasPermission) {
    return null;
  }

  try {
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      base64: asset.base64 ?? undefined,
      width: asset.width,
      height: asset.height,
    };
  } catch (error) {
    console.error('Error taking photo:', error);
    Alert.alert('Error', 'Failed to take photo. Please try again.');
    return null;
  }
}

/**
 * Pick a photo from the library
 */
export async function pickPhoto(): Promise<PhotoResult | null> {
  const hasPermission = await requestMediaLibraryPermissions();
  if (!hasPermission) {
    return null;
  }

  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      base64: asset.base64 ?? undefined,
      width: asset.width,
      height: asset.height,
    };
  } catch (error) {
    console.error('Error picking photo:', error);
    Alert.alert('Error', 'Failed to select photo. Please try again.');
    return null;
  }
}

/**
 * Show action sheet to choose between camera and library
 */
export async function showPhotoOptions(
  onTakePhoto: () => void,
  onPickPhoto: () => void
): Promise<void> {
  Alert.alert(
    'Add Photo',
    'Choose how you want to add a photo',
    [
      {
        text: 'Take Photo',
        onPress: onTakePhoto,
      },
      {
        text: 'Choose from Library',
        onPress: onPickPhoto,
      },
      {
        text: 'Cancel',
        style: 'cancel',
      },
    ],
    { cancelable: true }
  );
}

/**
 * Convert image to base64 data URL for storage/display
 */
export function getBase64DataUrl(base64: string, mimeType: string = 'image/jpeg'): string {
  return `data:${mimeType};base64,${base64}`;
}

export default {
  requestCameraPermissions,
  requestMediaLibraryPermissions,
  takePhoto,
  pickPhoto,
  showPhotoOptions,
  getBase64DataUrl,
};
