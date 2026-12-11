package com.example.carrental.entity;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity @Table(name="reservation_services")
public class ReservationServiceLink {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="reservation_id", nullable=false) public Reservation reservation;
    @ManyToOne(optional=false) @JoinColumn(name="service_id", nullable=false) public AdditionalService service;
    public BigDecimal priceSnapshot = BigDecimal.ZERO;
    public Integer quantity = 1;
}
