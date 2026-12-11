package com.example.carrental.dto;
import com.example.carrental.enums.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
public final class VehicleDtos {
    private VehicleDtos(){}
    public record VehicleRequest(
        @NotBlank String registrationNumber, String vin,
        @NotBlank String manufacturer, @NotBlank String model,
        Integer productionYear, VehicleCategory category, String color,
        FuelType fuelType, Transmission transmission, Integer seats,
        Long mileage, Integer engineCapacityCc, LocalDate purchaseDate,
        @DecimalMin("0.00") BigDecimal purchasePrice,
        @NotNull @DecimalMin("0.00") BigDecimal dailyRentalPrice,
        @DecimalMin("0.00") BigDecimal weeklyRentalPrice,
        @DecimalMin("0.00") BigDecimal monthlyRentalPrice,
        String description, VehicleStatus status,
        LocalDate registrationExpirationDate, LocalDate insuranceExpirationDate,
        LocalDate inspectionExpirationDate, LocalDate nextMaintenanceDate, Long nextMaintenanceMileage) {}
    public record VehicleDto(Long id, String registrationNumber, String vin, String manufacturer, String model,
        Integer productionYear, VehicleCategory category, String color, FuelType fuelType, Transmission transmission,
        Integer seats, Long mileage, Integer engineCapacityCc, LocalDate purchaseDate, BigDecimal purchasePrice,
        BigDecimal dailyRentalPrice, BigDecimal weeklyRentalPrice, BigDecimal monthlyRentalPrice, String description,
        VehicleStatus status, boolean archived, LocalDate registrationExpirationDate, LocalDate insuranceExpirationDate,
        LocalDate inspectionExpirationDate, LocalDate nextMaintenanceDate, Long nextMaintenanceMileage,
        List<String> imagePaths, LocalDateTime createdAt, LocalDateTime updatedAt) {}
    public record DocumentDto(Long id, Long vehicleId, Long customerId, String documentType, String fileName,
        LocalDate expirationDate, String notes, LocalDateTime createdAt) {}
}
