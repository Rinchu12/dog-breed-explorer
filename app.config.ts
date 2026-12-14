import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Typed Expo app config (replaces the static app.json).
 * Native behaviour is configured here and through config plugins; the `ios/` and
 * `android/` folders are generated (Continuous Native Generation) and not committed.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "dog-breed-explorer",
  slug: "dog-breed-explorer",
  owner: "rinchuvermas-team",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "dogbreedexplorer",
  userInterfaceStyle: "automatic",
  ios: {
    icon: "./assets/expo.icon",
  },
  android: {
    adaptiveIcon: {
      backgroundColor: "#E6F4FE",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    package: "com.anonymous.dogbreedexplorer",
  },
  web: {
    output: "single",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#208AEF",
        image: "./assets/images/splash-icon.png",
        imageWidth: 76,
      },
    ],
    "expo-sqlite",
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    ...config.extra,
    eas: {
      projectId: "54cd0935-5413-47d1-8938-9fa341f93990",
    },
  },
});
