package com.example.carrental.desktop;

import com.example.carrental.backup.BackupService;
import com.example.carrental.config.AppPaths;
import com.example.carrental.service.SettingsService;
import javafx.application.Platform;
import javafx.geometry.Insets;
import javafx.scene.Scene;
import javafx.scene.control.Alert;
import javafx.scene.control.Button;
import javafx.scene.control.CheckBox;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.TextField;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.VBox;
import javafx.stage.Stage;

import java.awt.Desktop;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * Native JavaFX settings window, opened from the system tray. Mirrors
 * hotel-ops' {@code SettingsWindow}: independent of the React frontend,
 * it works even if the embedded web server or WebView content fails to
 * load. Desktop-only preferences live in {@link DesktopSettings};
 * {@code minimize_to_tray} and {@code theme} are mirrored into the
 * DB-backed application settings when the backend is running so the web
 * Settings page stays in sync.
 */
public class SettingsWindow {

    private final Supplier<BackupService> backupSupplier;
    private final Supplier<SettingsService> settingsSupplier;
    private final AppPaths paths;
    private Stage stage;

    public SettingsWindow(Supplier<BackupService> backupSupplier,
                          Supplier<SettingsService> settingsSupplier,
                          AppPaths paths) {
        this.backupSupplier = backupSupplier;
        this.settingsSupplier = settingsSupplier;
        this.paths = paths;
    }

    public void show() {
        if (stage != null && stage.isShowing()) {
            stage.toFront();
            return;
        }
        stage = new Stage();
        stage.setTitle("Car Rental — Settings");

        TextField portField = new TextField(String.valueOf(DesktopSettings.serverPort()));
        TextField dataDirField = new TextField(paths.root().toString());
        dataDirField.setEditable(false);

        SettingsService settings = settingsOrNull();
        CheckBox minimizeTray = new CheckBox("Minimize to tray when window is closed");
        minimizeTray.setSelected(settings != null
                ? settings.getBoolean("minimize_to_tray", true)
                : DesktopSettings.minimizeToTray());
        CheckBox startMinimized = new CheckBox("Start minimized");
        startMinimized.setSelected(DesktopSettings.startMinimized());
        CheckBox notifications = new CheckBox("Enable desktop notifications");
        notifications.setSelected(DesktopSettings.notificationsEnabled());
        CheckBox autostart = new CheckBox("Start at system startup");
        autostart.setSelected(AutostartManager.isEnabled());
        ComboBox<String> theme = new ComboBox<>();
        theme.getItems().addAll("light", "dark");
        String initialTheme = settings != null ? settings.get("theme", DesktopSettings.theme()) : DesktopSettings.theme();
        theme.setValue("dark".equals(initialTheme) ? "dark" : "light");

        Label dbStatus = new Label(databaseInfo());
        Label version = new Label("Version 1.0.0 · Java " + System.getProperty("java.version")
                + " · SQLite (embedded)");

        Button save = new Button("Save");
        save.setOnAction(e -> {
            int port;
            try {
                port = Integer.parseInt(portField.getText().trim());
                if (port < 1 || port > 65535) throw new NumberFormatException("out of range");
            } catch (NumberFormatException ex) {
                new Alert(Alert.AlertType.WARNING, "Port must be a number between 1 and 65535 (restart required).").showAndWait();
                return;
            }
            DesktopSettings.serverPort(port);
            DesktopSettings.minimizeToTray(minimizeTray.isSelected());
            DesktopSettings.startMinimized(startMinimized.isSelected());
            DesktopSettings.notificationsEnabled(notifications.isSelected());
            DesktopSettings.theme(theme.getValue());
            SettingsService currentSettings = settingsOrNull();
            if (currentSettings != null) {
                currentSettings.update(Map.of(
                        "minimize_to_tray", Boolean.toString(minimizeTray.isSelected()),
                        "theme", theme.getValue() == null ? "light" : theme.getValue()));
            }
            AutostartManager.setEnabled(autostart.isSelected());
            new Alert(Alert.AlertType.INFORMATION,
                    "Settings saved. Changing the server port requires an application restart.").showAndWait();
        });

        Button backupNow = new Button("Manual backup now");
        backupNow.setOnAction(e -> {
            try {
                BackupService bs = backupOrNull();
                if (bs == null) throw new IllegalStateException("Backend not running yet");
                var file = bs.backup();
                dbStatus.setText(databaseInfo());
                new Alert(Alert.AlertType.INFORMATION, "Backup created:\n" + file).showAndWait();
            } catch (Exception ex) {
                new Alert(Alert.AlertType.ERROR, "Backup failed: " + ex.getMessage()).showAndWait();
            }
        });

        Button openLogs = new Button("Open logs directory");
        openLogs.setOnAction(e -> open(paths.logsDir()));

        Button openBackups = new Button("Open backup directory");
        openBackups.setOnAction(e -> open(paths.backupDir()));

        GridPane form = new GridPane();
        form.setHgap(10);
        form.setVgap(10);
        form.setPadding(new Insets(16));
        form.addRow(0, new Label("Server port (restart required)"), portField);
        form.addRow(1, new Label("Database location"), dataDirField);
        form.addRow(2, new Label("Theme"), theme);
        form.addRow(3, new Label("Database status"), dbStatus);
        form.addRow(4, new Label("About"), version);

        VBox root = new VBox(12, form, minimizeTray, startMinimized, notifications, autostart,
                new HBox(10, save, backupNow, openLogs, openBackups));
        root.setPadding(new Insets(8));
        stage.setScene(new Scene(root, 560, 420));
        stage.show();
    }

    private BackupService backupOrNull() {
        try {
            return backupSupplier == null ? null : backupSupplier.get();
        } catch (Exception e) {
            return null;
        }
    }

