import metro from "expo/metro-config";
import path from "node:path";
import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url));
const config = metro.getDefaultConfig(dir);
if (process.env.EAS_BUILD_PROFILE === "offline-review") {
  const previous = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    if (name === "./App" && path.resolve(context.originModulePath) === path.join(dir, "index.js")) {
      return { type: "sourceFile", filePath: path.join(dir, "OfflineApp.tsx") };
    }
    return (previous ?? context.resolveRequest)(context, name, platform);
  };
}
export default config;
