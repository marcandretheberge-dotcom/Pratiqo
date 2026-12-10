import type { ExpoConfig, ConfigContext } from "expo/config";

const configure = ({ config }: ConfigContext): ExpoConfig => {
  if (["offline-review","italian-review","courses-review"].includes(process.env.EAS_BUILD_PROFILE??"")) {
    // EAS can read the manifest before public build variables are populated.
    // This profile's Metro entry has no online client. Reject contradictory
    // values even during that early read; none are needed to initialize it.
    const expected = {
      EXPO_PUBLIC_OFFLINE_REVIEW: "1", EXPO_PUBLIC_WEB_ORIGIN: "https://mobile-review.invalid",
      EXPO_PUBLIC_NATIVE_MODE: "isolated", EXPO_PUBLIC_SUPABASE_URL: "disabled-in-isolated-preview",
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "disabled-in-isolated-preview",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "disabled-in-isolated-preview",
    };
    for (const [name, value] of Object.entries(expected)) {
      if (process.env[name] && process.env[name] !== value) throw new Error("Unexpected offline build setting: " + name);
    }
  }
  if (process.env.EAS_BUILD_PROFILE === "preview") {
    const origin = new URL(process.env.EXPO_PUBLIC_WEB_ORIGIN ?? "");
    if (process.env.EXPO_PUBLIC_NATIVE_MODE !== "isolated" ||
      origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" ||
      origin.search || origin.hash || ["pratiqo.ca", "www.pratiqo.ca"].includes(origin.hostname)) {
      throw new Error("Preview requires an explicit isolated HTTPS origin; production is refused.");
    }
    if ([process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY].some(value => value?.trim() && value !== "disabled-in-isolated-preview")) {
      throw new Error("Preview uses gateway-local Auth only; remove bundled Supabase configuration.");
    }
  }
  const onlineProduction = process.env.EXPO_PUBLIC_NATIVE_MODE === "production" || ["production", "testflight"].includes(process.env.EAS_BUILD_PROFILE ?? "");
  return ({
  ...config,
  name: "Pratiqo",
  slug: "pratiqo-mobile",
  owner: "markitos2222s-organization",
  extra: {
    ...config.extra,
    eas: { projectId: "b52003f2-c064-4aba-a272-2b949b62751e" },
  },
  version: "1.0.0",
  orientation: "portrait",
  scheme: "pratiqo",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon-ios.png",
  ios: {
    bundleIdentifier: "ca.pratiqo.app",
    supportsTablet: false,
    usesAppleSignIn: onlineProduction,
    ...(onlineProduction ? { associatedDomains: ["applinks:www.pratiqo.ca"] } : {}),
    privacyManifests: {
      NSPrivacyCollectedDataTypes: onlineProduction ? [
        "NSPrivacyCollectedDataTypeEmailAddress",
        "NSPrivacyCollectedDataTypeUserID",
      ].map(type => ({
        NSPrivacyCollectedDataType: type,
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
      })) : [],
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp",
          NSPrivacyAccessedAPITypeReasons: ["C617.1"],
        },
      ],
    },
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: "ca.pratiqo.app",
    intentFilters: onlineProduction ? [{
      action: "VIEW", autoVerify: true, category: ["BROWSABLE", "DEFAULT"],
      data: [
        { scheme: "https", host: "www.pratiqo.ca", path: "/yo" },
        { scheme: "https", host: "www.pratiqo.ca", pathPrefix: "/yo/langues/" },
        { scheme: "https", host: "www.pratiqo.ca", path: "/trouver-un-prof" },
        { scheme: "https", host: "www.pratiqo.ca", pathPrefix: "/professeurs/" },
      ],
    }] : [],
    adaptiveIcon: {
      foregroundImage: "../../public/icons/icon-512.png",
      backgroundColor: "#ffffff",
    },
  },
  plugins: [
    onlineProduction ? "expo-apple-authentication" : "./src/withIsolatedEntitlements.cjs",
    "expo-system-ui",
    ["expo-web-browser", { experimentalLauncherActivity: false }],
    [
      "expo-splash-screen",
      {
        backgroundColor: "#FAFCFB",
        dark: { backgroundColor: "#101C18" },
        image: "../../public/icons/icon-512.png",
        imageWidth: 180,
      },
    ],
  ],
  });
};
export default configure;
