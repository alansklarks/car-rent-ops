package com.example.carrental.desktop;
import com.example.carrental.config.AppPaths;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.io.IOException;
import java.nio.channels.*;
import java.nio.file.*;
import java.util.concurrent.*;

public class ApplicationLifecycleManager {
    private static final Logger log = LoggerFactory.getLogger(ApplicationLifecycleManager.class);
    private FileChannel lockChannel;
    private FileLock lock;
    private final ExecutorService background = Executors.newCachedThreadPool(r -> { Thread t=new Thread(r,"desktop-bg"); t.setDaemon(true); return t; });
    private volatile boolean shuttingDown=false;

    public boolean acquireSingleInstanceLock(AppPaths paths){
        try{
            Path lockFile=paths.configDir().resolve("app.lock");
            Files.createDirectories(lockFile.getParent());
            lockChannel=FileChannel.open(lockFile, StandardOpenOption.CREATE, StandardOpenOption.WRITE);
            lock=lockChannel.tryLock();
            if(lock==null){ log.warn("Another instance is already running (lock {})", lockFile); return false; }
            return true;
        }catch(IOException e){ log.warn("Could not acquire instance lock, assuming single instance: {}",e.getMessage()); return true; }
    }
    public ExecutorService executor(){ return background; }
    public boolean isShuttingDown(){ return shuttingDown; }
    public void beginShutdown(){
        shuttingDown=true;
        background.shutdownNow();
        try{ if(lock!=null) lock.release(); if(lockChannel!=null) lockChannel.close(); }catch(IOException ignored){}
    }
}
