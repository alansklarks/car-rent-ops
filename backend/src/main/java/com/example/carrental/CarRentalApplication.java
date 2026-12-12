package com.example.carrental;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ConfigurableApplicationContext;
import java.util.Arrays;

@SpringBootApplication
public class CarRentalApplication {

    public static void main(String[] args) {
        // --server-only mirrors the hotel-ops convention; --server/--headless kept as aliases.
        boolean headless = Arrays.asList(args).contains("--server-only") || Arrays.asList(args).contains("--server") || Arrays.asList(args).contains("--headless")
            || Boolean.getBoolean("carrental.headless")
            || "true".equalsIgnoreCase(System.getenv("CARRENTAL_HEADLESS"));
        if (headless) {
            // Resolve port before startup so WebConfig/data dir etc are consistent; Spring properties also set.
            // Precedence: -Dcarrental.port > CARRENTAL_SERVER_PORT > CARRENTAL_PORT.
            String portProp = System.getProperty("carrental.port",
                System.getenv("CARRENTAL_SERVER_PORT") != null ? System.getenv("CARRENTAL_SERVER_PORT") : System.getenv("CARRENTAL_PORT"));
            int preferred = portProp == null ? 18080 : Integer.parseInt(portProp);
            // respect explicit server.port if provided via --server.port=
            int port = preferred;
            for (String a : args) if (a.startsWith("--server.port=")) { try{ port=Integer.parseInt(a.substring("--server.port=".length())); }catch(Exception ignored){} }
            if (port == 0) port = com.example.carrental.config.AppPaths.findFreePort(18080);
            System.setProperty("server.port", String.valueOf(port));
            System.setProperty("server.address", "127.0.0.1");
            SpringApplication.run(CarRentalApplication.class, args);
            return;
        }
        // Desktop mode: JavaFX entry point (DesktopApplication starts Spring in background)
        javafx.application.Application.launch(com.example.carrental.desktop.DesktopApplication.class, args);
    }

    /** Used by the JavaFX shell to start Spring Boot in a background thread (non-blocking FX thread). */
    public static ConfigurableApplicationContext startSpring(int port) {
        System.setProperty("server.port", String.valueOf(port));
        System.setProperty("server.address", "127.0.0.1");
        SpringApplication app = new SpringApplication(CarRentalApplication.class);
        // Desktop shell: Spring Boot otherwise sets java.awt.headless=true in
        // configureHeadlessProperty(), which permanently disables the AWT
        // system tray if it is initialized after the context starts (this is
        // why the tray must also be installed before/alongside startup).
        app.setHeadless(false);
        app.setWebApplicationType(org.springframework.boot.WebApplicationType.SERVLET);
        return app.run(new String[0]);
    }
}
