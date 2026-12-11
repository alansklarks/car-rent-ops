package com.example.carrental.entity;
import jakarta.persistence.*;
@Entity @Table(name="settings")
public class AppSetting {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false, unique=true) public String settingKey;
    @Column(length=4000) public String settingValue;
}
