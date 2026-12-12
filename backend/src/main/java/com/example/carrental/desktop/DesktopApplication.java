package com.example.carrental.desktop;
import com.example.carrental.CarRentalApplication;
import com.example.carrental.backup.BackupService;
import com.example.carrental.config.AppPaths;
import com.example.carrental.service.SettingsService;
import javafx.application.Application;
import javafx.application.Platform;
import javafx.scene.control.*;
import javafx.stage.Stage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.Duration;
import java.util.concurrent.*;

public class DesktopApplication extends Application {
    private static final Logger log = LoggerFactory.getLogger(DesktopApplication.class);
    private ConfigurableApplicationContext springContext;
    private int port;
    private ApplicationLifecycleManager lifecycle;
    private SystemTrayManager tray;
    private SettingsWindow settingsWindow;
    private MainWindow mainWindow;
    private WebViewManager webViewManager;
    private boolean explicitExit=false;
    private volatile String serverStatus="Starting…";

    @Override
    public void start(Stage primaryStage){
        AppPaths paths=AppPaths.resolve();
        lifecycle=new ApplicationLifecycleManager();
        if(!lifecycle.acquireSingleInstanceLock(paths)){
            showSingleInstanceMessage(primaryStage);
            return;
        }
        // Precedence: -Dcarrental.port > CARRENTAL_SERVER_PORT > CARRENTAL_PORT
        // > tray Settings window preference (DesktopSettings) > 18080.
        String portProp=System.getProperty("carrental.port",
            System.getenv("CARRENTAL_SERVER_PORT") != null ? System.getenv("CARRENTAL_SERVER_PORT") : System.getenv("CARRENTAL_PORT"));
        int preferred=portProp==null?DesktopSettings.serverPort():Integer.parseInt(portProp);
        port=AppPaths.findFreePort(preferred);
        System.setProperty("server.port", String.valueOf(port));
        System.setProperty("server.address","127.0.0.1");

        boolean debug=Boolean.getBoolean("carrental.debug") || "true".equalsIgnoreCase(System.getenv("CARRENTAL_DEBUG"));
        webViewManager=new WebViewManager(port,debug);
        mainWindow=new MainWindow(primaryStage,webViewManager);
        // Restore saved window geometry (hotel-ops parity; defaults match MainWindow).
        primaryStage.setWidth(DesktopSettings.windowWidth());
        primaryStage.setHeight(DesktopSettings.windowHeight());
        if(DesktopSettings.windowX()>=0) primaryStage.setX(DesktopSettings.windowX());
        if(DesktopSettings.windowY()>=0) primaryStage.setY(DesktopSettings.windowY());
        settingsWindow=new SettingsWindow(
            ()->springContext==null?null:springContext.getBean(BackupService.class),
            ()->springContext==null?null:springContext.getBean(SettingsService.class),
            paths);

        primaryStage.setOnCloseRequest(e->{
            persistWindow();
            if(!explicitExit && tray!=null && tray.isAvailable() && minimizeToTrayEnabled()){
                e.consume();
                primaryStage.hide();
                log.info("Window hidden to tray (Spring Boot keeps running)");
            } else if(!explicitExit && tray!=null && tray.isAvailable()){
                // minimize-to-tray disabled in settings -> confirm exit
                e.consume(); confirmExit(primaryStage);
            }
            // else allow exit and stop() handles shutdown
        });

        // Install the tray NOW, on the FX thread, before Spring Boot starts
        // (mirrors hotel-ops). Spring Boot's configureHeadlessProperty() sets
        // java.awt.headless=true when its context starts; initializing AWT
        // only afterwards leaves GraphicsEnvironment permanently headless
        // and the AWT tray can never appear. startSpring() also calls
        // setHeadless(false) as a second line of defence.
        boolean trayOk=false;
        if(trayEnabled()){
            tray=new SystemTrayManager(
                ()->Platform.runLater(()->{ primaryStage.show(); primaryStage.toFront(); }),
                ()->Platform.runLater(()->{ explicitExit=true; Platform.exit(); }),
                route->Platform.runLater(()->{ primaryStage.show(); webViewManager.navigateToRoute(route); }),
                ()->Platform.runLater(()->settingsWindow.show()),
                ()->serverStatus
            );
            trayOk=tray.init();
            if(!trayOk) log.info("Tray unavailable; using window controls as fallback");
        } else {
            log.info("System tray disabled (carrental.tray-enabled=false); using window controls");
        }
        if(!DesktopSettings.startMinimized() || !trayOk){
            primaryStage.show();
        } else {
            log.info("Starting minimized to tray");
        }

        lifecycle.executor().submit(()->{
            try{
                Platform.runLater(()->mainWindow.setStatus("Starting backend on 127.0.0.1:"+port+" …"));
                springContext=CarRentalApplication.startSpring(port);
                waitUntilReady(Duration.ofSeconds(60));
                serverStatus="Running";
                if(tray!=null) tray.refreshStatus("Running");
                Platform.runLater(()->{
                    mainWindow.showWebView();
                    webViewManager.load("http://127.0.0.1:"+port+"/");
                });
            }catch(Exception ex){
                log.error("Backend startup failed",ex);
                Platform.runLater(()->mainWindow.showError("Backend failed to start: "+ex.getMessage()));
            }
        });
    }

