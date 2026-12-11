package com.example.carrental.entity;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
@Entity @Table(name="customers", indexes={@Index(name="idx_customer_name", columnList="first_name,last_name"), @Index(name="idx_customer_email", columnList="email")})
public class Customer {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false) public String firstName;
    @Column(nullable=false) public String lastName;
    public String phone;
    public String email;
    public String personalId;
    public LocalDate dateOfBirth;
    @Column(length=1000) public String address;
    public String drivingLicenseNumber;
    public LocalDate drivingLicenseIssueDate;
    public LocalDate drivingLicenseExpirationDate;
    public String identityDocumentPath;
    public String drivingLicenseDocumentPath;
    @Column(length=2000) public String notes;
    public boolean archived = false;
    public LocalDateTime registrationDate = LocalDateTime.now();
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();
    @PreUpdate public void preUpdate(){ updatedAt = LocalDateTime.now(); }
    public String fullName(){ return (firstName==null?"":firstName)+" "+(lastName==null?"":lastName); }
}
