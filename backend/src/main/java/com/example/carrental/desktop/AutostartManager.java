package com.example.carrental.desktop;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;

/**
 * Best-effort "start at system startup" per OS. Failures are non-fatal:
 * the app must keep working when autostart registration is unavailable.
 * Mirrors hotel-ops' {@code AutostartManager}.
 */
public final class AutostartManager {

    private AutostartManager() {}

    public static boolean isEnabled() {
        return Files.exists(autostartFile());
    }

    public static boolean setEnabled(boolean enabled) {
        try {
            Path file = autostartFile();
            if (enabled) {
                Files.createDirectories(file.getParent());
                Files.writeString(file, autostartContent());
            } else {
                Files.deleteIfExists(file);
            }
            return isEnabled() == enabled;
        } catch (Exception e) {
            return false;
        }
    }

    static Path autostartFile() {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        String home = System.getProperty("user.home", ".");
        if (os.contains("win")) {
            String appData = System.getenv("APPDATA");
            Path base = appData == null ? Paths.get(home, "AppData", "Roaming") : Paths.get(appData);
            return base.resolve(Paths.get("Microsoft", "Windows", "Start Menu", "Programs", "Startup", "CarRental.bat"));
        }
        if (os.contains("mac")) {
            return Paths.get(home, "Library", "LaunchAgents", "com.car-rental.desktop.plist");
        }
        return Paths.get(home, ".config", "autostart", "car-rental.desktop");
    }

    static String autostartContent() throws IOException {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        String exe = executablePath();
        if (os.contains("win")) {
            return "@echo off\r\nstart \"\" \"" + exe + "\"\r\n";
        }
        if (os.contains("mac")) {
            return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                    + "<plist version=\"1.0\"><dict><key>Label</key><string>com.car-rental.desktop</string>"
                    + "<key>ProgramArguments</key><array><string>" + exe + "</string></array>"
                    + "<key>RunAtLoad</key><true/></dict></plist>\n";
        }
        return "[Desktop Entry]\nType=Application\nName=Car Rental Desktop\n"
                + "Exec=\"" + exe + "\"\nX-GNOME-Autostart-enabled=true\n";
    }

    static String executablePath() {
        // java.home/../bin/java with the desktop main class is the packed-app fallback;
        // jpackage installs register their own launcher name in production builds.
        String javaBin = Paths.get(System.getProperty("java.home", "."), "bin", "java").toString();
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        if (os.contains("win")) javaBin += ".exe";
        String appPath = System.getProperty("jpackage.app-path");
        if (appPath != null && !appPath.isBlank()) return appPath;
        return javaBin + " -jar car-rental-desktop.jar";
    }
}
