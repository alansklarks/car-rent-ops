package com.example.carrental.entity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name="rental_damages")
public class RentalDamage {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="rental_id", nullable=false) public Rental rental;
    @Column(length=2000) public String description;
    public BigDecimal cost = BigDecimal.ZERO;
    public LocalDateTime createdAt = LocalDateTime.now();
}
