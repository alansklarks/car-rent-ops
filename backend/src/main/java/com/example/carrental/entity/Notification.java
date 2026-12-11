package com.example.carrental.entity;
import com.example.carrental.enums.NotificationType;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="notifications")
public class Notification {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public NotificationType type = NotificationType.SYSTEM;
    @Column(nullable=false) public String title;
    @Column(length=2000) public String message;
    public String entityType;
    public Long entityId;
    public boolean readFlag = false;
    public LocalDateTime createdAt = LocalDateTime.now();
}
