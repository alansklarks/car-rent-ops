package com.example.carrental.entity;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
@Entity @Table(name="customer_documents")
public class CustomerDocument {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="customer_id", nullable=false) public Customer customer;
    @Column(nullable=false) public String documentType; // IDENTITY, DRIVING_LICENSE, OTHER
    @Column(nullable=false) public String filePath;
    public LocalDate expirationDate;
    @Column(length=1000) public String notes;
    public LocalDateTime createdAt = LocalDateTime.now();
}
