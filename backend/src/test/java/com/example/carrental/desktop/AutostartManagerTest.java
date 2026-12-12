package com.example.carrental.desktop;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Linux autostart round-trip against a temporary user.home. */
class AutostartManagerTest {

    private String origHome;
    private Path tempHome;

    @BeforeEach
    void setUp() throws Exception {
        Assumptions.assumeTrue(System.getProperty("os.name", "").toLowerCase().contains("linux"));
        origHome = System.getProperty("user.home");
        tempHome = Files.createTempDirectory("car-rental-autostart-test");
        System.setProperty("user.home", tempHome.toString());
    }

    @AfterEach
    void tearDown() {
        if (origHome != null) System.setProperty("user.home", origHome);
    }

    @Test
    void enableWritesDesktopFileAndDisableRemovesIt() throws Exception {
        assertFalse(AutostartManager.isEnabled());

        assertTrue(AutostartManager.setEnabled(true));
        assertTrue(AutostartManager.isEnabled());
        Path file = tempHome.resolve(".config/autostart/car-rental.desktop");
        assertTrue(Files.exists(file));
        String content = Files.readString(file);
        assertTrue(content.contains("[Desktop Entry]"));
        assertTrue(content.contains("Name=Car Rental Desktop"));
        assertTrue(content.contains("X-GNOME-Autostart-enabled=true"));

        assertTrue(AutostartManager.setEnabled(false));
        assertFalse(AutostartManager.isEnabled());
        assertFalse(Files.exists(file));
    }
}