    private boolean trayEnabled(){
        // carrental.tray-enabled (application.yml) bridged via system property / env, mirroring carrental.port handling.
        String v=System.getProperty("carrental.tray-enabled",
            System.getenv("CARRENTAL_TRAY_ENABLED") != null ? System.getenv("CARRENTAL_TRAY_ENABLED") : "true");
        return !"false".equalsIgnoreCase(v.trim());
    }
    private boolean minimizeToTrayEnabled(){
        // DB setting is primary (web Settings page + native tray Settings
        // window both write it); prefs mirror covers the pre-backend case.
        try{ if(springContext!=null) return springContext.getBean(SettingsService.class).getBoolean("minimize_to_tray",true); }
        catch(Exception ignored){}
        return DesktopSettings.minimizeToTray();
    }
    private void persistWindow(){
        try{
            if(mainWindow==null) return;
            Stage s=mainWindow.stage();
            double w=s.getWidth(), h=s.getHeight();
            if(!Double.isFinite(w) || !Double.isFinite(h) || w<=0 || h<=0) return;
            double x=Double.isFinite(s.getX()) ? s.getX() : -1;
            double y=Double.isFinite(s.getY()) ? s.getY() : -1;
            DesktopSettings.saveWindow(x, y, w, h);
        }catch(Exception ignored){}
    }
    private void confirmExit(Stage stage){
        Alert alert=new Alert(Alert.AlertType.CONFIRMATION);
        alert.setTitle("Exit Car Rental Desktop?");
        alert.setHeaderText(null);
        alert.setContentText("Unsaved form data in the browser may be lost.");
        alert.getButtonTypes().setAll(ButtonType.YES,ButtonType.NO);
        alert.showAndWait().ifPresent(b->{ if(b==ButtonType.YES){ explicitExit=true; Platform.exit(); } });
    }
    private void waitUntilReady(Duration timeout) throws Exception {
        long deadline=System.nanoTime()+timeout.toNanos();
        while(System.nanoTime()<deadline){
            if(lifecycle.isShuttingDown()) throw new IllegalStateException("Shutting down");
            try{
                HttpURLConnection c=(HttpURLConnection)new URL("http://127.0.0.1:"+port+"/api/ready").openConnection();
                c.setConnectTimeout(1000); c.setReadTimeout(1000);
                if(c.getResponseCode()<500) return;
            }catch(Exception ignored){}
            Thread.sleep(500);
        }
        throw new IllegalStateException("Backend did not become ready within "+timeout);
    }
    private void showSingleInstanceMessage(Stage stage){
        Alert alert=new Alert(Alert.AlertType.WARNING);
        alert.setTitle("Car Rental Desktop is already running");
        alert.setHeaderText(null);
        alert.setContentText("Another instance is already running. Please use the running instance (check the taskbar / system tray).");
        alert.showAndWait();
        Platform.exit();
    }

    @Override public void stop(){
        log.info("Desktop stop: shutting down Spring Boot");
        persistWindow();
        try{ if(tray!=null) tray.remove(); }catch(Exception ignored){}
        try{ if(springContext!=null) springContext.close(); }catch(Exception ignored){}
        try{ if(lifecycle!=null) lifecycle.beginShutdown(); }catch(Exception ignored){}
    }
}
