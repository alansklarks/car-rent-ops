package com.example.carrental.entity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name="services")
public class AdditionalService {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false, unique=true) public String name;
    @Column(length=1000) public String description;
    @Column(nullable=false) public BigDecimal price = BigDecimal.ZERO;
    public boolean active = true;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();
    @PreUpdate public void preUpdate(){ updatedAt = LocalDateTime.now(); }
}
