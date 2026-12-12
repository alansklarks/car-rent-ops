package com.example.carrental.desktop;

import org.freedesktop.dbus.Struct;
import org.freedesktop.dbus.Tuple;
import org.freedesktop.dbus.annotations.DBusBoundProperty;
import org.freedesktop.dbus.annotations.Position;
import org.freedesktop.dbus.annotations.DBusInterfaceName;
import org.freedesktop.dbus.annotations.DBusProperty;
import org.freedesktop.dbus.connections.impl.DBusConnection;
import org.freedesktop.dbus.connections.impl.DBusConnectionBuilder;
import org.freedesktop.dbus.interfaces.DBusInterface;
import org.freedesktop.dbus.interfaces.Properties;
import org.freedesktop.dbus.types.UInt32;
import org.freedesktop.dbus.types.Variant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
/**
 * Linux system tray using the StatusNotifierItem protocol
 * ({@code org.kde.StatusNotifierItem} + {@code com.canonical.dbusmenu}),
 * the mechanism GNOME/Ubuntu and KDE actually display on Wayland.
 *
 * <p> {@code java.awt.SystemTray} only implements the legacy X11 XEmbed
 * protocol ({@code _NET_SYSTEM_TRAY}), which GNOME Shell removed: on a
 * modern Ubuntu/Wayland session {@code SystemTray.isSupported()} returns
 * true and {@code add()} succeeds, but no host ever shows the icon.
 * This class registers a StatusNotifierItem with the session-bus watcher
 * ({@code org.kde.StatusNotifierWatcher}, provided on Ubuntu by the
 * ubuntu-appindicators GNOME extension) instead.
 */
public final class StatusNotifierTray {

    private static final Logger log = LoggerFactory.getLogger(StatusNotifierTray.class);

    static final String WATCHER_NAME = "org.kde.StatusNotifierWatcher";
    static final String WATCHER_PATH = "/StatusNotifierWatcher";
    static final String ITEM_PATH = "/StatusNotifierItem";
    static final String MENU_PATH = "/StatusNotifierMenu1";
    static final String APP_ID = "car-rental-desktop";
    static final String APP_TITLE = "Car Rental Desktop";

    private final Runnable onOpen;
    private final List<SystemTrayManager.TrayMenuEntry> menuEntries;
    private final List<Pixmap> iconPixmap;

    private DBusConnection connection;
    private volatile boolean started;

    StatusNotifierTray(Runnable onOpen, List<SystemTrayManager.TrayMenuEntry> menuEntries,
                       List<Pixmap> iconPixmap) {
        this.onOpen = onOpen;
        this.menuEntries = List.copyOf(menuEntries);
        this.iconPixmap = List.copyOf(iconPixmap);
    }

    /**
     * Session-bus address resolution. dbus-java's default only consults
     * DBUS_SESSION_BUS_ADDRESS and a legacy ~/.dbus/session-bus file; the
     * standard systemd location $XDG_RUNTIME_DIR/bus is added here so
     * launching from a tty (no exported DBUS_SESSION_BUS_ADDRESS) works too.
     */
    static String resolveSessionBusAddress() {
        String address = System.getenv("DBUS_SESSION_BUS_ADDRESS");
        if (address != null && !address.isBlank()) return address;
        String xdgRuntimeDir = System.getenv("XDG_RUNTIME_DIR");
        if (xdgRuntimeDir != null && !xdgRuntimeDir.isBlank()) {
            java.nio.file.Path busSocket = java.nio.file.Path.of(xdgRuntimeDir, "bus");
            // Existence is enough here; a stale socket file simply fails to connect in start().
            if (java.nio.file.Files.exists(busSocket) && !java.nio.file.Files.isDirectory(busSocket)) {
                return "unix:path=" + busSocket;
            }
        }
        return null;
    }

    /** Connects to the session bus and registers the item. Returns false (without throwing) when no StatusNotifier host is available. */
    synchronized boolean start() {
        if (started) return true;
        try {
            String address = resolveSessionBusAddress();
            // NOTE: forSessionBus(String) takes a machine-id *file*, not an
            // address; forAddress(String) is the explicit-address entry point.
            connection = address != null
                    ? DBusConnectionBuilder.forAddress(address).build()
                    : DBusConnectionBuilder.forSessionBus().build();
            if (!isStatusNotifierHostRegistered()) {
                log.info("No StatusNotifier host on the session bus (org.kde.StatusNotifierWatcher); "
                        + "the tray icon would not be shown. Is the Ubuntu AppIndicators extension enabled?");
                disconnectQuietly();
                return false;
            }
            connection.exportObject(MENU_PATH, new MenuObject(menuEntries));
            connection.exportObject(ITEM_PATH, new ItemObject(onOpen, iconPixmap));
            Watcher watcher = connection.getRemoteObject(WATCHER_NAME, WATCHER_PATH, Watcher.class, false);
            watcher.RegisterStatusNotifierItem(connection.getUniqueName() + ITEM_PATH);
            started = true;
            log.info("System tray initialised (StatusNotifierItem)");
            return true;
        } catch (Throwable t) {
            log.warn("StatusNotifier tray init failed: {}", t.getMessage());
            disconnectQuietly();
            return false;
        }
    }

