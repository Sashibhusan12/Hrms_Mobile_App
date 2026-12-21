// Builds the release APK and copies it to Staffique.apk in the project folder.
// Run "npm run prebuild" first so the android folder exists.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const android = path.join(root, "android");
if (!fs.existsSync(android)) {
  console.error('The android folder is missing. Run "npm run prebuild" first.');
  process.exit(1);
}

const env = { ...process.env };
const studioJava = "C:/Program Files/Android/Android Studio/jbr";
if (!env.JAVA_HOME && fs.existsSync(studioJava)) env.JAVA_HOME = studioJava;
if (!env.ANDROID_HOME && env.LOCALAPPDATA) env.ANDROID_HOME = path.join(env.LOCALAPPDATA, "Android", "Sdk");
// Keep Gradle's large download folder off a full C: drive when D: exists.
if (!env.GRADLE_USER_HOME && fs.existsSync("D:/")) env.GRADLE_USER_HOME = "D:/Sashibhusan/.gradle";
// On this network Java times out over IPv6, so use IPv4.
const ipv4 = "-Djava.net.preferIPv4Stack=true";
// JAVA_TOOL_OPTIONS reaches every Java process, including the Gradle daemon.
env.JAVA_TOOL_OPTIONS = [env.JAVA_TOOL_OPTIONS, ipv4].filter(Boolean).join(" ");
env.GRADLE_OPTS = [env.GRADLE_OPTS, ipv4, "-Dorg.gradle.internal.http.connectionTimeout=120000", "-Dorg.gradle.internal.http.socketTimeout=120000"]
  .filter(Boolean).join(" ");
if (env.JAVA_HOME) env.PATH = path.join(env.JAVA_HOME, "bin") + path.delimiter + env.PATH;

const gradlew = path.join(android, process.platform === "win32" ? "gradlew.bat" : "gradlew");
const args = ["assembleRelease", "-PreactNativeArchitectures=arm64-v8a"];
const run = spawnSync(gradlew, args, { cwd: android, env, stdio: "inherit", shell: process.platform === "win32" });
if (run.status !== 0) process.exit(run.status || 1);

const apk = path.join(android, "app", "build", "outputs", "apk", "release", "app-release.apk");
fs.copyFileSync(apk, path.join(root, "Staffique.apk"));
console.log("APK ready:", path.join(root, "Staffique.apk"));
