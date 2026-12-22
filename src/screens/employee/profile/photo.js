import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { PHOTO_MAX, profileApi } from "../../../lib/leaveProfileApi";

const MAX_SIDE = 800;

/**
 * Takes a photo with the camera or picks one from the gallery, lets the person crop it square,
 * then makes it exactly square (≤ 800 px, JPEG) and checks it is 2 MB or less.
 * → the file uri, or null when the person cancels. Throws an Error with a simple message.
 */
export async function pickSquarePhoto(source) {
  const perm = source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error(source === "camera" ? "Allow the camera in the phone settings to take a photo." : "Allow photos in the phone settings to choose a photo.");
  const options = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
  const r = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];

  // The crop box may still be a few pixels off square: cut the middle square, then make it smaller.
  // The real size is read from the decoded picture (the picker's numbers can ignore rotation).
  const loaded = await ImageManipulator.manipulate(a.uri).renderAsync();
  const w = loaded.width, h = loaded.height;
  const sq = Math.min(w, h);
  const side = Math.min(sq, MAX_SIDE);
  const image = await ImageManipulator.manipulate(loaded)
    .crop({ originX: Math.floor((w - sq) / 2), originY: Math.floor((h - sq) / 2), width: sq, height: sq })
    .resize({ width: side, height: side })
    .renderAsync();

  for (const compress of [0.85, 0.65, 0.45]) {
    const out = await image.saveAsync({ compress, format: SaveFormat.JPEG });
    let size = 0;
    try { size = new File(out.uri).size || 0; } catch { size = 0; }
    if (size <= PHOTO_MAX) return out.uri;
  }
  throw new Error("The photo can be up to 2 MB. Try another photo.");
}

/** Picks, squares and uploads. → { message, photoUrl } or null when cancelled. */
export async function changePhoto(source) {
  const uri = await pickSquarePhoto(source);
  if (!uri) return null;
  return profileApi.uploadPhoto(uri);
}