    boolean isStarted() {
        return started;
    }

    /** Best-effort desktop notification via org.freedesktop.Notifications; never blocks the caller. */
    void displayMessage(String title, String message) {
        DBusConnection conn = connection;
        if (!started || conn == null) return;
        try {
            Notifications notifications = conn.getRemoteObject(
                    "org.freedesktop.Notifications", "/org/freedesktop/Notifications", Notifications.class, false);
            conn.callMethodAsync(notifications, "Notify", APP_TITLE, new UInt32(0), "", title, message,
                    new ArrayList<>(), new HashMap<>(), -1);
        } catch (Throwable t) {
            log.debug("StatusNotifier displayMessage failed: {}", t.getMessage());
        }
    }

    synchronized void close() {
        started = false;
        disconnectQuietly();
    }

    private boolean isStatusNotifierHostRegistered() throws Exception {
        Properties props = connection.getRemoteObject(WATCHER_NAME, WATCHER_PATH, Properties.class, false);
        Object value = props.Get(WATCHER_NAME, "IsStatusNotifierHostRegistered");
        if (value instanceof Variant<?> variant) {
            value = variant.getValue();
        }
        return Boolean.TRUE.equals(value);
    }

    private void disconnectQuietly() {
        try {
            if (connection != null) connection.disconnect();
        } catch (Throwable ignored) {
            // already gone
        } finally {
            connection = null;
        }
    }

    // ------------------------------------------------------------------
    // D-Bus interfaces
    // ------------------------------------------------------------------

    @DBusInterfaceName(WATCHER_NAME)
    public interface Watcher extends DBusInterface {
        void RegisterStatusNotifierItem(String service);

        void RegisterStatusNotifierHost(String service);
    }

    @DBusInterfaceName("org.freedesktop.Notifications")
    public interface Notifications extends DBusInterface {
        UInt32 Notify(String appName, UInt32 replacesId, String appIcon, String summary, String body,
                      List<String> actions, Map<String, Variant<?>> hints, Integer expireTimeout);
    }

    @DBusInterfaceName("org.kde.StatusNotifierItem")
    public interface StatusNotifierItem extends DBusInterface {
        void Activate(Integer x, Integer y);

        void SecondaryActivate(Integer x, Integer y);

        void ContextMenu(Integer x, Integer y);

        void Scroll(Integer delta, String orientation);

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getCategory();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getId();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getTitle();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getStatus();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        Integer getWindowId();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getIconName();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        List<Pixmap> getIconPixmap();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getOverlayIconName();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        List<Pixmap> getOverlayIconPixmap();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getAttentionIconName();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        List<Pixmap> getAttentionIconPixmap();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getAttentionMovieName();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        ToolTip getToolTip();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getMenu();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        Boolean getItemIsMenu();
    }

    @DBusInterfaceName("com.canonical.dbusmenu")
    public interface DBusMenu extends DBusInterface {
        Tuple2<UInt32, List<MenuItem>> GetLayout(UInt32 id, UInt32 recursionLimit, List<String> propertiesToAll);

        Map<UInt32, Map<String, Variant<?>>> GetGroupProperties(List<UInt32> ids, List<String> properties);

        boolean AboutToShow(UInt32 id);

        void Event(UInt32 id, String eventId, Variant<?> data, UInt32 timestamp);

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        UInt32 getVersion();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getTextDirection();

        @DBusBoundProperty(access = DBusProperty.Access.READ)
        String getStatus();
    }

    // ------------------------------------------------------------------
    // D-Bus structs
    // ------------------------------------------------------------------

    /** SNI pixmap: (width i, height i, ARGB bytes ay). */
    public static final class Pixmap extends Struct {
        @Position(0) public final Integer width;
        @Position(1) public final Integer height;
        @Position(2) public final byte[] data;

        public Pixmap(Integer width, Integer height, byte[] data) {
            this.width = width;
            this.height = height;
            this.data = data;
        }
    }

    /** SNI ToolTip: (title s, icon pixmap a(iiay), body s). */
    public static final class ToolTip extends Struct {
        @Position(0) public final String title;
        @Position(1) public final List<Pixmap> iconPixmap;
        @Position(2) public final String body;

