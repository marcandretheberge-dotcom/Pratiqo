import metro from "expo/metro-config";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url));
const config = metro.getDefaultConfig(dir);
if (["offline-review","italian-review","courses-review"].includes(process.env.EAS_BUILD_PROFILE)) {
  const previous = config.resolver.resolveRequest;
  const course = path.join(dir, "src/offline/italian/prepared/index.js");
  const withOthers=process.env.EAS_BUILD_PROFILE==="courses-review";
  const extra=path.join(dir,"src/offline/courses/prepared/index.js");
  if(withOthers&&!fs.existsSync(extra))throw Error("Prepare all seven additional courses before signing");
  const withItalian = withOthers||process.env.EAS_BUILD_PROFILE === "italian-review";
  if (withItalian && !fs.existsSync(course)) throw new Error("Prepare the Italian course with tools/italian-device/build.ts before signing the Italian review.");
  if (!config.resolver.assetExts.includes("db")) config.resolver.assetExts.push("db");
  config.resolver.resolveRequest = (context, name, platform) => {
    if(withOthers && name==="./otherCourses" && path.resolve(context.originModulePath)===path.join(dir,"src/offline/italian/storage.ts"))return {type:"sourceFile",filePath:extra};
    if (withItalian && name === "./catalog" && path.resolve(context.originModulePath) === path.join(dir, "src/offline/italian/storage.ts")) {
      return {type:"sourceFile",filePath:course};
    }
    if (name === "./App" && path.resolve(context.originModulePath) === path.join(dir, "index.js")) {
      return { type: "sourceFile", filePath: path.join(dir, "OfflineApp.tsx") };
    }
    return (previous ?? context.resolveRequest)(context, name, platform);
  };
}
export default config;
