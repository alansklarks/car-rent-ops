package com.example.carrental.controller;
import com.example.carrental.dto.VehicleDtos.*;
import com.example.carrental.enums.VehicleStatus;
import com.example.carrental.service.*;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {
    private final VehicleService vehicles;
    private final RentalService rentals;
    private final DocumentService documents;
    private final MaintenanceService maintenance;
    public VehicleController(VehicleService vehicles, RentalService rentals, DocumentService documents, MaintenanceService maintenance){
        this.vehicles=vehicles; this.rentals=rentals; this.documents=documents; this.maintenance=maintenance;
    }

    @GetMapping public List<VehicleDto> list(@RequestParam(required=false) String search,
                                             @RequestParam(defaultValue="false") boolean includeArchived){
        return vehicles.list(search, includeArchived);
    }
    @GetMapping("/{id}") public VehicleDto get(@PathVariable Long id){ return vehicles.get(id); }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public VehicleDto create(@Valid @RequestBody VehicleRequest req){ return vehicles.create(req); }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public VehicleDto update(@PathVariable Long id, @Valid @RequestBody VehicleRequest req){ return vehicles.update(id,req); }

    @PostMapping("/{id}/archive")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public VehicleDto archive(@PathVariable Long id){ return vehicles.archive(id); }

    @PostMapping("/{id}/restore")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public VehicleDto restore(@PathVariable Long id){ return vehicles.restore(id); }

    @PostMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public VehicleDto status(@PathVariable Long id, @RequestBody Map<String,String> body){
        return vehicles.changeStatus(id, VehicleStatus.valueOf(body.get("status")));
    }

    @GetMapping("/{id}/rentals") public List<?> rentalHistory(@PathVariable Long id){ return rentals.list(null).stream().filter(r->r.vehicleId().equals(id)).toList(); }
    @GetMapping("/{id}/maintenance") public List<?> maintenanceHistory(@PathVariable Long id){ return maintenance.byVehicle(id); }
    @GetMapping("/{id}/revenue") public Map<String,Object> revenue(@PathVariable Long id){
        var rs=rentals.list(null).stream().filter(r->r.vehicleId().equals(id)).toList();
        var total=rs.stream().map(r->r.totalAmount()).reduce(java.math.BigDecimal.ZERO,java.math.BigDecimal::add);
        return Map.of("vehicleId",id,"rentals",rs.size(),"totalRevenue",total);
    }

    @PostMapping(value="/{id}/photos", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public Map<String,Object> uploadPhoto(@PathVariable Long id, @RequestParam("file") MultipartFile file,
        @RequestParam(defaultValue="false") boolean primary){ return documents.uploadVehiclePhoto(id,file,primary); }

    @GetMapping("/{id}/photos") public List<Map<String,Object>> photos(@PathVariable Long id){ return documents.vehiclePhotos(id); }

    @PostMapping(value="/{id}/documents", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public DocumentDto uploadDocument(@PathVariable Long id, @RequestParam("file") MultipartFile file,
        @RequestParam(defaultValue="OTHER") String type, @RequestParam(required=false) String expirationDate,
        @RequestParam(required=false) String notes){
        LocalDate exp=expirationDate==null||expirationDate.isBlank()?null:LocalDate.parse(expirationDate);
        return documents.uploadVehicleDocument(id,file,type,exp,notes);
    }
    @GetMapping("/{id}/documents") public List<DocumentDto> documents(@PathVariable Long id){ return documents.vehicleDocuments(id); }
}
