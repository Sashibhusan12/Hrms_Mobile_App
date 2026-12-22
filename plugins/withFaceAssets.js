/** Copies face-web/ into the Android app's assets, so the face check page loads from the phone itself. */
const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

module.exports = function withFaceAssets(config) {
  return withDangerousMod(config, ["android", async (cfg) => {
    const from = path.join(cfg.modRequest.projectRoot, "face-web");
    const to = path.join(cfg.modRequest.platformProjectRoot, "app", "src", "main", "assets", "face");
    if (!fs.existsSync(path.join(from, "models.js"))) throw new Error("Run: node scripts/build-face-assets.js");
    fs.mkdirSync(to, { recursive: true });
    for (const f of fs.readdirSync(from)) fs.copyFileSync(path.join(from, f), path.join(to, f));
    return cfg;
  }]);
};
