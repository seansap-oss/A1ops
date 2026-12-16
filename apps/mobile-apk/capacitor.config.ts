import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.a1ops.field",
  appName: "A1Ops Field",
  webDir: "../web/dist",
  server: {
    androidScheme: "https",
  },
  plugins: {
    Geolocation: {
      // Paired with server-side /api/apk/handshake GPS compliance check
    },
  },
};

export default config;
