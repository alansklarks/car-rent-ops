package com.example.carrental.entity;
import com.example.carrental.enums.Role;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="users")
public class User {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false, unique=true) public String username;
    @Column(nullable=false) public String passwordHash;
    public String displayName;
    public String email;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public Role role = Role.EMPLOYEE;
    public boolean enabled = true;
    public LocalDateTime lastLoginAt;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();
    @PreUpdate public void preUpdate(){ updatedAt = LocalDateTime.now(); }
}
