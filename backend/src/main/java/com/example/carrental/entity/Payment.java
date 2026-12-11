package com.example.carrental.entity;
import com.example.carrental.enums.PaymentMethod;
import com.example.carrental.enums.PaymentType;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name="payments")
public class Payment {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne @JoinColumn(name="rental_id") public Rental rental;
    @ManyToOne @JoinColumn(name="reservation_id") public Reservation reservation;
    @ManyToOne(optional=false) @JoinColumn(name="customer_id", nullable=false) public Customer customer;
    @Column(nullable=false) public BigDecimal amount = BigDecimal.ZERO;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public PaymentMethod method = PaymentMethod.CASH;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public PaymentType type = PaymentType.RENTAL_PAYMENT;
    public String reference;
    @Column(length=1000) public String notes;
    @Column(nullable=false) public LocalDateTime paidAt = LocalDateTime.now();
    public String recordedBy;
    public LocalDateTime createdAt = LocalDateTime.now();
}
