/**
 * "Is this a real person, not a photo?" — a quick challenge between two camera shots.
 *
 * Shot 1: the person looks straight. Shot 2: they smile or turn their head, as asked.
 * - A printed photo or a picture on a screen cannot smile, so the mouth does not get wider.
 * - Tilting a flat picture squeezes it evenly, so the nose stays at the same place between the
 *   eyes; a real head turn moves it.
 * Both shots must also be the same face (face signatures close together).
 * This stops the common trick of holding up a photo. The server still matches the face.
 */

export const CHALLENGES = {
  smile: { icon: "happy-outline", title: "Smile", hint: "Give a big smile for the camera" },
  left: { icon: "arrow-back", title: "Turn your head left", hint: "Slowly turn a little to your left" },
  right: { icon: "arrow-forward", title: "Turn your head right", hint: "Slowly turn a little to your right" },
};

/** A random challenge, so a recorded clip cannot know what comes next. */
export const pickChallenge = () => {
  const keys = Object.keys(CHALLENGES);
  return keys[Math.floor(Math.random() * keys.length)];
};

const YAW_STRAIGHT = 0.17; // shot 1: nose within this distance from the middle of the eyes
const YAW_MOVE = 0.09; // shot 2: nose moved at least this much for a head turn
const SMILE_GROW = 1.1; // shot 2: mouth at least 10% wider for a smile
const SAME_FACE = 0.6; // face signatures closer than this = the same person

const distance = (a, b) => {
  if (!a || !b || a.length !== b.length) return 99;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
};

/** Shot 1 check: "" when fine, else a message for the person. */
export function checkStraight(first) {
  const m = first?.metrics;
  if (!m) return "";
  if (Math.abs(m.yaw - 0.5) > YAW_STRAIGHT) return "Look straight at the camera, then try again.";
  if (m.eyes < 0.15) return "Keep your eyes open and look at the camera.";
  return "";
}

/**
 * Shot 2 check against shot 1.
 * → { ok: true } | { ok: false, retry: boolean, message }
 * `retry` = the person may simply not have moved yet: take another shot.
 */
export function checkChallenge(challenge, first, second) {
  const a = first?.metrics, b = second?.metrics;
  if (!a || !b) return { ok: true }; // an old face page without numbers: the server check still runs
  if (distance(first.descriptor, second.descriptor) > SAME_FACE)
    return { ok: false, retry: false, message: "The face changed between the two photos. Please try again with only you in view." };
  if (challenge === "smile") {
    return b.mouth / (a.mouth || 1) >= SMILE_GROW ? { ok: true } : { ok: false, retry: true, message: "We couldn't see a smile." };
  }
  return Math.abs(b.yaw - a.yaw) >= YAW_MOVE ? { ok: true } : { ok: false, retry: true, message: "We couldn't see your head turn." };
}

export const NOT_LIVE = "We couldn't confirm a live face. A photo or a screen can't be used — please use your own face and follow the instruction.";
