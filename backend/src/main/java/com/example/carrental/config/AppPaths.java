package com.example.carrental.config;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.io.IOException;
import java.nio.file.*;
import java.util.Objects;

/** Resolves the per-user application data directory (PLAN 26.3). Never the installation dir. */
public record AppPaths(Path root, Path databaseFile, Path backupDir, Path documentsDir, Path invoicesDir, Path logsDir, Path configDir) {
    private static final Logger log = LoggerFactory.getLogger(AppPaths.class);

    public static AppPaths resolve() {
        Path root = resolveRoot();
        try {
            Files.createDirectories(root.resolve("database"));
            Files.createDirectories(root.resolve("backups"));
            Files.createDirectories(root.resolve("documents/customers"));
            Files.createDirectories(root.resolve("documents/vehicles"));
            Files.createDirectories(root.resolve("documents/rentals"));
            Files.createDirectories(root.resolve("invoices"));
            Files.createDirectories(root.resolve("logs"));
            Files.createDirectories(root.resolve("config"));
        } catch (IOException e) {
            throw new IllegalStateException("Cannot create application data directory " + root, e);
        }
        String dbOverride = firstNonBlank(System.getProperty("carrental.db-path"), System.getenv("CARRENTAL_DB_PATH"));
        Path db = dbOverride != null ? Path.of(dbOverride) : root.resolve("database/car-rental.db");
        return new AppPaths(root, db, root.resolve("backups"), root.resolve("documents"),
                root.resolve("invoices"), root.resolve("logs"), root.resolve("config"));
    }

    private static Path resolveRoot() {
        String explicit = firstNonBlank(System.getProperty("carrental.data-dir"), System.getenv("CARRENTAL_DATA_DIR"));
        if (explicit != null) return Path.of(explicit);
        String os = System.getProperty("os.name", "").toLowerCase();
        String home = System.getProperty("user.home");
        if (os.contains("win")) {
            String appData = firstNonBlank(System.getenv("APPDATA"), home + "/AppData/Roaming");
            return Path.of(appData, "CarRental");
        }
        if (os.contains("mac")) {
            return Path.of(home, "Library/Application Support/CarRental");
        }
        String xdg = firstNonBlank(System.getenv("XDG_DATA_HOME"), home + "/.local/share");
        return Path.of(xdg, "car-rental-ops");
    }

    public static String firstNonBlank(String... values) {
        if (values == null) return null;
        for (String v : values) if (v != null && !v.isBlank()) return v;
        return null;
    }

    /** Find a free localhost port, preferring {@code preferred} (0 = any free port). */
    public static int findFreePort(int preferred) {
        if (preferred > 0) {
            try (var s = new java.net.ServerSocket(preferred, 1, java.net.InetAddress.getByName("127.0.0.1"))) {
                return preferred;
            } catch (IOException ignored) { log.info("Preferred port {} busy, picking ephemeral", preferred); }
        }
        try (var s = new java.net.ServerSocket(0, 1, java.net.InetAddress.getByName("127.0.0.1"))) {
            return s.getLocalPort();
        } catch (IOException e) { throw new IllegalStateException("No free port available", e); }
    }
}
