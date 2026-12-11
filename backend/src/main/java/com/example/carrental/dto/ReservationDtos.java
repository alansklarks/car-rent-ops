package com.example.carrental.dto;
import com.example.carrental.enums.ReservationStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
public final class ReservationDtos {
    private ReservationDtos(){}
    public record ServiceLine(@NotNull Long serviceId, @Min(1) int quantity) {}
    public record ReservationRequest(
        @NotNull Long customerId, @NotNull Long vehicleId,
        @NotNull LocalDateTime pickupAt, @NotNull LocalDateTime returnAt,
        String pickupLocation, String returnLocation,
        @DecimalMin("0.00") BigDecimal discountAmount,
        @DecimalMin(value="0.00") @DecimalMax("100.00") BigDecimal discountPercent,
        @DecimalMin(value="0.00") @DecimalMax("100.00") BigDecimal taxRatePercent,
        @DecimalMin(value="0.00") @DecimalMax("100.00") BigDecimal weekendSurchargePercent,
        @DecimalMin("0.00") BigDecimal customDailyPrice,
        @DecimalMin("0.00") BigDecimal depositOverride,
        String notes, @Valid List<ServiceLine> services) {}
    public record StatusRequest(@NotNull ReservationStatus status) {}
    public record ServiceLineDto(Long serviceId, String name, BigDecimal price, int quantity, BigDecimal lineTotal) {}
    public record ReservationDto(Long id, String code, Long customerId, String customerName,
        Long vehicleId, String vehicleLabel, LocalDateTime pickupAt, LocalDateTime returnAt,
        String pickupLocation, String returnLocation, ReservationStatus status,
        BigDecimal dailyPriceSnapshot, BigDecimal rentalAmount, BigDecimal discountAmount,
        BigDecimal taxRatePercent, BigDecimal taxAmount, BigDecimal servicesTotal,
        BigDecimal depositAmount, BigDecimal totalAmount, String notes,
        List<ServiceLineDto> services, LocalDateTime createdAt) {}
    public record PricingBreakdown(long billableDays, BigDecimal rentalAmount, BigDecimal discountAmount,
        BigDecimal taxAmount, BigDecimal servicesTotal, BigDecimal depositAmount, BigDecimal totalAmount,
        BigDecimal dailyPriceUsed, BigDecimal weeklyPriceUsed, BigDecimal monthlyPriceUsed) {}
}
