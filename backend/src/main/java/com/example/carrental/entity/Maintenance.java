package com.example.carrental.entity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
@Entity @Table(name="maintenance")
public class Maintenance {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="vehicle_id", nullable=false) public Vehicle vehicle;
    @Column(nullable=false) public String maintenanceType; // OIL_CHANGE, TIRE_CHANGE, INSPECTION, REPAIR, INSURANCE, REGISTRATION, OTHER
    @Column(length=2000) public String description;
    public String serviceProvider;
    public BigDecimal cost = BigDecimal.ZERO;
    public LocalDate performedDate;
    public Long mileage;
    public LocalDate nextMaintenanceDate;
    public Long nextMaintenanceMileage;
    @Column(nullable=false) public String status = "SCHEDULED"; // SCHEDULED, COMPLETED, CANCELLED
    @Column(length=2000) public String notes;
    public LocalDateTime createdAt = LocalDateTime.now();
}
