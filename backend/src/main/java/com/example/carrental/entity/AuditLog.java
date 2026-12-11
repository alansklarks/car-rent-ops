package com.example.carrental.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="audit_logs")
public class AuditLog {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    public String username;
    @Column(nullable=false) public String action;
    public String entityType;
    public Long entityId;
    @Column(length=4000) public String details;
    public LocalDateTime createdAt = LocalDateTime.now();
}
