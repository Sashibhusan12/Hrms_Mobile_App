/**
 * Adds Firebase (phone push when the app is closed) to the Android build when google-services.json
 * is in the project folder. Without the file the app builds as before and push stays off.
 * Get the file: Firebase console → Project settings → Your apps → Android app "com.staffique.app".
 */
const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  const file = path.join(__dirname, "google-services.json");
  if (!fs.existsSync(file)) return config;
  return { ...config, android: { ...config.android, googleServicesFile: "./google-services.json" } };
};
