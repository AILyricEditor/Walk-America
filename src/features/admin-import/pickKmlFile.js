import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

function pickWebKmlFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.kml,.kmz,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz,application/xml,text/xml';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.opacity = '0';
    document.body.appendChild(input);

    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(value);
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return finish(null);
      finish({ name: file.name, file });
    });

    // Cancel event (supported in modern browsers).
    input.addEventListener('cancel', () => finish(null));

    input.click();
  });
}

/**
 * Picks a .kml file (Google My Maps export) and reads it as text.
 * Returns null when the administrator cancels the picker.
 *
 * Web: uses a native file input with KML/KMZ filtering.
 * Android: copyToCacheDirectory gives a file:// uri expo-file-system reads.
 */
export async function pickKmlFile() {
  if (Platform.OS === 'web') {
    const picked = await pickWebKmlFile();
    if (!picked) return null;
    const name = picked.name ?? 'route.kml';
    if (!/.kml$/i.test(name)) {
      throw new Error(
        `"${name}" is not a KML file. Choose the .kml export from Google My Maps (KMZ is not supported yet).`
      );
    }
    const text = await picked.file.text();
    return { name, text };
  }

  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.google-earth.kml+xml',
      'application/vnd.google-earth.kmz',
      '.kml',
      '.kmz',
      'text/xml',
      'application/xml',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.length) {
    return null;
  }

  const asset = result.assets[0];
  const name = asset.name ?? 'route.kml';

  if (!/.kml$/i.test(name)) {
    throw new Error(
      `"${name}" is not a KML file. Choose the .kml export from Google My Maps (KMZ is not supported yet).`
    );
  }

  let text;
  if (asset.file && typeof asset.file.text === 'function') {
    text = await asset.file.text();
  } else {
    text = await new File(asset.uri).text();
  }

  return { name, text };
}
