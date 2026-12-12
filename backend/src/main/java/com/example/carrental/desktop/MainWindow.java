package com.example.carrental.desktop;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.*;
import javafx.scene.layout.*;
import javafx.stage.Stage;

public class MainWindow {
    private final Stage stage;
    private final WebViewManager webViewManager;
    private final Label statusLabel=new Label("Starting backend…");
    private final ProgressIndicator progress=new ProgressIndicator();

    public MainWindow(Stage stage, WebViewManager webViewManager){
        this.stage=stage; this.webViewManager=webViewManager;
        stage.setTitle("Car Rental Desktop");
        stage.setMinWidth(1024); stage.setMinHeight(640);
        stage.setWidth(1280); stage.setHeight(800);
        // Icon is set via jpackage / OS launcher; a JavaFX image icon can be added from resources if present.
        VBox loading=new VBox(12, new Label("Car Rental Desktop"), progress, statusLabel);
        loading.setAlignment(Pos.CENTER);
        StackPane root=new StackPane(loading, webViewManager.container());
        webViewManager.container().setVisible(false);
        Scene scene=new Scene(root,1280,800);
        stage.setScene(scene);
    }
    public void setStatus(String text){ statusLabel.setText(text); }
    public void showWebView(){
        webViewManager.container().setVisible(true);
        stage.getScene().getRoot().lookupAll(".progress-indicator").forEach(n->n.setVisible(false));
        statusLabel.setVisible(false); progress.setVisible(false);
        // Do not stage.show() here: initial visibility is decided in
        // DesktopApplication.start() (start-minimized starts hidden in tray).
    }
    public void showError(String message){
        statusLabel.setText(message);
        progress.setVisible(false);
        Button retry=new Button("Reload");
        retry.setOnAction(e->webViewManager.reload());
        stage.show();
    }
    public Stage stage(){ return stage; }
}
