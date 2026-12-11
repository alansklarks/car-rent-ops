package com.example.carrental.dto;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
public final class CustomerDtos {
    private CustomerDtos(){}
    public record CustomerRequest(
        @NotBlank String firstName, @NotBlank String lastName, String phone,
        @Email String email, String personalId, LocalDate dateOfBirth, String address,
        String drivingLicenseNumber, LocalDate drivingLicenseIssueDate,
        LocalDate drivingLicenseExpirationDate, String notes) {}
    public record CustomerDto(Long id, String firstName, String lastName, String phone, String email,
        String personalId, LocalDate dateOfBirth, String address, String drivingLicenseNumber,
        LocalDate drivingLicenseIssueDate, LocalDate drivingLicenseExpirationDate, String notes,
        boolean archived, LocalDateTime registrationDate) {}
}
