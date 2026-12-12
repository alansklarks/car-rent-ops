package com.example.carrental.desktop;

import java.util.prefs.Preferences;

/**
 * Desktop-only preferences (window geometry, tray behaviour, port).
 * Never business data. Mirrors hotel-ops' {@code DesktopSettings}.
 *
 * <p>Note: {@code minimizeToTray} and {@code theme} also exist as DB-backed
 * application settings (web Settings page). The desktop shell treats the
 * DB value as primary when the backend is up and falls back to these
 * preferences; the native settings window writes both so the two stay
 * in sync.
 */
public final class DesktopSettings {

    private static final Preferences PREFS = Preferences.userNodeForPackage(DesktopSettings.class);

    private DesktopSettings() {}

    public static int serverPort() { return PREFS.getInt("serverPort", 18080); }
    public static void serverPort(int v) { PREFS.putInt("serverPort", v); }

    public static boolean minimizeToTray() { return PREFS.getBoolean("minimizeToTray", true); }
    public static void minimizeToTray(boolean v) { PREFS.putBoolean("minimizeToTray", v); }

    public static boolean startMinimized() { return PREFS.getBoolean("startMinimized", false); }
    public static void startMinimized(boolean v) { PREFS.putBoolean("startMinimized", v); }

    public static boolean notificationsEnabled() { return PREFS.getBoolean("notifications", true); }
    public static void notificationsEnabled(boolean v) { PREFS.putBoolean("notifications", v); }

    public static String theme() { return PREFS.get("theme", "light"); }
    public static void theme(String v) { PREFS.put("theme", v == null ? "light" : v); }

    public static double windowWidth() { return PREFS.getDouble("windowWidth", 1280); }
    public static double windowHeight() { return PREFS.getDouble("windowHeight", 800); }
    public static double windowX() { return PREFS.getDouble("windowX", -1); }
    public static double windowY() { return PREFS.getDouble("windowY", -1); }

    public static void saveWindow(double x, double y, double w, double h) {
        PREFS.putDouble("windowX", x);
        PREFS.putDouble("windowY", y);
        PREFS.putDouble("windowWidth", Math.max(w, 1024));
        PREFS.putDouble("windowHeight", Math.max(h, 640));
    }
}
