package com.example.carrental.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="vehicle_images")
public class VehicleImage {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="vehicle_id", nullable=false) public Vehicle vehicle;
    @Column(nullable=false) public String filePath;
    public boolean primaryImage = false;
    public LocalDateTime createdAt = LocalDateTime.now();
}
