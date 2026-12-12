package com.example.carrental.desktop;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import javax.imageio.ImageIO;
import javax.swing.SwingUtilities;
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
import java.util.function.Consumer;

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

    /** One tray-menu entry; a {@code null} label is a separator. */
    record TrayMenuEntry(String label, Runnable action) { }

    private enum Backend { NONE, STATUS_NOTIFIER, AWT }

    private volatile boolean available;
    private volatile Backend backend = Backend.NONE;
    private TrayIcon trayIcon;
    private StatusNotifierTray statusNotifierTray;

    private final Runnable onOpen;
    private final Runnable onExit;
    private final Consumer<String> onNavigate; // route path e.g. /vehicles

    public SystemTrayManager(Runnable onOpen, Runnable onExit, Consumer<String> onNavigate) {
        this.onOpen = onOpen;
        this.onExit = onExit;
        this.onNavigate = onNavigate;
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
                    onOpen, menuEntries(onOpen, onExit, onNavigate), loadSniIconPixmap());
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
            for (TrayMenuEntry entry : menuEntries(onOpen, onExit, onNavigate)) {
                if (entry.label() == null) {
                    menu.addSeparator();
                } else {
                    MenuItem item = new MenuItem(entry.label());
                    item.addActionListener(e -> entry.action().run());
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

    public void displayMessage(String title, String message) {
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

    static List<TrayMenuEntry> menuEntries(Runnable onOpen, Runnable onExit, Consumer<String> onNavigate) {
        List<TrayMenuEntry> entries = new ArrayList<>();
        entries.add(new TrayMenuEntry("Open Application", onOpen));
        entries.add(new TrayMenuEntry("Dashboard", () -> onNavigate.accept("/dashboard")));
        entries.add(new TrayMenuEntry("New Reservation", () -> onNavigate.accept("/reservations/new")));
        entries.add(new TrayMenuEntry("New Rental", () -> onNavigate.accept("/rentals/new")));
        entries.add(new TrayMenuEntry("Available Vehicles", () -> onNavigate.accept("/vehicles?status=AVAILABLE")));
        entries.add(new TrayMenuEntry("Active Rentals", () -> onNavigate.accept("/rentals?status=ACTIVE")));
        entries.add(new TrayMenuEntry("Notifications", () -> onNavigate.accept("/notifications")));
        entries.add(new TrayMenuEntry("Backup Database", () -> onNavigate.accept("/settings#backup")));
        entries.add(new TrayMenuEntry("Settings", () -> onNavigate.accept("/settings")));
        entries.add(new TrayMenuEntry("About", () -> onNavigate.accept("/settings#about")));
        entries.add(new TrayMenuEntry(null, null)); // separator
        entries.add(new TrayMenuEntry("Exit Application", onExit));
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
