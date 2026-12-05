// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.weather;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.Test;

/** The same addresses as src/platform/weather.test.ts. */
public class WeatherAddressTest {

    @Test
    public void takesTheTwoKindsOfAddressTheForecastUses() {
        assertTrue(WeatherAddress.allowed("https://api.weather.gov/points/40.12,-88.24"));
        assertTrue(WeatherAddress.allowed("https://api.weather.gov/points/-33.50,151.25"));
        assertTrue(WeatherAddress.allowed("https://api.weather.gov/gridpoints/ILX/96,72"));
    }

    @Test
    public void refusesEveryOtherAddress() {
        String[] bad = {
            null,
            "",
            "http://api.weather.gov/points/40.12,-88.24",
            "https://api.weather.gov.evil.example/points/1,2",
            "https://api.weather.gov@evil.example/points/1,2",
            "https://evil.example/points/40.12,-88.24",
            "https://api.weather.gov/alerts/active",
            "https://api.weather.gov/points/../alerts",
            "https://api.weather.gov/points/40.12,-88.24?x=1",
            "https://api.weather.gov/points/40.12,-88.24#x",
            "https://api.weather.gov/points/",
            "https://api.weather.gov/points/" + "1".repeat(90),
            "https://api.weather.gov/points/40.12,-88.24 ",
            "https://api.weather.gov/points/40.12,-88.24\n",
            "https://api.weather.gov/points/40.116498,-88.243401",
            "https://api.weather.gov/points/40.1,-88.2",
            "https://api.weather.gov/points/40.12,-88.24/forecast",
            "https://api.weather.gov/gridpoints/ILX/96,72/forecast",
            "https://api.weather.gov/gridpoints/ilx/96,72",
            "https://api.weather.gov/gridpoints/ILX/96",
        };
        for (String url : bad) assertFalse(String.valueOf(url), WeatherAddress.allowed(url));
    }

    @Test
    public void readsABodyAsTextAndAnOverlongOneAsNothing() throws IOException {
        assertEquals("{\"a\":\"é\"}", WeatherPlugin.read(new ByteArrayInputStream("{\"a\":\"é\"}".getBytes(StandardCharsets.UTF_8))));
        assertEquals("", WeatherPlugin.read(new ByteArrayInputStream(new byte[WeatherPlugin.MAX_BYTES + 1])));
        assertEquals("", WeatherPlugin.read(new ByteArrayInputStream(new byte[0])));
    }
}
