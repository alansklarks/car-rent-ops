package com.example.carrental.desktop;
import java.awt.*;

public class DesktopNotificationService {
    private final SystemTrayManager tray;
    public DesktopNotificationService(SystemTrayManager tray){this.tray=tray;}
    public void notify(String title, String message){
        if(tray!=null && tray.isAvailable()) tray.displayMessage(title,message);
        else System.out.println("[notification] "+title+": "+message);
    }
}
