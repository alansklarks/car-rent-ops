package com.example.carrental.entity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name="expenses")
public class Expense {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false) public String category; // MAINTENANCE, INSURANCE, FUEL, OPERATIONS, OTHER
    @Column(length=2000) public String description;
    @Column(nullable=false) public BigDecimal amount = BigDecimal.ZERO;
    @Column(nullable=false) public LocalDateTime incurredAt = LocalDateTime.now();
    @ManyToOne @JoinColumn(name="vehicle_id") public Vehicle vehicle;
    public String vendor;
    @Column(length=2000) public String notes;
    public String createdBy;
    public LocalDateTime createdAt = LocalDateTime.now();
}
