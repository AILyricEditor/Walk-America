import * as Location from 'expo-location';
import { Linking } from 'react-native';

function toPermissionResult({ status, canAskAgain }) {
  return { status, canAskAgain };
}

/** Current foreground location permission without triggering a prompt. */
export async function getLocationPermissionStatus() {
  return toPermissionResult(await Location.getForegroundPermissionsAsync());
}

/** Shows the system location prompt when the OS still allows asking. */
export async function requestLocationPermission() {
  return toPermissionResult(await Location.requestForegroundPermissionsAsync());
}

/** Opens this app's system settings page so permission can be changed. */
export async function openLocationSettings() {
  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}

export async function getCurrentLocation() {
  const { status } = await requestLocationPermission();

  if (status !== 'granted') {
    throw new Error('denied');
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  return {
    longitude: position.coords.longitude,
    latitude: position.coords.latitude,
  };
}
