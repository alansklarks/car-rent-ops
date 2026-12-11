package com.example.carrental.service;
import com.example.carrental.dto.VehicleDtos.*;
import com.example.carrental.entity.Vehicle;
import com.example.carrental.enums.VehicleStatus;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class VehicleService {
    private final VehicleRepository repo;
    private final VehicleImageRepository images;
    private final AuditService audit;
    public VehicleService(VehicleRepository repo, VehicleImageRepository images, AuditService audit) {
        this.repo = repo; this.images = images; this.audit = audit;
    }

    public List<VehicleDto> list(String search) { return list(search, false); }

    public List<VehicleDto> list(String search, boolean includeArchived) {
        if (includeArchived) {
            String q = search == null ? "" : search.trim().toLowerCase();
            return repo.findAll().stream()
                .filter(v -> q.isEmpty() || (v.manufacturer + " " + v.model + " " + v.registrationNumber + " " + (v.vin == null ? "" : v.vin)).toLowerCase().contains(q))
                .sorted(java.util.Comparator.comparing((Vehicle v) -> v.manufacturer).thenComparing(v -> v.model))
                .map(this::toDto).toList();
        }
        List<Vehicle> vehicles = (search == null || search.isBlank()) ? repo.findByArchivedFalseOrderByManufacturerAscModelAsc() : repo.search(search);
        return vehicles.stream().map(this::toDto).toList();
    }
    public List<VehicleDto> listAll() { return repo.findAll().stream().map(this::toDto).toList(); }
    public VehicleDto get(Long id) { return toDto(require(id)); }

    @Transactional
    public VehicleDto create(VehicleRequest req) {
        if (repo.existsByRegistrationNumberIgnoreCase(req.registrationNumber()))
            throw ApiException.conflict("Vehicle with registration " + req.registrationNumber() + " already exists");
        Vehicle v = new Vehicle(); apply(v, req); repo.save(v);
        audit.log("CREATE", "Vehicle", v.id, v.registrationNumber);
        return toDto(v);
    }

    @Transactional
    public VehicleDto update(Long id, VehicleRequest req) {
        Vehicle v = require(id);
        if (!v.registrationNumber.equalsIgnoreCase(req.registrationNumber()) && repo.existsByRegistrationNumberIgnoreCase(req.registrationNumber()))
            throw ApiException.conflict("Vehicle with registration " + req.registrationNumber() + " already exists");
        apply(v, req); repo.save(v);
        audit.log("UPDATE", "Vehicle", v.id, v.registrationNumber);
        return toDto(v);
    }

    @Transactional
    public VehicleDto archive(Long id) {
        Vehicle v = require(id); v.archived = true; v.status = VehicleStatus.INACTIVE; repo.save(v);
        audit.log("ARCHIVE", "Vehicle", v.id, v.registrationNumber);
        return toDto(v);
    }

    @Transactional
    public VehicleDto restore(Long id) {
        Vehicle v = require(id); v.archived = false; if (v.status == VehicleStatus.INACTIVE) v.status = VehicleStatus.AVAILABLE; repo.save(v);
        audit.log("RESTORE", "Vehicle", v.id, v.registrationNumber);
        return toDto(v);
    }

    @Transactional
    public VehicleDto changeStatus(Long id, VehicleStatus status) {
        Vehicle v = require(id); v.status = status; repo.save(v);
        audit.log("STATUS", "Vehicle", v.id, String.valueOf(status));
        return toDto(v);
    }

    public Vehicle require(Long id) { return repo.findById(id).orElseThrow(() -> ApiException.notFound("Vehicle", id)); }

    private void apply(Vehicle v, VehicleRequest r) {
        v.registrationNumber = r.registrationNumber().trim().toUpperCase();
        v.vin = r.vin(); v.manufacturer = r.manufacturer(); v.model = r.model();
        v.productionYear = r.productionYear();
        if (r.category() != null) v.category = r.category();
        v.color = r.color();
        if (r.fuelType() != null) v.fuelType = r.fuelType();
        if (r.transmission() != null) v.transmission = r.transmission();
        v.seats = r.seats(); v.mileage = r.mileage() == null ? 0L : r.mileage();
        v.engineCapacityCc = r.engineCapacityCc(); v.purchaseDate = r.purchaseDate();
        v.purchasePrice = r.purchasePrice(); v.dailyRentalPrice = r.dailyRentalPrice();
        v.weeklyRentalPrice = r.weeklyRentalPrice(); v.monthlyRentalPrice = r.monthlyRentalPrice();
        v.description = r.description();
        if (r.status() != null) v.status = r.status();
        v.registrationExpirationDate = r.registrationExpirationDate();
        v.insuranceExpirationDate = r.insuranceExpirationDate();
        v.inspectionExpirationDate = r.inspectionExpirationDate();
        v.nextMaintenanceDate = r.nextMaintenanceDate();
        v.nextMaintenanceMileage = r.nextMaintenanceMileage();
    }

    public VehicleDto toDto(Vehicle v) {
        List<String> paths = images.findByVehicleIdOrderByCreatedAtAsc(v.id).stream().map(i -> i.filePath).toList();
        return new VehicleDto(v.id, v.registrationNumber, v.vin, v.manufacturer, v.model, v.productionYear, v.category,
            v.color, v.fuelType, v.transmission, v.seats, v.mileage, v.engineCapacityCc, v.purchaseDate, v.purchasePrice,
            v.dailyRentalPrice, v.weeklyRentalPrice, v.monthlyRentalPrice, v.description, v.status, v.archived,
            v.registrationExpirationDate, v.insuranceExpirationDate, v.inspectionExpirationDate,
            v.nextMaintenanceDate, v.nextMaintenanceMileage, paths, v.createdAt, v.updatedAt);
    }

    public static String label(Vehicle v) { return v.manufacturer + " " + v.model + " (" + v.registrationNumber + ")"; }
}
