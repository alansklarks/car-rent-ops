package com.example.carrental.controller;
import com.example.carrental.dto.MaintenanceDtos.*;
import com.example.carrental.service.*;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/maintenance")
public class MaintenanceController {
    private final MaintenanceService maintenance;
    private final AdditionalServiceCatalogService services;
    public MaintenanceController(MaintenanceService maintenance, AdditionalServiceCatalogService services){this.maintenance=maintenance;this.services=services;}

    @GetMapping public List<MaintenanceDto> list(){ return maintenance.list(); }
    @GetMapping("/scheduled") public List<MaintenanceDto> scheduled(){ return maintenance.scheduled(); }
    @GetMapping("/by-vehicle/{vehicleId}") public List<MaintenanceDto> byVehicle(@PathVariable Long vehicleId){ return maintenance.byVehicle(vehicleId); }

    @PostMapping @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public MaintenanceDto create(@Valid @RequestBody MaintenanceRequest req){ return maintenance.create(req); }
    @PutMapping("/{id}") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public MaintenanceDto update(@PathVariable Long id, @Valid @RequestBody MaintenanceRequest req){ return maintenance.update(id,req); }
    @PostMapping("/{id}/complete") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public MaintenanceDto complete(@PathVariable Long id, @Valid @RequestBody MaintenanceRequest req){ return maintenance.complete(id,req); }
    @DeleteMapping("/{id}") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public Map<String,String> delete(@PathVariable Long id){ maintenance.delete(id); return Map.of("message","Maintenance deleted"); }

    @GetMapping("/services") public List<ServiceDto> serviceList(){ return services.list(); }
    @GetMapping("/services/active") public List<ServiceDto> activeServices(){ return services.active(); }
    @PostMapping("/services") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public ServiceDto createService(@Valid @RequestBody ServiceRequest req){ return services.create(req); }
    @PutMapping("/services/{id}") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public ServiceDto updateService(@PathVariable Long id, @Valid @RequestBody ServiceRequest req){ return services.update(id,req); }
    @DeleteMapping("/services/{id}") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public Map<String,String> deleteService(@PathVariable Long id){ services.delete(id); return Map.of("message","Service deleted"); }
}
