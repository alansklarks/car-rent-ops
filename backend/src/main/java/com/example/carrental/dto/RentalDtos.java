package com.example.carrental.dto;
import com.example.carrental.enums.RentalStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
public final class RentalDtos {
    private RentalDtos(){}
    public record DamageLine(String description, @DecimalMin("0.00") BigDecimal cost) {}
    public record StartRentalRequest(
        Long reservationId,
        @NotNull Long customerId, @NotNull Long vehicleId,
        LocalDateTime startAt, @NotNull LocalDateTime plannedReturnAt,
        Long startMileage, Integer startFuelLevelPercent, String pickupCondition,
        String pickupPhotoPaths,
        @DecimalMin("0.00") BigDecimal discountAmount,
        @DecimalMin(value="0.00") @DecimalMax("100.00") BigDecimal discountPercent,
        @DecimalMin(value="0.00") @DecimalMax("100.00") BigDecimal taxRatePercent,
        @DecimalMin("0.00") BigDecimal customDailyPrice,
        @DecimalMin("0.00") BigDecimal depositOverride,
        String notes, @Valid List<ReservationDtos.ServiceLine> services) {}
    public record CompleteRentalRequest(
        @NotNull LocalDateTime actualReturnAt, Long returnMileage, Integer returnFuelLevelPercent,
        String returnCondition, String returnPhotoPaths,
        @Valid List<DamageLine> damages,
        @DecimalMin("0.00") BigDecimal additionalFee,
        @DecimalMin("0.00") BigDecimal depositApplied,
        @DecimalMin("0.00") BigDecimal lateFeePerDay,
        @DecimalMin("0.00") BigDecimal mileageFeePerKm,
        Long includedMileageKm,
        @DecimalMin("0.00") BigDecimal fuelPricePerPercent) {}
    public record ExtendRentalRequest(@NotNull LocalDateTime newPlannedReturnAt) {}
    public record InspectionRequest(Long mileage, Integer fuelLevelPercent, String conditionNotes, String photoPaths, String damages) {}
    public record RentalDto(Long id, String code, Long reservationId, Long customerId, String customerName,
        Long vehicleId, String vehicleLabel, LocalDateTime startAt, LocalDateTime plannedReturnAt, LocalDateTime actualReturnAt,
        RentalStatus status, Long startMileage, Long returnMileage, Integer startFuelLevelPercent, Integer returnFuelLevelPercent,
        String pickupCondition, String returnCondition, String pickupPhotoPaths, String returnPhotoPaths,
        BigDecimal baseAmount, BigDecimal discountAmount, BigDecimal taxRatePercent, BigDecimal taxAmount,
        BigDecimal servicesTotal, BigDecimal lateFee, BigDecimal mileageFee, BigDecimal fuelFee, BigDecimal damageFee,
        BigDecimal additionalFee, BigDecimal depositAmount, BigDecimal depositApplied,
        BigDecimal totalAmount, BigDecimal amountPaid, BigDecimal outstandingBalance, String notes,
        List<DamageLine> damages, LocalDateTime createdAt) {}
}
