package com.example.carrental.desktop;

import org.freedesktop.dbus.types.UInt32;
import org.freedesktop.dbus.types.Variant;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Pure-logic tests for the tray backends. The D-Bus wire behaviour itself is
 * exercised manually against a private session bus with a fake
 * StatusNotifierWatcher (see packaging notes); here we only pin down menu
 * construction (hotel-ops shape), event dispatch and the "never throw"
 * contract of {@link SystemTrayManager#init()}.
 */
class SystemTrayManagerTest {

    private final List<String> navigations = new ArrayList<>();
    private final AtomicBoolean opened = new AtomicBoolean();
    private final AtomicBoolean exited = new AtomicBoolean();
    private final AtomicBoolean settingsOpened = new AtomicBoolean();

    private List<SystemTrayManager.TrayMenuEntry> entries() {
        return SystemTrayManager.menuEntries(
                () -> opened.set(true),
                () -> exited.set(true),
                navigations::add,
                () -> settingsOpened.set(true),
                () -> "Running");
    }

    @Test
    void menuEntriesMirrorHotelOpsTrayMenu() {
        var entries = entries();
        assertEquals(18, entries.size());
        // Disabled title + separator (hotel-ops order).
        assertEquals("Car Rental Desktop", entries.get(0).effectiveLabel());
        assertFalse(entries.get(0).enabled(), "title item is disabled");
        assertTrue(entries.get(1).separator());
        assertEquals("Open Application", entries.get(2).effectiveLabel());
        assertEquals("Dashboard", entries.get(3).effectiveLabel());
        assertEquals("Available Vehicles", entries.get(6).effectiveLabel());
        assertTrue(entries.get(10).separator());
        // Dynamic server-status item.
        assertTrue(entries.get(11).statusItem());
        assertEquals("Server Status: Running", entries.get(11).effectiveLabel());
        assertTrue(entries.get(12).separator());
        // Settings opens the native settings window, not a web route.
        assertEquals("Settings", entries.get(13).effectiveLabel());
        entries.get(13).action().run();
        assertTrue(settingsOpened.get());
        // Autostart checkbox (hotel-ops).
        assertEquals("Start at System Startup", entries.get(15).effectiveLabel());
        assertTrue(entries.get(15).checked() != null && entries.get(15).toggleAction() != null);
        assertEquals("Exit Application", entries.get(17).effectiveLabel());
    }

    @Test
    void menuObjectLayoutAndEventDispatch() {
        var menu = new StatusNotifierTray.MenuObject(entries());

        var layout = menu.GetLayout(new UInt32(0), new UInt32(4294967295L), List.of());
        var root = layout.second.get(0);
        assertEquals(0, root.id.intValue());
        assertEquals(18, root.children.size());
        assertEquals("Car Rental Desktop", labelOf(root.children.get(0)));
        assertEquals(false, root.children.get(0).properties.get("enabled").getValue());
        assertEquals("Open Application", labelOf(root.children.get(2)));
        assertEquals("separator", root.children.get(10).properties.get("type").getValue());
        assertEquals("Server Status: Running", labelOf(root.children.get(11)));
        assertEquals("Exit Application", labelOf(root.children.get(17)));
        // Autostart checkbox carries libdbusmenu toggle properties.
        var autostartProps = root.children.get(15).properties;
        assertEquals("checkbox", autostartProps.get("toggle-type").getValue());

        // 1-based ids: 4 = Dashboard, 14 = Settings, 18 = Exit Application.
        menu.Event(new UInt32(4), "clicked", new Variant<>(0), new UInt32(1));
        assertEquals(List.of("/dashboard"), navigations);
        menu.Event(new UInt32(14), "clicked", new Variant<>(0), new UInt32(1));
        assertTrue(settingsOpened.get());
        menu.Event(new UInt32(18), "clicked", new Variant<>(0), new UInt32(1));
        assertTrue(exited.get());
        menu.Event(new UInt32(99), "clicked", new Variant<>(0), new UInt32(1));
        menu.Event(new UInt32(3), "mouse_entered", new Variant<>(0), new UInt32(1));
        assertFalse(opened.get(), "non-clicked events and unknown ids do nothing");

        var group = menu.GetGroupProperties(List.of(new UInt32(1), new UInt32(99)), List.of("label"));
        assertEquals(1, group.size());
        assertFalse(menu.AboutToShow(new UInt32(0)));
    }

    @Test
    void menuObjectCheckboxEventTogglesConsumerWithFlippedState() {
        AtomicBoolean state = new AtomicBoolean(false);
        AtomicReference<Boolean> toggledTo = new AtomicReference<>();
        var entry = SystemTrayManager.TrayMenuEntry.checkbox(
                "Start at System Startup", state::get, v -> { state.set(v); toggledTo.set(v); });
        var menu = new StatusNotifierTray.MenuObject(List.of(entry));

        menu.Event(new UInt32(1), "clicked", new Variant<>(0), new UInt32(1));
        assertEquals(Boolean.TRUE, toggledTo.get());
        assertTrue(state.get());

        var props = menu.GetLayout(new UInt32(0), new UInt32(1), List.of())
                .second.get(0).children.get(0).properties;
        assertEquals(1, props.get("toggle-state").getValue());
    }

    @Test
    void itemObjectExposesSniPropertiesAndActivateOpensWindow() {
        var pixmap = new StatusNotifierTray.Pixmap(48, 48, new byte[16]);
        var item = new StatusNotifierTray.ItemObject(() -> opened.set(true), List.of(pixmap));

        assertEquals("Active", item.getStatus());
        assertEquals("car-rental-desktop", item.getId());
        assertEquals("Car Rental Desktop", item.getTitle());
        assertEquals(StatusNotifierTray.MENU_PATH, item.getMenu());
        assertEquals(List.of(pixmap), item.getIconPixmap());
        assertEquals(pixmap, item.getToolTip().iconPixmap.get(0));

        item.Activate(10, 20);
        assertTrue(opened.get());
    }

    @Test
    void trayIconResourceIsBundled() {
        assertNotNull(getClass().getResourceAsStream("/icons/car-rental.png"),
                "tray icon must be packaged as a classpath resource");
    }

    @Test
    void initNeverThrowsWithoutATrayHost() {
        // Whatever this machine offers (headless CI, XWayland without a tray
        // host, a session bus without a StatusNotifier watcher), init must
        // degrade gracefully instead of throwing.
        var tray = new SystemTrayManager(() -> { }, () -> { }, r -> { }, () -> { }, () -> "Running");
        boolean result = tray.init();
        if (result) {
            tray.remove();
            assertFalse(tray.isAvailable(), "remove() clears availability");
        }
    }

    private static Object labelOf(StatusNotifierTray.MenuItemMid item) {
        Variant<?> label = item.properties.get("label");
        return label == null ? null : label.getValue();
    }
}
