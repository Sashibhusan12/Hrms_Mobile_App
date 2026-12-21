/**
 * Packs the face library and its models for the in-app face check page (face-web/).
 * The models become a JS file, so the page needs no file downloads on the phone.
 * Source: the web app's own copies, so web and app measure faces the same way.
 * Run: node scripts/build-face-assets.js [path to HrSystem_Repo]
 */
const fs = require("fs");
const path = require("path");

const web = path.resolve(process.argv[2] || path.join(__dirname, "..", "..", "HrSystem_Repo"));
const out = path.join(__dirname, "..", "face-web");
const models = path.join(web, "public", "models", "face");
const lib = path.join(web, "node_modules", "@vladmandic", "face-api", "dist", "face-api.js");

if (!fs.existsSync(lib) || !fs.existsSync(models)) {
  console.error("Face library or models not found under " + web);
  process.exit(1);
}
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(lib, path.join(out, "face-api.js"));

const packed = {};
for (const name of ["tiny_face_detector_model", "face_landmark_68_model", "face_recognition_model"]) {
  const manifest = JSON.parse(fs.readFileSync(path.join(models, `${name}-weights_manifest.json`), "utf8"));
  const specs = manifest.flatMap((group) => group.weights);
  const data = Buffer.concat(manifest.flatMap((group) => group.paths).map((p) => fs.readFileSync(path.join(models, p))));
  packed[name] = { specs, data: data.toString("base64") };
}
fs.writeFileSync(path.join(out, "models.js"), "window.FACE_MODELS = " + JSON.stringify(packed) + ";\n");
console.log("face-web ready:", fs.readdirSync(out).map((f) => `${f} ${Math.round(fs.statSync(path.join(out, f)).size / 1024)} KB`).join(", "));