    private SettingsService settingsOrNull() {
        try {
            return settingsSupplier == null ? null : settingsSupplier.get();
        } catch (Exception e) {
            return null;
        }
    }

    private String databaseInfo() {
        try {
            BackupService bs = backupOrNull();
            Path db = paths.databaseFile();
            long size = Files.exists(db) ? Files.size(db) : 0;
            String lastBackup = "none";
            if (bs != null && !bs.listBackups().isEmpty()) {
                // listBackups() is newest-first.
                lastBackup = String.valueOf(bs.listBackups().get(0).get("name"));
            }
            return String.format("OK · %.1f KB · last backup: %s", size / 1024.0, lastBackup);
        } catch (Exception e) {
            return "Unavailable: " + e.getMessage();
        }
    }

    /**
     * Opens a directory in the OS file manager without ever blocking or
     * throwing on the JavaFX Application Thread. Same approach as
     * hotel-ops: spawn the platform opener process on a background daemon
     * thread (calling AWT Desktop on the FX thread deadlocks against GTK
     * on Linux), fall back to AWT Desktop off-thread, and report failures
     * via an alert showing the path.
     */
    private void open(Path dir) {
        try {
            Files.createDirectories(dir);
        } catch (Exception e) {
            showOpenError(dir, e.getMessage());
            return;
        }
        Thread t = new Thread(() -> openInBackground(dir), "open-directory");
        t.setDaemon(true);
        t.start();
    }

    private void openInBackground(Path dir) {
        String detail = trySystemOpeners(dir);
        if (detail == null) return;
        try {
            if (Desktop.isDesktopSupported()) {
                Desktop.getDesktop().open(dir.toFile());
                return;
            }
        } catch (Throwable e) {
            detail = e.getMessage();
        }
        showOpenError(dir, detail);
    }

    /**
     * Tries each platform opener in turn. Returns {@code null} on success, or
     * an error detail string when every opener failed.
     *
     * On Ubuntu/GNOME the opener must inherit a session-bus address: without
     * {@code DBUS_SESSION_BUS_ADDRESS}, {@code gio open} direct-launches
     * Nautilus with no startup-notification token and Mutter iconifies the
     * new window behind the (maximized) app window — it looks like nothing
     * happened. {@link #enrichSessionEnv} derives the bus address from
     * {@code XDG_RUNTIME_DIR} when the launch environment didn't carry one.
     */
    private String trySystemOpeners(Path dir) {
        String osName = System.getProperty("os.name", "");
        String lastError = null;
        for (List<String> command : openerCommands(osName, dir)) {
            try {
                ProcessBuilder pb = new ProcessBuilder(command);
                pb.redirectErrorStream(true);
                enrichSessionEnv(pb.environment());
                Process process = pb.start();
                if (isWindows(osName)) {
                    // explorer.exe exits with code 1 even when it succeeds; don't wait on it.
                    return null;
                }
                boolean finished = process.waitFor(5, TimeUnit.SECONDS);
                // Not finished after 5s = the opener is waiting on the file manager it launched.
                if (!finished || process.exitValue() == 0) return null;
                String outputLine = firstLine(process);
                lastError = outputLine != null ? outputLine
                        : command.get(0) + " exited with code " + process.exitValue();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return e.getMessage();
            } catch (Throwable e) {
                // Opener binary missing etc. — try the next candidate.
                lastError = e.getMessage();
            }
        }
        return lastError;
    }

    private static String firstLine(Process process) {
        try {
            String out = new String(process.getInputStream().readAllBytes()).strip();
            return out.isEmpty() ? null : out.lines().findFirst().orElse(null);
        } catch (IOException e) {
            return null;
        }
    }

    /**
     * Sets {@code DBUS_SESSION_BUS_ADDRESS} from {@code XDG_RUNTIME_DIR/bus}
     * when unset (common when launched from a terminal whose environment
     * lacks the session variables, or via jpackage). No-op otherwise.
     */
    static void enrichSessionEnv(java.util.Map<String, String> env) {
        if (env.containsKey("DBUS_SESSION_BUS_ADDRESS")) return;
        String runtimeDir = env.get("XDG_RUNTIME_DIR");
        if (runtimeDir == null || runtimeDir.isBlank()) return;
        Path bus = Path.of(runtimeDir, "bus");
        if (Files.exists(bus)) {
            env.put("DBUS_SESSION_BUS_ADDRESS", "unix:path=" + bus);
        }
    }

    private void showOpenError(Path dir, String detail) {
        String message = "Could not open " + dir + (detail == null || detail.isBlank() ? "" : ": " + detail)
                + "\nOpen this path manually in your file manager.";
        Runnable show = () -> new Alert(Alert.AlertType.ERROR, message).showAndWait();
        if (Platform.isFxApplicationThread()) show.run();
        else Platform.runLater(show);
    }

    static boolean isWindows(String osName) {
        return osName.toLowerCase(Locale.ROOT).contains("win");
    }

    /**
     * Platform file-manager opener commands for a directory, in preference
     * order (kept package-visible for tests). On Linux, {@code gio open}
     * first: it D-Bus-activates the desktop's file manager with a startup
     * token so the window is presented and raised (GNOME/Mutter iconifies
     * directly-launched windows behind the app otherwise); {@code xdg-open}
     * and a direct {@code nautilus} launch are fallbacks for non-GNOME desktops.
     */
    static List<List<String>> openerCommands(String osName, Path dir) {
        String os = osName.toLowerCase(Locale.ROOT);
        String path = dir.toString();
        if (os.contains("win")) return List.of(List.of("explorer.exe", path));
        if (os.contains("mac")) return List.of(List.of("open", path));
        return List.of(
                List.of("gio", "open", path),
                List.of("xdg-open", path),
                List.of("nautilus", path));
    }
}
