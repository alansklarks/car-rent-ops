package com.example.carrental.desktop;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import javax.imageio.ImageIO;
import javax.swing.SwingUtilities;
import java.awt.CheckboxMenuItem;
import java.awt.GraphicsEnvironment;
import java.awt.Image;
import java.awt.MenuItem;
import java.awt.PopupMenu;
import java.awt.SystemTray;
import java.awt.TrayIcon;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.awt.image.BufferedImage;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.Supplier;

/**
 * System tray with two backends:
 *
 * <ul>
 *   <li><b>StatusNotifierItem</b> (Linux, preferred): GNOME/Ubuntu and KDE
 *       on Wayland display tray icons via D-Bus; {@link StatusNotifierTray}
 *       registers there. Requires an AppIndicators-compatible host.</li>
 *   <li><b>java.awt.SystemTray</b> (fallback everywhere, primary on
 *       Windows/macOS): the legacy XEmbed tray. On Ubuntu/Wayland, mutter
 *       embeds XEmbed tray windows from XWayland clients into the top bar,
 *       so this also works there when no StatusNotifier host answered
 *       (e.g. when launched from a different user's session bus).</li>
 * </ul>
 *
 * <p> Must be initialized before Spring Boot starts its context (Spring
 * sets {@code java.awt.headless=true} by default, which permanently
 * disables the AWT tray) — see {@code DesktopApplication.start()} and
 * {@code CarRentalApplication.startSpring()}.
 */
public class SystemTrayManager {

    private static final Logger log = LoggerFactory.getLogger(SystemTrayManager.class);
    private static final String ICON_RESOURCE = "/icons/car-rental.png";
    private static final int SNI_ICON_SIZE = 48;
    private static final int AWT_ICON_SIZE = 32;

    /**
     * One tray-menu entry, mirroring hotel-ops' tray menu shape: normal
     * items, separators, disabled title/status items (status label is
     * dynamic), and a checkbox item (autostart) whose state is read live.
     */
    record TrayMenuEntry(String label, Runnable action, boolean enabled,
                         BooleanSupplier checked, Consumer<Boolean> toggleAction,
                         Supplier<String> dynamicLabel, boolean statusItem, boolean separator) {

        static TrayMenuEntry item(String label, Runnable action) {
            return new TrayMenuEntry(label, action, true, null, null, null, false, false);
        }

        static TrayMenuEntry separatorItem() {
            return new TrayMenuEntry(null, null, false, null, null, null, false, true);
        }

        static TrayMenuEntry disabled(String label) {
            return new TrayMenuEntry(label, null, false, null, null, null, false, false);
        }

        static TrayMenuEntry statusItem(Supplier<String> dynamicLabel) {
            return new TrayMenuEntry(null, null, false, null, null, dynamicLabel, true, false);
        }

        static TrayMenuEntry checkbox(String label, BooleanSupplier checked, Consumer<Boolean> toggleAction) {
            return new TrayMenuEntry(label, null, true, checked, toggleAction, null, false, false);
        }

        String effectiveLabel() {
            return dynamicLabel != null ? dynamicLabel.get() : label;
        }
    }

    private enum Backend { NONE, STATUS_NOTIFIER, AWT }

    private volatile boolean available;
    private volatile Backend backend = Backend.NONE;
    private TrayIcon trayIcon;
    private volatile MenuItem awtStatusItem;
    private StatusNotifierTray statusNotifierTray;

    private final Runnable onOpen;
    private final Runnable onExit;
    private final Consumer<String> onNavigate; // route path e.g. /vehicles
    private final Runnable onOpenSettings;
    private final Supplier<String> statusSupplier;

    public SystemTrayManager(Runnable onOpen, Runnable onExit, Consumer<String> onNavigate,
                             Runnable onOpenSettings, Supplier<String> statusSupplier) {
        this.onOpen = onOpen;
        this.onExit = onExit;
        this.onNavigate = onNavigate;
        this.onOpenSettings = onOpenSettings;
        this.statusSupplier = statusSupplier;
    }

    public synchronized boolean init() {
        if (available) return true;
        try {
            // Linux: prefer StatusNotifierItem (GNOME/KDE Wayland hosts), but
            // always fall back to the AWT tray. On Ubuntu, mutter also embeds
            // legacy XEmbed tray windows from XWayland clients into the top
            // bar (verified: the sibling hotel-ops app's AWT tray icons are
            // mapped there even though no _NET_SYSTEM_TRAY selection owner
            // exists), so gating AWT on a tray-host probe would wrongly
            // disable a working tray.
            if (isLinux() && initStatusNotifier()) {
                available = true;
                backend = Backend.STATUS_NOTIFIER;
                return true;
            }
            return initAwt();
        } catch (Throwable t) {
            // Includes AWTError/HeadlessException from SystemTray on headless
            // or display-less sessions: the app must keep running without a tray.
            log.warn("System tray init failed: {}", t.getMessage());
            cleanup();
            return false;
        }
    }

