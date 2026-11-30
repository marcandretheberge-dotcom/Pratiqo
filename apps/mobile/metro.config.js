const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");
const config = getDefaultConfig(__dirname);
if (process.env.EAS_BUILD_PROFILE === "offline-review") {
  const previous = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    if (name === "./App" && path.resolve(context.originModulePath) === path.join(__dirname, "index.js")) {
      return { type: "sourceFile", filePath: path.join(__dirname, "OfflineApp.tsx") };
    }
    return (previous ?? context.resolveRequest)(context, name, platform);
  };
}
module.exports = config;
