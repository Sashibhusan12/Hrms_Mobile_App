// Windows allows only 260 characters in a file path. The C++ build of some libraries
// makes longer paths, so ask CMake to shorten the names of its build files.
const { withAppBuildGradle } = require("expo/config-plugins");

module.exports = function withShortCmakePaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    const line = 'externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" } }';
    if (!cfg.modResults.contents.includes("CMAKE_OBJECT_PATH_MAX")) {
      cfg.modResults.contents = cfg.modResults.contents.replace(/defaultConfig \{\n/, (m) => `${m}        ${line}\n`);
    }
    return cfg;
  });
};
