package com.example.carrental.entity;
import com.example.carrental.enums.ReservationStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
@Entity @Table(name="reservations", indexes={@Index(name="idx_res_vehicle_dates", columnList="vehicle_id,pickup_at,return_at"), @Index(name="idx_res_status", columnList="status")})
public class Reservation {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(unique=true) public String code;
    @ManyToOne(optional=false) @JoinColumn(name="customer_id", nullable=false) public Customer customer;
    @ManyToOne(optional=false) @JoinColumn(name="vehicle_id", nullable=false) public Vehicle vehicle;
    @Column(nullable=false) public LocalDateTime pickupAt;
    @Column(nullable=false) public LocalDateTime returnAt;
    public String pickupLocation;
    public String returnLocation;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public ReservationStatus status = ReservationStatus.PENDING;
    public BigDecimal dailyPriceSnapshot;
    public BigDecimal rentalAmount = BigDecimal.ZERO;
    public BigDecimal discountAmount = BigDecimal.ZERO;
    public BigDecimal taxRatePercent = BigDecimal.ZERO;
    public BigDecimal taxAmount = BigDecimal.ZERO;
    public BigDecimal servicesTotal = BigDecimal.ZERO;
    public BigDecimal depositAmount = BigDecimal.ZERO;
    public BigDecimal totalAmount = BigDecimal.ZERO;
    @Column(length=2000) public String notes;
    @OneToMany(mappedBy="reservation", cascade=CascadeType.ALL, orphanRemoval=true, fetch=FetchType.LAZY)
    public List<ReservationServiceLink> services = new ArrayList<>();
    public String createdBy;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();
    @PreUpdate public void preUpdate(){ updatedAt = LocalDateTime.now(); }
}
