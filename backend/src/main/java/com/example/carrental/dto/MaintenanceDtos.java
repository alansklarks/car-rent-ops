package com.example.carrental.dto;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
public final class MaintenanceDtos {
    private MaintenanceDtos(){}
    public record MaintenanceRequest(@NotNull Long vehicleId, @NotBlank String maintenanceType,
        String description, String serviceProvider, @DecimalMin(value="0.00") BigDecimal cost,
        LocalDate performedDate, Long mileage, LocalDate nextMaintenanceDate, Long nextMaintenanceMileage,
        String status, String notes) {}
    public record MaintenanceDto(Long id, Long vehicleId, String vehicleLabel, String maintenanceType,
        String description, String serviceProvider, BigDecimal cost, LocalDate performedDate, Long mileage,
        LocalDate nextMaintenanceDate, Long nextMaintenanceMileage, String status, String notes) {}
    public record ServiceRequest(@NotBlank String name, String description, @NotNull @DecimalMin("0.00") BigDecimal price, Boolean active) {}
    public record ServiceDto(Long id, String name, String description, BigDecimal price, boolean active) {}
}
