package com.example.carrental.desktop;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Mirrors hotel-ops' DesktopSettingsTest; restores originals afterwards. */
class DesktopSettingsTest {

    private int origPort;
    private boolean origMinimize;
    private boolean origStartMinimized;
    private boolean origNotifications;
    private String origTheme;

    @BeforeEach
    void snapshot() {
        origPort = DesktopSettings.serverPort();
        origMinimize = DesktopSettings.minimizeToTray();
        origStartMinimized = DesktopSettings.startMinimized();
        origNotifications = DesktopSettings.notificationsEnabled();
        origTheme = DesktopSettings.theme();
    }

    @AfterEach
    void restore() {
        DesktopSettings.serverPort(origPort);
        DesktopSettings.minimizeToTray(origMinimize);
        DesktopSettings.startMinimized(origStartMinimized);
        DesktopSettings.notificationsEnabled(origNotifications);
        DesktopSettings.theme(origTheme);
    }

    @Test
    void preferencesPersistAcrossReads() {
        DesktopSettings.serverPort(18081);
        DesktopSettings.minimizeToTray(false);
        DesktopSettings.startMinimized(true);
        DesktopSettings.notificationsEnabled(false);
        DesktopSettings.theme("dark");
        DesktopSettings.saveWindow(11, 22, 1100, 700);

        assertEquals(18081, DesktopSettings.serverPort());
        assertFalse(DesktopSettings.minimizeToTray());
        assertTrue(DesktopSettings.startMinimized());
        assertFalse(DesktopSettings.notificationsEnabled());
        assertEquals("dark", DesktopSettings.theme());
        assertEquals(1100, DesktopSettings.windowWidth());
        assertEquals(700, DesktopSettings.windowHeight());
        assertEquals(11, DesktopSettings.windowX());
    }
}
