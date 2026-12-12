package com.example.carrental.desktop;

import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Mirrors hotel-ops' SettingsWindowOpenerTest: the tray Settings
 * "Open logs/backup directory" actions must launch the platform file
 * manager via a detached opener process, prefer {@code gio open} on
 * Ubuntu/GNOME, and inherit a session-bus address derived from
 * XDG_RUNTIME_DIR when the launch env lacks one.
 */
class SettingsWindowOpenerTest {

    private static final Path DIR = Path.of("/data/car-rental-ops/logs");

    @Test
    void linuxPrefersGioThenXdgOpenThenNautilus() {
        assertEquals(java.util.List.of(
                        java.util.List.of("gio", "open", DIR.toString()),
                        java.util.List.of("xdg-open", DIR.toString()),
                        java.util.List.of("nautilus", DIR.toString())),
                SettingsWindow.openerCommands("Linux", DIR));
    }

    @Test
    void macosUsesOpen() {
        assertEquals(java.util.List.of(java.util.List.of("open", DIR.toString())),
                SettingsWindow.openerCommands("Mac OS X", DIR));
    }

    @Test
    void windowsUsesExplorer() {
        assertEquals(java.util.List.of(java.util.List.of("explorer.exe", DIR.toString())),
                SettingsWindow.openerCommands("Windows 11", DIR));
    }

    @Test
    void enrichSessionEnvDerivesBusAddressFromRuntimeDir() throws Exception {
        Path runtime = Files.createTempDirectory("xdg-runtime-test");
        Files.createFile(runtime.resolve("bus"));

        Map<String, String> env = new HashMap<>();
        env.put("XDG_RUNTIME_DIR", runtime.toString());
        SettingsWindow.enrichSessionEnv(env);

        assertEquals("unix:path=" + runtime.resolve("bus"), env.get("DBUS_SESSION_BUS_ADDRESS"));
    }

    @Test
    void enrichSessionEnvKeepsExistingBusAddress() throws Exception {
        Path runtime = Files.createTempDirectory("xdg-runtime-test");
        Files.createFile(runtime.resolve("bus"));

        Map<String, String> env = new HashMap<>();
        env.put("XDG_RUNTIME_DIR", runtime.toString());
        env.put("DBUS_SESSION_BUS_ADDRESS", "unix:path=/custom/bus");
        SettingsWindow.enrichSessionEnv(env);

        assertEquals("unix:path=/custom/bus", env.get("DBUS_SESSION_BUS_ADDRESS"));
    }
}
