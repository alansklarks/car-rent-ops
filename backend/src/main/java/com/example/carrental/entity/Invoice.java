package com.example.carrental.entity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
@Entity @Table(name="invoices")
public class Invoice {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false, unique=true) public String number;
    @ManyToOne @JoinColumn(name="rental_id") public Rental rental;
    @ManyToOne(optional=false) @JoinColumn(name="customer_id", nullable=false) public Customer customer;
    public LocalDate issueDate = LocalDate.now();
    public LocalDate dueDate;
    public BigDecimal subtotal = BigDecimal.ZERO;
    public BigDecimal taxAmount = BigDecimal.ZERO;
    public BigDecimal discountAmount = BigDecimal.ZERO;
    public BigDecimal total = BigDecimal.ZERO;
    @Column(nullable=false) public String status = "UNPAID"; // UNPAID, PARTIALLY_PAID, PAID
    public String filePath;
    public LocalDateTime createdAt = LocalDateTime.now();
}
