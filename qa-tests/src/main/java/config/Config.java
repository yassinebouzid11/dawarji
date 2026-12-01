package config;

import java.io.InputStream;
import java.util.Properties;

/**
 * Loads config.properties once and exposes typed getters.
 * Keeps URLs / credentials / flags out of the Java code.
 */
public class Config {

    private static final Properties props = new Properties();

    static {
        try (InputStream in = Config.class.getClassLoader()
                .getResourceAsStream("config.properties")) {
            if (in == null) {
                throw new RuntimeException("config.properties not found on the classpath");
            }
            props.load(in);
        } catch (Exception e) {
            throw new RuntimeException("Failed to load config.properties: " + e.getMessage(), e);
        }
    }

    public static String get(String key) {
        return props.getProperty(key);
    }

    public static boolean getBool(String key) {
        return Boolean.parseBoolean(props.getProperty(key, "false"));
    }

    public static String baseUrl()        { return get("base.url"); }
    public static boolean headless()       { return getBool("headless"); }
    public static String validEmail()      { return get("valid.email"); }
    public static String validPassword()   { return get("valid.password"); }
    public static String invalidEmail()    { return get("invalid.email"); }
    public static String invalidPassword() { return get("invalid.password"); }
}
