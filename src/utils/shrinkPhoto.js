// Repair device photos: shrink a picked / captured image before upload WITHOUT
// ever decoding it at full size.
//
// Why: with `quality < 1` expo-image-picker decodes the whole photo into one
// bitmap to re-compress it. A 50–200 MP phone photo is 200–800 MB of pixels,
// which exceeds a release APK's normal heap (Expo Go runs with a large heap, so
// it survived there) and the app is killed with an OutOfMemoryError.
// Callers now pick with `quality: 1` (the picker copies the file, no decode) and
// pass the asset through here: expo-image-manipulator downsamples WHILE decoding
// (maxWidth / maxHeight), so peak memory stays a few MB.
//
// Never throws: on any failure the original asset is returned unchanged.
import { Platform } from 'react-native';

const MAX_EDGE = 1920;

export default async function shrinkPhoto(asset, maxEdge = MAX_EDGE) {
  if (!asset?.uri || Platform.OS === 'web') return asset;
  if (asset.type === 'video' || /^video\//i.test(asset.mimeType || '')) return asset;
  let img = null;
  try {
    const { ImageManipulator, SaveFormat } = require('expo-image-manipulator');
    img = await ImageManipulator.manipulate(asset.uri, { maxWidth: maxEdge, maxHeight: maxEdge }).renderAsync();
    const out = await img.saveAsync({ compress: 0.8, format: SaveFormat?.JPEG || 'jpeg' });
    if (!out?.uri) return asset;
    const stem = String(asset.fileName || 'photo').replace(/\.[^.]+$/, '');
    return {
      ...asset,
      uri: out.uri,
      width: out.width,
      height: out.height,
      mimeType: 'image/jpeg',
      fileName: `${stem}.jpg`,
      fileSize: undefined, // the old size no longer applies; the shrunk file is small
    };
  } catch (e) {
    console.warn('[shrinkPhoto] kept original:', e?.message || e);
    return asset;
  } finally {
    try { img?.release?.(); } catch (_) { /* already released */ }
  }
}
