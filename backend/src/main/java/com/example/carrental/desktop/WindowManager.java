package com.example.carrental.desktop;
import javafx.stage.Stage;

public class WindowManager {
    private final Stage stage;
    private boolean minimizeToTray=true;
    public WindowManager(Stage stage){this.stage=stage;}
    public void show(){ stage.show(); stage.toFront(); }
    public void hide(){ stage.hide(); }
    public boolean isVisible(){ return stage.isShowing(); }
    public void setMinimizeToTray(boolean v){ minimizeToTray=v; }
    public boolean isMinimizeToTray(){ return minimizeToTray; }
    public Stage stage(){ return stage; }
}
