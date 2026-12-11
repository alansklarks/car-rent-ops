package com.example.carrental.entity;
import com.example.carrental.enums.*;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
@Entity @Table(name="vehicles", indexes={@Index(name="idx_vehicle_reg", columnList="registration_number"), @Index(name="idx_vehicle_status", columnList="status")})
public class Vehicle {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false, unique=true) public String registrationNumber;
    public String vin;
    @Column(nullable=false) public String manufacturer;
    @Column(nullable=false) public String model;
    public Integer productionYear;
    @Enumerated(EnumType.STRING) public VehicleCategory category = VehicleCategory.ECONOMY;
    public String color;
    @Enumerated(EnumType.STRING) public FuelType fuelType = FuelType.PETROL;
    @Enumerated(EnumType.STRING) public Transmission transmission = Transmission.AUTOMATIC;
    public Integer seats;
    public Long mileage = 0L;
    public Integer engineCapacityCc;
    public LocalDate purchaseDate;
    public BigDecimal purchasePrice;
    @Column(nullable=false) public BigDecimal dailyRentalPrice = BigDecimal.ZERO;
    public BigDecimal weeklyRentalPrice;
    public BigDecimal monthlyRentalPrice;
    @Column(length=2000) public String description;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public VehicleStatus status = VehicleStatus.AVAILABLE;
    public boolean archived = false;
    public LocalDate registrationExpirationDate;
    public LocalDate insuranceExpirationDate;
    public LocalDate inspectionExpirationDate;
    public LocalDate nextMaintenanceDate;
    public Long nextMaintenanceMileage;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();
    @PreUpdate public void preUpdate(){ updatedAt = LocalDateTime.now(); }
}
