package com.example.carrental.dto;
import com.example.carrental.enums.NotificationType;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
public final class ReportDtos {
    private ReportDtos(){}
    public record DashboardDto(long totalVehicles, long availableVehicles, long reservedVehicles, long rentedVehicles,
        long maintenanceVehicles, long activeRentals, long todayReservations, long todayReturns, long overdueRentals,
        BigDecimal monthlyRevenue, BigDecimal outstandingPayments, BigDecimal monthlyExpenses, BigDecimal estimatedProfit,
        List<ReservationDtos.ReservationDto> upcomingReservations,
        List<RentalDtos.RentalDto> overdueList,
        List<NotificationDto> notifications,
        List<ActivityDto> recentActivities) {}
    public record ActivityDto(String username, String action, String entityType, Long entityId, LocalDateTime createdAt) {}
    public record NotificationDto(Long id, NotificationType type, String title, String message, String entityType, Long entityId, boolean read, LocalDateTime createdAt) {}
    public record SeriesPoint(String label, BigDecimal value) {}
    public record ReportDto(String generatedAt, Map<String,Object> summary,
        List<SeriesPoint> monthlyRevenue, List<SeriesPoint> monthlyExpenses,
        List<SeriesPoint> revenueByCategory, List<SeriesPoint> utilization) {}
}
