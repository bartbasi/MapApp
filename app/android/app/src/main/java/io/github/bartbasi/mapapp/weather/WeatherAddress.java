// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.weather;

import java.util.regex.Pattern;

/**
 * The addresses the weather request may go to: the two kinds the wind
 * forecast uses on the National Weather Service's host, and nothing else
 * (DECISIONS D13). The same rule as checkWeatherUrl() in
 * src/platform/weather.ts, checked again here, so the plugin can never be
 * used as a general way out of the phone. Plain Java, tested on the laptop.
 */
final class WeatherAddress {

    static final String ORIGIN = "https://api.weather.gov";
    /** A place given to exactly two decimals of a degree (a place that was not rounded is never sent), or a forecast office with a grid cell. */
    private static final Pattern PATH = Pattern.compile("/(points/-?\\d{1,2}\\.\\d{2},-?\\d{1,3}\\.\\d{2}|gridpoints/[A-Z]{3,4}/\\d{1,4},\\d{1,4})");

    private WeatherAddress() {}

    static boolean allowed(String url) {
        if (url == null || !url.startsWith(ORIGIN + "/")) return false;
        String path = url.substring(ORIGIN.length());
        return PATH.matcher(path).matches();
    }
}