    private boolean initStatusNotifier() {
        try {
            statusNotifierTray = new StatusNotifierTray(
                    onOpen, menuEntries(onOpen, onExit, onNavigate, onOpenSettings, statusSupplier), loadSniIconPixmap());
            if (statusNotifierTray.start()) return true;
            statusNotifierTray = null;
            return false;
        } catch (Throwable t) {
            log.info("StatusNotifier tray unavailable: {}", t.getMessage());
            statusNotifierTray = null;
            return false;
        }
    }

    private boolean initAwt() throws Exception {
        if (GraphicsEnvironment.isHeadless()) {
            log.info("Headless environment: system tray unavailable; window controls remain available");
            return false;
        }
        if (!SystemTray.isSupported()) {
            log.info("SystemTray not supported on this platform; window controls remain available");
            return false;
        }
        // TrayIcon creation/add must happen on the AWT event dispatch thread.
        SwingUtilities.invokeAndWait(() -> {
            PopupMenu menu = new PopupMenu();
            for (TrayMenuEntry entry : menuEntries(onOpen, onExit, onNavigate, onOpenSettings, statusSupplier)) {
                if (entry.separator()) {
                    menu.addSeparator();
                } else if (entry.statusItem()) {
                    MenuItem item = new MenuItem(entry.effectiveLabel());
                    item.setEnabled(false);
                    awtStatusItem = item;
                    menu.add(item);
                } else if (entry.checked() != null) {
                    CheckboxMenuItem item = new CheckboxMenuItem(entry.label(), entry.checked().getAsBoolean());
                    item.addItemListener(e -> {
                        if (entry.toggleAction() != null) entry.toggleAction().accept(item.getState());
                    });
                    menu.add(item);
                } else {
                    MenuItem item = new MenuItem(entry.effectiveLabel());
                    if (!entry.enabled()) item.setEnabled(false);
                    if (entry.action() != null) item.addActionListener(e -> entry.action().run());
                    menu.add(item);
                }
            }
            trayIcon = new TrayIcon(createIconImage(), "Car Rental Desktop", menu);
            trayIcon.setToolTip("Car Rental Desktop");
            trayIcon.setImageAutoSize(true);
            trayIcon.addActionListener(e -> onOpen.run()); // single click restore (double-click also fires action on most platforms)
            trayIcon.addMouseListener(new MouseAdapter() {
                @Override public void mouseClicked(MouseEvent e) { if (e.getClickCount() == 2) onOpen.run(); }
            });
            try {
                SystemTray.getSystemTray().add(trayIcon);
            } catch (java.awt.AWTException e) {
                throw new RuntimeException(e);
            }
        });
        available = true;
        backend = Backend.AWT;
        log.info("System tray initialised");
        return true;
    }

    public boolean isAvailable() {
        return available;
    }

    /** Updates the disabled "Server Status: …" tray item (hotel-ops parity). */
    public void refreshStatus(String status) {
        MenuItem item = awtStatusItem;
        if (item != null) {
            try {
                item.setLabel("Server Status: " + status);
            } catch (Throwable ignored) {
                // menu may be tearing down
            }
        }
        // StatusNotifier backend re-reads the status supplier on every
        // GetLayout, so no action is needed there.
    }

    public void displayMessage(String title, String message) {
        if (!DesktopSettings.notificationsEnabled()) return;
        try {
            if (backend == Backend.STATUS_NOTIFIER && statusNotifierTray != null && statusNotifierTray.isStarted()) {
                statusNotifierTray.displayMessage(title, message);
            } else if (available && trayIcon != null) {
                trayIcon.displayMessage(title, message, TrayIcon.MessageType.INFO);
            }
        } catch (Throwable t) {
            log.debug("Tray displayMessage failed: {}", t.getMessage());
        }
    }

    public synchronized void remove() {
        cleanup();
        available = false;
        backend = Backend.NONE;
    }

    private void cleanup() {
        awtStatusItem = null;
        try {
            if (statusNotifierTray != null) statusNotifierTray.close();
        } catch (Throwable ignored) {
            // already gone
        } finally {
            statusNotifierTray = null;
        }
        try {
            if (trayIcon != null) SystemTray.getSystemTray().remove(trayIcon);
        } catch (Throwable ignored) {
            // already gone / no tray
        } finally {
            trayIcon = null;
        }
    }

