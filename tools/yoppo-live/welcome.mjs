// The still Yoppo of the welcome questions: the approved resting pose, at the size and place of his moving version
// (VIEW in components/yo/onboarding/YoppoStage.tsx, which is 1.2 times wider). Run: node tools/yoppo-live/welcome.mjs
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const VIEW = [88, 0, 1005];
const file = path => fileURLToPath(new URL(path, import.meta.url));

await sharp(file("poses/idle.webp"))
  .extract({ left: VIEW[0], top: VIEW[1], width: VIEW[2], height: VIEW[2] })
  .resize(640, 640)
  .webp({ quality: 88, alphaQuality: 95, effort: 6 })
  .toFile(file("../../public/companion/travel/journal/yoppo-idle.webp"));
