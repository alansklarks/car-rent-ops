package com.example.carrental.controller;
import com.example.carrental.backup.BackupService;
import com.example.carrental.config.AppPaths;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api")
public class SystemController {
    private final BackupService backups;
    private final AppPaths paths;
    public SystemController(BackupService backups, AppPaths paths){this.backups=backups;this.paths=paths;}

    @GetMapping("/health")
    public Map<String,Object> health(){
        return Map.of("status","UP","timestamp",LocalDateTime.now().toString(),"database",paths.databaseFile().toString());
    }
    @GetMapping("/ready")
    public Map<String,Object> ready(){
        String integrity=backups.integrityCheck();
        return Map.of("ready","ok".equalsIgnoreCase(integrity),"integrity",integrity,"timestamp",LocalDateTime.now().toString());
    }
}
