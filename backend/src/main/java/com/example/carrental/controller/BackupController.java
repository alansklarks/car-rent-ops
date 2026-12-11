package com.example.carrental.controller;
import com.example.carrental.backup.BackupService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.io.IOException;
import java.util.*;

@RestController
@RequestMapping("/api/backup")
@PreAuthorize("hasRole('ADMINISTRATOR')")
public class BackupController {
    private final BackupService backups;
    public BackupController(BackupService backups){this.backups=backups;}

    @PostMapping public Map<String,Object> create() throws IOException {
        var f=backups.backup();
        return Map.of("name",f.getFileName().toString(),"path",f.toString(),"sizeBytes",java.nio.file.Files.size(f));
    }
    @GetMapping public List<Map<String,Object>> list(){ return backups.listBackups(); }
    @GetMapping("/integrity") public Map<String,Object> integrity(){ return Map.of("quickCheck",backups.integrityCheck()); }
    @PostMapping("/restore") public Map<String,Object> restore(@RequestBody Map<String,String> body){ return backups.restore(body.get("fileName")); }
}