    static List<TrayMenuEntry> menuEntries(Runnable onOpen, Runnable onExit, Consumer<String> onNavigate,
                                           Runnable onOpenSettings, Supplier<String> statusSupplier) {
        List<TrayMenuEntry> entries = new ArrayList<>();
        entries.add(TrayMenuEntry.disabled("Car Rental Desktop"));
        entries.add(TrayMenuEntry.separatorItem());
        entries.add(TrayMenuEntry.item("Open Application", onOpen));
        entries.add(TrayMenuEntry.item("Dashboard", () -> onNavigate.accept("/dashboard")));
        entries.add(TrayMenuEntry.item("New Reservation", () -> onNavigate.accept("/reservations/new")));
        entries.add(TrayMenuEntry.item("New Rental", () -> onNavigate.accept("/rentals/new")));
        entries.add(TrayMenuEntry.item("Available Vehicles", () -> onNavigate.accept("/vehicles?status=AVAILABLE")));
        entries.add(TrayMenuEntry.item("Active Rentals", () -> onNavigate.accept("/rentals?status=ACTIVE")));
        entries.add(TrayMenuEntry.item("Notifications", () -> onNavigate.accept("/notifications")));
        entries.add(TrayMenuEntry.item("Backup Database", () -> onNavigate.accept("/settings#backup")));
        entries.add(TrayMenuEntry.separatorItem());
        entries.add(TrayMenuEntry.statusItem(() -> "Server Status: "
                + (statusSupplier == null ? "Starting…" : statusSupplier.get())));
        entries.add(TrayMenuEntry.separatorItem());
        entries.add(TrayMenuEntry.item("Settings", onOpenSettings));
        entries.add(TrayMenuEntry.item("About", () -> onNavigate.accept("/settings#about")));
        entries.add(TrayMenuEntry.checkbox("Start at System Startup",
                AutostartManager::isEnabled, AutostartManager::setEnabled));
        entries.add(TrayMenuEntry.separatorItem());
        entries.add(TrayMenuEntry.item("Exit Application", onExit));
        return entries;
    }

    private static boolean isLinux() {
        String os = System.getProperty("os.name", "");
        return os.toLowerCase().contains("linux");
    }

    private List<StatusNotifierTray.Pixmap> loadSniIconPixmap() {
        BufferedImage image = loadScaledIcon(SNI_ICON_SIZE);
        int width = image.getWidth();
        return List.of(new StatusNotifierTray.Pixmap(width, image.getHeight(), argbBytes(image)));
    }

    private Image createIconImage() {
        return loadScaledIcon(AWT_ICON_SIZE);
    }

    private BufferedImage loadScaledIcon(int size) {
        try (InputStream in = getClass().getResourceAsStream(ICON_RESOURCE)) {
            if (in != null) {
                BufferedImage source = ImageIO.read(in);
                if (source != null) {
                    BufferedImage scaled = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
                    var g = scaled.createGraphics();
                    g.drawImage(source, 0, 0, size, size, null);
                    g.dispose();
                    return scaled;
                }
            }
        } catch (Exception e) {
            log.debug("Could not load tray icon {}: {}", ICON_RESOURCE, e.getMessage());
        }
        BufferedImage img = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
        var g = img.createGraphics();
        g.setColor(new java.awt.Color(37, 99, 235));
        g.fillRoundRect(0, 0, size, size, size / 4, size / 4);
        g.setColor(java.awt.Color.WHITE);
        g.setFont(new java.awt.Font("SansSerif", java.awt.Font.BOLD, size * 2 / 3));
        g.drawString("C", size / 4, size * 3 / 4);
        g.dispose();
        return img;
    }

    /** Pixmap bytes in SNI order: one ARGB32 pixel after another, most significant byte first. */
    private static byte[] argbBytes(BufferedImage image) {
        int width = image.getWidth();
        int height = image.getHeight();
        byte[] data = new byte[width * height * 4];
        int[] pixels = image.getRGB(0, 0, width, height, null, 0, width);
        for (int i = 0; i < pixels.length; i++) {
            int argb = pixels[i];
            data[i * 4] = (byte) (argb >>> 24);
            data[i * 4 + 1] = (byte) (argb >>> 16);
            data[i * 4 + 2] = (byte) (argb >>> 8);
            data[i * 4 + 3] = (byte) argb;
        }
        return data;
    }
}
