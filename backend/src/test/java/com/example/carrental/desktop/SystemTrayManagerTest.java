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
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Pure-logic tests for the tray backends. The D-Bus wire behaviour itself is
 * exercised manually against a private session bus with a fake
 * StatusNotifierWatcher (see packaging notes); here we only pin down menu
 * construction, event dispatch and the "never throw / never claim an
 * invisible tray" contract of {@link SystemTrayManager#init()}.
 */
class SystemTrayManagerTest {

    private final List<String> navigations = new ArrayList<>();
    private final AtomicBoolean opened = new AtomicBoolean();
    private final AtomicBoolean exited = new AtomicBoolean();

    private SystemTrayManager.TrayMenuEntry[] entries() {
        return SystemTrayManager.menuEntries(
                () -> opened.set(true),
                () -> exited.set(true),
                navigations::add).toArray(new SystemTrayManager.TrayMenuEntry[0]);
    }

    @Test
    void menuEntriesMirrorTheAdvertisedTrayMenu() {
        var entries = SystemTrayManager.menuEntries(() -> { }, () -> { }, r -> { });
        assertEquals(12, entries.size());
        assertEquals("Open Application", entries.get(0).label());
        assertEquals("Dashboard", entries.get(1).label());
        assertEquals("Available Vehicles", entries.get(4).label());
        assertEquals("Settings", entries.get(8).label());
        assertNull(entries.get(10).label(), "index 10 is the separator");
        assertEquals("Exit Application", entries.get(11).label());
    }

    @Test
    void menuObjectLayoutAndEventDispatch() {
        var menu = new StatusNotifierTray.MenuObject(List.of(entries()));

        var layout = menu.GetLayout(new UInt32(0), new UInt32(4294967295L), List.of());
        var root = layout.second.get(0);
        assertEquals(0, root.id.intValue());
        assertEquals(12, root.children.size());
        assertEquals("Open Application", labelOf(root.children.get(0)));
        assertEquals("separator", root.children.get(10).properties.get("type").getValue());
        assertEquals("Exit Application", labelOf(root.children.get(11)));

        // id 2 = Dashboard, id 12 = Exit Application, unknown id is ignored.
        menu.Event(new UInt32(2), "clicked", new Variant<>(0), new UInt32(1));
        assertEquals(List.of("/dashboard"), navigations);
        menu.Event(new UInt32(12), "clicked", new Variant<>(0), new UInt32(1));
        assertTrue(exited.get());
        menu.Event(new UInt32(99), "clicked", new Variant<>(0), new UInt32(1));
        menu.Event(new UInt32(1), "mouse_entered", new Variant<>(0), new UInt32(1));
        assertFalse(opened.get(), "non-clicked events and unknown ids do nothing");

        var group = menu.GetGroupProperties(List.of(new UInt32(1), new UInt32(99)), List.of("label"));
        assertEquals(1, group.size());
        assertFalse(menu.AboutToShow(new UInt32(0)));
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
        // degrade gracefully instead of throwing or claiming an invisible tray.
        var tray = new SystemTrayManager(() -> { }, () -> { }, r -> { });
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
