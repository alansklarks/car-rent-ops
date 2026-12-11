package com.example.carrental.entity;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
@Entity @Table(name="vehicle_documents")
public class VehicleDocument {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="vehicle_id", nullable=false) public Vehicle vehicle;
    @Column(nullable=false) public String documentType; // REGISTRATION, INSURANCE, INSPECTION, OTHER
    @Column(nullable=false) public String filePath;
    public LocalDate expirationDate;
    @Column(length=1000) public String notes;
    public LocalDateTime createdAt = LocalDateTime.now();
}
