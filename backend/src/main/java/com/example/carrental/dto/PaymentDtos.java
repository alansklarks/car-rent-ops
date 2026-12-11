package com.example.carrental.dto;
import com.example.carrental.enums.PaymentMethod;
import com.example.carrental.enums.PaymentType;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
public final class PaymentDtos {
    private PaymentDtos(){}
    public record PaymentRequest(Long rentalId, Long reservationId, @NotNull Long customerId,
        @NotNull @DecimalMin(value="0.01") BigDecimal amount,
        @NotNull PaymentMethod method, @NotNull PaymentType type,
        String reference, LocalDateTime paidAt, String notes) {}
    public record PaymentDto(Long id, Long rentalId, Long reservationId, Long customerId, String customerName,
        BigDecimal amount, PaymentMethod method, PaymentType type, String reference,
        LocalDateTime paidAt, String notes, String recordedBy) {}
    public record ExpenseRequest(@NotBlank String category, String description,
        @NotNull @DecimalMin("0.01") BigDecimal amount, LocalDateTime incurredAt,
        Long vehicleId, String vendor, String notes) {}
    public record ExpenseDto(Long id, String category, String description, BigDecimal amount,
        LocalDateTime incurredAt, Long vehicleId, String vehicleLabel, String vendor, String notes) {}
}
