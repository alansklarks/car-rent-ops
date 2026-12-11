package com.example.carrental.desktop;
import javafx.concurrent.Worker;
import javafx.scene.layout.StackPane;
import javafx.scene.web.WebEngine;
import javafx.scene.web.WebView;
import netscape.javascript.JSObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.awt.Desktop;
import java.net.URI;
import java.util.Set;

public class WebViewManager {
    private static final Logger log = LoggerFactory.getLogger(WebViewManager.class);
    private final WebView webView=new WebView();
    private final StackPane container=new StackPane();
    private final String allowedOrigin; // http://127.0.0.1:port
    private final boolean debug;

    public WebViewManager(int port, boolean debug){
        this.allowedOrigin="http://127.0.0.1:"+port;
        this.debug=debug;
        WebEngine engine=webView.getEngine();
        engine.setJavaScriptEnabled(true);
        if(debug){ engine.setConfirmHandler(msg->true); }
        engine.getLoadWorker().stateProperty().addListener((obs,old,nw)->{
            log.info("WebView load state {} location={}",nw,engine.getLocation());
            if(nw==Worker.State.FAILED){
                Throwable ex=engine.getLoadWorker().getException();
                log.error("WebView load failed",ex);
            }
            if(nw==Worker.State.SUCCEEDED){
                // No unrestricted JS bridge is exposed (PLAN 3.4). Only a narrow read-only status probe if needed.
                try{
                    Object win=engine.executeScript("window");
                    if(win instanceof JSObject js && debug){
                        // intentionally not exposing Java objects in production; debug hook only logs title
                        log.debug("Page title: {}", js.getMember("document"));
                    }
                }catch(Exception ignored){}
            }
        });
        engine.locationProperty().addListener((obs,old,nw)->{
            if(nw==null) return;
            if(!isTrusted(nw)){
                log.warn("Blocked navigation to untrusted URL: {}",nw);
                engine.load(allowedOrigin+"/");
                if(nw.startsWith("http://")||nw.startsWith("https://")){
                    try{ if(Desktop.isDesktopSupported()) Desktop.getDesktop().browse(new URI(nw)); }catch(Exception e){ log.warn("Open external failed: {}",e.getMessage()); }
                }
            }
        });
        // JS console errors
        engine.setOnAlert(e->{ log.info("JS alert: {}", e.getData()); e.consume(); });
        container.getChildren().add(webView);
    }

    private boolean isTrusted(String url){
        return url.startsWith(allowedOrigin) || url.startsWith("http://localhost:") || url.equals("about:blank");
    }
    private static final Set<String> TRUSTED_PREFIXES=Set.of();

    public void load(String url){ webView.getEngine().load(url); }
    public void reload(){ webView.getEngine().reload(); }
    public void navigateToRoute(String route){
        // React Router uses history API; simplest pack-compatible approach is full load of the route
        String target=allowedOrigin+route;
        webView.getEngine().load(target);
    }
    public WebView webView(){ return webView; }
    public StackPane container(){ return container; }
    public WebEngine engine(){ return webView.getEngine(); }
}