        public ToolTip(String title, List<Pixmap> iconPixmap, String body) {
            this.title = title;
            this.iconPixmap = iconPixmap;
            this.body = body;
        }
    }

    /**
     * Generic two-value return tuple. dbus-java derives the reply signature
     * from the parameterized type, so multi-value returns must be declared
     * this way (a plain Tuple subclass fails at reply-marshalling time).
     */
    public static final class Tuple2<A, B> extends Tuple {
        @Position(0) public final A first;
        @Position(1) public final B second;

        public Tuple2(A first, B second) {
            this.first = first;
            this.second = second;
        }
    }

    // The DBusMenu layout type is recursive (an item contains items), which
    // dbus-java's signature computation cannot express. The menu used here is
    // exactly two levels deep (root + entries, entries have no children), so
    // the cycle is broken with finite-depth structs: only the two instantiated
    // levels carry values, deeper levels appear in the signature only and
    // their (always empty) children arrays terminate the type.

    public static final class MenuItem extends Struct {
        @Position(0) public final UInt32 id;
        @Position(1) public final Map<String, Variant<?>> properties;
        @Position(2) public final List<MenuItemMid> children;

        public MenuItem(UInt32 id, Map<String, Variant<?>> properties, List<MenuItemMid> children) {
            this.id = id;
            this.properties = properties;
            this.children = children;
        }
    }

    public static final class MenuItemMid extends Struct {
        @Position(0) public final UInt32 id;
        @Position(1) public final Map<String, Variant<?>> properties;
        @Position(2) public final List<MenuItemLeaf> children;

        public MenuItemMid(UInt32 id, Map<String, Variant<?>> properties, List<MenuItemLeaf> children) {
            this.id = id;
            this.properties = properties;
            this.children = children;
        }
    }

    public static final class MenuItemLeaf extends Struct {
        @Position(0) public final UInt32 id;
        @Position(1) public final Map<String, Variant<?>> properties;
        @Position(2) public final List<MenuItemEnd> children;

        public MenuItemLeaf(UInt32 id, Map<String, Variant<?>> properties, List<MenuItemEnd> children) {
            this.id = id;
            this.properties = properties;
            this.children = children;
        }
    }

    public static final class MenuItemEnd extends Struct {
        @Position(0) public final UInt32 id;
        @Position(1) public final Map<String, Variant<?>> properties;
        @Position(2) public final List<Variant<?>> children;

        public MenuItemEnd(UInt32 id, Map<String, Variant<?>> properties, List<Variant<?>> children) {
            this.id = id;
            this.properties = properties;
            this.children = children;
        }
    }

    // ------------------------------------------------------------------
    // Exported objects
    // ------------------------------------------------------------------

    public static final class ItemObject implements StatusNotifierItem {
        private final Runnable onOpen;
        private final List<Pixmap> iconPixmap;

        ItemObject(Runnable onOpen, List<Pixmap> iconPixmap) {
            this.onOpen = onOpen;
            this.iconPixmap = iconPixmap;
        }

        @Override public String getObjectPath() { return ITEM_PATH; }

        @Override public void Activate(Integer x, Integer y) { runQuietly(onOpen); }

        @Override public void SecondaryActivate(Integer x, Integer y) { runQuietly(onOpen); }

        @Override public void ContextMenu(Integer x, Integer y) {
            // Hosts with a DBusMenu show the menu themselves; nothing to do here.
        }

        @Override public void Scroll(Integer delta, String orientation) { }

        @Override public String getCategory() { return "Application"; }

        @Override public String getId() { return APP_ID; }

        @Override public String getTitle() { return APP_TITLE; }

        @Override public String getStatus() { return "Active"; }

        @Override public Integer getWindowId() { return 0; }

        @Override public String getIconName() { return ""; }

        @Override public List<Pixmap> getIconPixmap() { return iconPixmap; }

        @Override public String getOverlayIconName() { return ""; }

        @Override public List<Pixmap> getOverlayIconPixmap() { return List.of(); }

        @Override public String getAttentionIconName() { return ""; }

        @Override public List<Pixmap> getAttentionIconPixmap() { return List.of(); }

        @Override public String getAttentionMovieName() { return ""; }

        @Override public ToolTip getToolTip() { return new ToolTip(APP_TITLE, iconPixmap, ""); }

        @Override public String getMenu() { return MENU_PATH; }

        @Override public Boolean getItemIsMenu() { return Boolean.FALSE; }

    }

