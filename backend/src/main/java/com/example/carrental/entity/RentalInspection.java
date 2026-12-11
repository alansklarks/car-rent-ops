package com.example.carrental.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="rental_inspections")
public class RentalInspection {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="rental_id", nullable=false) public Rental rental;
    @Column(nullable=false) public String inspectionType; // PICKUP, RETURN
    public Long mileage;
    public Integer fuelLevelPercent;
    @Column(length=2000) public String conditionNotes;
    @Column(length=2000) public String photoPaths;
    @Column(length=2000) public String damages;
    public LocalDateTime recordedAt = LocalDateTime.now();
    public String recordedBy;
}
