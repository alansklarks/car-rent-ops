package com.example.carrental.entity;
import com.example.carrental.enums.RentalStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
@Entity @Table(name="rentals", indexes={@Index(name="idx_rental_vehicle_dates", columnList="vehicle_id,start_at,planned_return_at"), @Index(name="idx_rental_status", columnList="status")})
public class Rental {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(unique=true) public String code;
    @ManyToOne @JoinColumn(name="reservation_id") public Reservation reservation;
    @ManyToOne(optional=false) @JoinColumn(name="customer_id", nullable=false) public Customer customer;
    @ManyToOne(optional=false) @JoinColumn(name="vehicle_id", nullable=false) public Vehicle vehicle;
    @Column(nullable=false) public LocalDateTime startAt;
    @Column(nullable=false) public LocalDateTime plannedReturnAt;
    public LocalDateTime actualReturnAt;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public RentalStatus status = RentalStatus.ACTIVE;
    public Long startMileage;
    public Long returnMileage;
    public Integer startFuelLevelPercent;
    public Integer returnFuelLevelPercent;
    @Column(length=2000) public String pickupCondition;
    @Column(length=2000) public String returnCondition;
    public String pickupPhotoPaths;
    public String returnPhotoPaths;
    public String agreementPath;
    public String signaturePath;
    // Charges (exact decimals)
    public BigDecimal baseAmount = BigDecimal.ZERO;
    public BigDecimal discountAmount = BigDecimal.ZERO;
    public BigDecimal taxRatePercent = BigDecimal.ZERO;
    public BigDecimal taxAmount = BigDecimal.ZERO;
    public BigDecimal servicesTotal = BigDecimal.ZERO;
    public BigDecimal lateFee = BigDecimal.ZERO;
    public BigDecimal mileageFee = BigDecimal.ZERO;
    public BigDecimal fuelFee = BigDecimal.ZERO;
    public BigDecimal damageFee = BigDecimal.ZERO;
    public BigDecimal additionalFee = BigDecimal.ZERO;
    public BigDecimal depositAmount = BigDecimal.ZERO;
    public BigDecimal depositApplied = BigDecimal.ZERO;
    public BigDecimal totalAmount = BigDecimal.ZERO;
    public BigDecimal amountPaid = BigDecimal.ZERO;
    public BigDecimal outstandingBalance = BigDecimal.ZERO;
    @Column(length=2000) public String notes;
    public String createdBy;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();
    @PreUpdate public void preUpdate(){ updatedAt = LocalDateTime.now(); }
}
