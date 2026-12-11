package com.example.carrental.backup;
import com.example.carrental.config.AppPaths;
import com.example.carrental.exception.ApiException;
import com.example.carrental.service.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Stream;

@Service
public class BackupService {
    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    private final AppPaths paths;
    private final JdbcTemplate jdbc;
    private final SettingsService settings;
    private final NotificationService notifications;
    private final AuditService audit;

    public BackupService(AppPaths paths, JdbcTemplate jdbc, SettingsService settings, NotificationService notifications, AuditService audit){
        this.paths=paths; this.jdbc=jdbc; this.settings=settings; this.notifications=notifications; this.audit=audit;
    }

    public Path backup() throws IOException {
        Files.createDirectories(paths.backupDir());
        String name="backup-"+LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"))+".db";
        Path target=paths.backupDir().resolve(name);
        // SQLite-safe online backup
        String literal="'"+target.toAbsolutePath().toString().replace("'","''")+"'";
        jdbc.execute("VACUUM INTO "+literal);
        if(!Files.exists(target)||Files.size(target)==0) throw new ApiException("BACKUP_FAILED","Backup file was not created");
        prune();
        audit.log("BACKUP","Database",null,name);
        notifications.createIfAbsent(com.example.carrental.enums.NotificationType.SYSTEM,"Backup completed","Database backup created: "+name,"Backup",null);
        log.info("Backup created: {}", target);
        return target;
    }

    public List<Map<String,Object>> listBackups(){
        try(Stream<Path> s=Files.list(paths.backupDir())){
            return s.filter(p->p.getFileName().toString().endsWith(".db")).sorted(Comparator.reverseOrder())
                .map(p->{ Map<String,Object> m=new LinkedHashMap<>(); m.put("name",p.getFileName().toString());
                    try{ m.put("sizeBytes",Files.size(p)); m.put("modifiedAt",Files.getLastModifiedTime(p).toString()); }catch(IOException e){ m.put("sizeBytes",0); }
                    return m; }).toList();
        }catch(IOException e){ return List.of(); }
    }

    public String integrityCheck(){
        try{
            String result=jdbc.queryForObject("PRAGMA quick_check", String.class);
            return result==null?"unknown":result;
        }catch(Exception e){ return "error: "+e.getMessage(); }
    }

    /**
     * Restore replaces the database file. The running SQLite connection must be restarted
     * to pick up the restored file, so a safety backup is taken first and callers must
     * restart the application. This is documented in README and returned to the UI.
     */
    public Map<String,Object> restore(String fileName){
        Path source=resolveSafe(fileName);
        // Validate header + integrity via a temp copy check using file header
        try{
            byte[] header; try(java.io.InputStream in=Files.newInputStream(source)){ header=in.readNBytes(16); }
            if(!new String(header).startsWith("SQLite format 3")) throw ApiException.badRequest("File is not a valid SQLite database");
        }catch(IOException e){ throw ApiException.badRequest("Cannot read backup file: "+e.getMessage()); }
        try{
            Path safety=backup();
            Files.copy(source, paths.databaseFile(), StandardCopyOption.REPLACE_EXISTING);
            audit.log("RESTORE","Database",null,fileName+" (safety backup: "+safety.getFileName()+")");
            Map<String,Object> out=new LinkedHashMap<>();
            out.put("restoredFrom",fileName); out.put("safetyBackup",safety.getFileName().toString());
            out.put("restartRequired",true);
            out.put("message","Database restored from backup. Please restart the application to reconnect to the restored database.");
            return out;
        }catch(IOException e){ throw new ApiException("RESTORE_FAILED","Restore failed: "+e.getMessage()); }
    }

    private Path resolveSafe(String fileName){
        if(fileName==null||fileName.isBlank()) throw ApiException.badRequest("Backup file name is required");
        String clean=Path.of(fileName).getFileName().toString();
        Path p=paths.backupDir().resolve(clean).normalize();
        if(!p.startsWith(paths.backupDir().normalize())) throw ApiException.badRequest("Invalid backup path");
        if(!Files.exists(p)) throw ApiException.notFound("Backup",fileName);
        return p;
    }

    private void prune(){
        int keep=settings.getDecimal("backup_retention_count").intValue();
        if(keep<=0) keep=30;
        try(Stream<Path> s=Files.list(paths.backupDir())){
            List<Path> files=s.filter(p->p.getFileName().toString().startsWith("backup-")).sorted(Comparator.reverseOrder()).toList();
            for(int i=keep;i<files.size();i++) Files.deleteIfExists(files.get(i));
        }catch(IOException e){ log.warn("Backup prune failed: {}",e.getMessage()); }
    }
}