    public static final class MenuObject implements DBusMenu {
        private final Map<Integer, SystemTrayManager.TrayMenuEntry> entriesById = new LinkedHashMap<>();
        private final List<SystemTrayManager.TrayMenuEntry> entries;
        private volatile int revision = 1;

        public MenuObject(List<SystemTrayManager.TrayMenuEntry> entries) {
            this.entries = List.copyOf(entries);
            int id = 1;
            for (SystemTrayManager.TrayMenuEntry entry : entries) {
                entriesById.put(id++, entry);
            }
        }

        @Override public String getObjectPath() { return MENU_PATH; }

        @Override public UInt32 getVersion() { return new UInt32(4); }

        @Override public String getTextDirection() { return "ltr"; }

        @Override public String getStatus() { return "normal"; }

        @Override
        public Tuple2<UInt32, List<MenuItem>> GetLayout(UInt32 id, UInt32 recursionLimit, List<String> propertiesToAll) {
            int requestedId = id == null ? 0 : id.intValue();
            MenuItem root = buildRoot(recursionLimit == null || recursionLimit.longValue() > 0);
            List<MenuItem> layout = new ArrayList<>();
            if (requestedId == 0) {
                layout.add(root);
            } else {
                MenuItemMid child = findChild(requestedId);
                if (child != null) {
                    layout.add(new MenuItem(new UInt32(requestedId), child.properties, List.of()));
                } else {
                    layout.add(root);
                }
            }
            return new Tuple2<>(new UInt32(revision), layout);
        }

        @Override
        public Map<UInt32, Map<String, Variant<?>>> GetGroupProperties(List<UInt32> ids, List<String> properties) {
            Map<UInt32, Map<String, Variant<?>>> result = new HashMap<>();
            if (ids == null) return result;
            for (UInt32 id : ids) {
                int intId = id.intValue();
                if (intId == 0) {
                    result.put(id, rootProperties());
                } else {
                    SystemTrayManager.TrayMenuEntry entry = entriesById.get(intId);
                    if (entry != null) result.put(id, entryProperties(entry));
                }
            }
            return result;
        }

        @Override
        public boolean AboutToShow(UInt32 id) {
            return false;
        }

        @Override
        public void Event(UInt32 id, String eventId, Variant<?> data, UInt32 timestamp) {
            if (id == null || !"clicked".equals(eventId)) return;
            SystemTrayManager.TrayMenuEntry entry = entriesById.get(id.intValue());
            if (entry == null) return;
            if (entry.checked() != null && entry.toggleAction() != null) {
                boolean newState = !entry.checked().getAsBoolean();
                try {
                    entry.toggleAction().accept(newState);
                } catch (Throwable t) {
                    log.warn("Tray toggle action failed: {}", t.getMessage());
                }
            } else if (entry.action() != null) {
                runQuietly(entry.action());
            }
        }

        private MenuItem buildRoot(boolean includeChildren) {
            List<MenuItemMid> children = new ArrayList<>();
            if (includeChildren) {
                int id = 1;
                for (SystemTrayManager.TrayMenuEntry entry : entries) {
                    children.add(new MenuItemMid(new UInt32(id++), entryProperties(entry), List.of()));
                }
            }
            return new MenuItem(new UInt32(0), rootProperties(), children);
        }

        private MenuItemMid findChild(int requestedId) {
            int id = 1;
            for (SystemTrayManager.TrayMenuEntry entry : entries) {
                if (id++ == requestedId) {
                    return new MenuItemMid(new UInt32(requestedId), entryProperties(entry), List.of());
                }
            }
            return null;
        }

        private Map<String, Variant<?>> rootProperties() {
            Map<String, Variant<?>> props = new HashMap<>();
            props.put("label", new Variant<>(""));
            return props;
        }

        private Map<String, Variant<?>> entryProperties(SystemTrayManager.TrayMenuEntry entry) {
            Map<String, Variant<?>> props = new HashMap<>();
            if (entry.separator()) {
                props.put("type", new Variant<>("separator"));
            } else {
                props.put("label", new Variant<>(entry.effectiveLabel()));
                props.put("visible", new Variant<>(true));
                props.put("enabled", new Variant<>(entry.enabled()));
                if (entry.checked() != null) {
                    // libdbusmenu checkbox item (hotel-ops uses the AWT equivalent).
                    props.put("toggle-type", new Variant<>("checkbox"));
                    props.put("toggle-state", new Variant<>(entry.checked().getAsBoolean() ? 1 : 0));
                }
            }
            return props;
        }
    }

    private static void runQuietly(Runnable action) {
        if (action == null) return;
        try {
            action.run();
        } catch (Throwable t) {
            log.warn("Tray action failed: {}", t.getMessage());
        }
    }
}
