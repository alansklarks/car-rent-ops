package com.example.carrental.desktop;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.awt.*;
import java.awt.event.*;
import java.awt.image.BufferedImage;
import java.util.function.Consumer;

public class SystemTrayManager {
    private static final Logger log = LoggerFactory.getLogger(SystemTrayManager.class);
    private TrayIcon trayIcon;
    private boolean available=false;
    private final Runnable onOpen;
    private final Runnable onExit;
    private final Consumer<String> onNavigate; // route path e.g. /vehicles

    public SystemTrayManager(Runnable onOpen, Runnable onExit, Consumer<String> onNavigate){
        this.onOpen=onOpen; this.onExit=onExit; this.onNavigate=onNavigate;
    }

    public synchronized boolean init(){
        if(!SystemTray.isSupported()){ log.info("SystemTray not supported on this platform; window controls remain available"); return false; }
        try{
            PopupMenu menu=new PopupMenu();
            menu.add(new MenuItem("Open Application")).addActionListener(e->onOpen.run());
            menu.add(new MenuItem("Dashboard")).addActionListener(e->onNavigate.accept("/dashboard"));
            menu.add(new MenuItem("New Reservation")).addActionListener(e->onNavigate.accept("/reservations/new"));
            menu.add(new MenuItem("New Rental")).addActionListener(e->onNavigate.accept("/rentals/new"));
            menu.add(new MenuItem("Available Vehicles")).addActionListener(e->onNavigate.accept("/vehicles?status=AVAILABLE"));
            menu.add(new MenuItem("Active Rentals")).addActionListener(e->onNavigate.accept("/rentals?status=ACTIVE"));
            menu.add(new MenuItem("Notifications")).addActionListener(e->onNavigate.accept("/notifications"));
            menu.add(new MenuItem("Backup Database")).addActionListener(e->onNavigate.accept("/settings#backup"));
            menu.add(new MenuItem("Settings")).addActionListener(e->onNavigate.accept("/settings"));
            menu.add(new MenuItem("About")).addActionListener(e->onNavigate.accept("/settings#about"));
            menu.addSeparator();
            MenuItem exit=new MenuItem("Exit Application"); exit.addActionListener(e->onExit.run()); menu.add(exit);

            trayIcon=new TrayIcon(createIconImage(),"Car Rental Desktop",menu);
            trayIcon.setToolTip("Car Rental Desktop");
            trayIcon.setImageAutoSize(true);
            trayIcon.addActionListener(e->onOpen.run()); // single click restore (double-click also fires action on most platforms)
            trayIcon.addMouseListener(new MouseAdapter(){
                @Override public void mouseClicked(MouseEvent e){ if(e.getClickCount()==2) onOpen.run(); }
            });
            SystemTray.getSystemTray().add(trayIcon);
            available=true;
            log.info("System tray initialised");
            return true;
        }catch(Exception e){ log.warn("System tray init failed: {}",e.getMessage()); return false; }
    }
    public boolean isAvailable(){ return available; }
    public void displayMessage(String title,String message){
        if(available&&trayIcon!=null) trayIcon.displayMessage(title,message,TrayIcon.MessageType.INFO);
    }
    public synchronized void remove(){
        if(available&&trayIcon!=null){ try{ SystemTray.getSystemTray().remove(trayIcon); }catch(Exception ignored){} available=false; }
    }
    private Image createIconImage(){
        BufferedImage img=new BufferedImage(16,16,BufferedImage.TYPE_INT_ARGB);
        Graphics2D g=img.createGraphics();
        g.setColor(new Color(37,99,235)); g.fillRoundRect(0,0,16,16,4,4);
        g.setColor(Color.WHITE); g.setFont(new Font("SansSerif",Font.BOLD,10)); g.drawString("C",4,12);
        g.dispose();
        return img;
    }
}
