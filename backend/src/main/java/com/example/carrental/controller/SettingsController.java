package com.example.carrental.controller;
import com.example.carrental.service.SettingsService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {
    private final SettingsService settings;
    public SettingsController(SettingsService settings){this.settings=settings;}

    @GetMapping public Map<String,String> get(){ return settings.getAll(); }

    @PutMapping
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public Map<String,String> update(@RequestBody Map<String,String> values){ return settings.update(values); }
}
