import * as Location from "expo-location";
import { attendanceApi } from "../../../lib/attendanceApi";

/** Settings from my/today. A missing value means the old behaviour (required). */
export const punchRules = (today) => {
  const st = today?.settings || {};
  return {
    faceRequired: st.faceRequired !== false,
    locationRequired: st.locationRequired !== false,
    multipleSessions: st.multipleSessions !== false,
    fence: today?.geoFence || null,
  };
};

/**
 * The phone's position, or null. It blocks (throws) only when the company needs the location
 * and the branch has an office area; otherwise a problem just means we send no location.
 */
export async function findPosition(today) {
  const { locationRequired, fence } = punchRules(today);
  const strict = locationRequired && !!fence;
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") throw new Error("Location permission is off. Allow location for Staffique in the phone's settings, then try again.");
    if (!(await Location.hasServicesEnabledAsync())) throw new Error("Location (GPS) is off. Turn it on and try again.");
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
  } catch (e) {
    if (strict) throw new Error(e?.message || "Your location could not be found. Try again near a window or outdoors.");
    return null;
  }
}

/** Sends the check-in or check-out (client "app" is added by the API helper). */
export const sendPunch = (kind, body = {}) => (kind === "out" ? attendanceApi.checkOut(body) : attendanceApi.checkIn(body));
