// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.bartbasi.mapapp',
  appName: 'MapApp',
  webDir: 'dist',
  // Capacitor's own logging prints every call between the web app and the
  // shell with its arguments: download addresses, and the text of a sketch
  // the user saves. None of that belongs in the phone's log.
  loggingBehavior: 'none',
  android: {
    // The web app is served from https://localhost inside the WebView.
    // Tile archives are read through /_tiles/ on that same origin (D5).
    allowMixedContent: false,
  },
};

export default config;
