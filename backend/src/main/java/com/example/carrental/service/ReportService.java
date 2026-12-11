package com.example.carrental.service;
import com.example.carrental.dto.ReportDtos.*;
import com.example.carrental.entity.*;
import com.example.carrental.enums.*;
import com.example.carrental.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class ReportService {
    private final VehicleRepository vehicles;
    private final RentalRepository rentals;
    private final ReservationRepository reservations;
    private final PaymentRepository payments;
    private final ExpenseRepository expenses;
    private final NotificationRepository notifications;
    private final AuditLogRepository auditLogs;
    private final ReservationService reservationService;
    private final RentalService rentalService;
    private final NotificationService notificationService;

    public ReportService(VehicleRepository vehicles, RentalRepository rentals, ReservationRepository reservations,
                         PaymentRepository payments, ExpenseRepository expenses, NotificationRepository notifications,
                         AuditLogRepository auditLogs, ReservationService reservationService, RentalService rentalService,
                         NotificationService notificationService){
        this.vehicles=vehicles; this.rentals=rentals; this.reservations=reservations; this.payments=payments;
        this.expenses=expenses; this.notifications=notifications; this.auditLogs=auditLogs;
        this.reservationService=reservationService; this.rentalService=rentalService; this.notificationService=notificationService;
    }

    public DashboardDto dashboard(){
        LocalDate today=LocalDate.now();
        LocalDateTime monthStart=today.withDayOfMonth(1).atStartOfDay();
        LocalDateTime monthEnd=monthStart.plusMonths(1);
        BigDecimal monthlyRevenue=payments.sumReceivedBetween(monthStart,monthEnd.minusNanos(1));
        // also consider rental totals if payments lag; payments received is the cash truth, keep payments-based
        BigDecimal monthlyExpenses=expenses.sumBetween(monthStart,monthEnd.minusNanos(1));
        BigDecimal outstanding=rentals.sumOutstanding(RentalStatus.ACTIVE).add(rentals.findByStatusOrderByStartAtAsc(RentalStatus.COMPLETED).stream().map(r->PricingService.nz(r.outstandingBalance)).reduce(BigDecimal.ZERO,BigDecimal::add));
        long todayRes=reservations.findBetween(today.atStartOfDay(),today.atTime(23,59,59)).size();
        var todayRentals=rentals.findAll().stream().filter(r->r.status==RentalStatus.ACTIVE
            && r.plannedReturnAt.toLocalDate().equals(today)).toList();
        var overdue=rentals.findByStatusOrderByStartAtAsc(RentalStatus.ACTIVE).stream()
            .filter(r->r.plannedReturnAt.isBefore(LocalDateTime.now())).toList();
        var upcoming=reservations.findByStatusInOrderByPickupAtAsc(List.of(ReservationStatus.PENDING,ReservationStatus.CONFIRMED));
        var recent=auditLogs.findAllByOrderByCreatedAtDesc().stream().limit(10)
            .map(a->new ActivityDto(a.username,a.action,a.entityType,a.entityId,a.createdAt)).toList();
        return new DashboardDto(
            vehicles.countByArchivedFalse(),
            vehicles.countByStatus(VehicleStatus.AVAILABLE),
            vehicles.countByStatus(VehicleStatus.RESERVED),
            vehicles.countByStatus(VehicleStatus.RENTED),
            vehicles.countByStatus(VehicleStatus.UNDER_MAINTENANCE),
            rentals.findByStatusOrderByStartAtAsc(RentalStatus.ACTIVE).size(),
            todayRes, todayRentals.size(), overdue.size(),
            PricingService.money(monthlyRevenue), PricingService.money(outstanding), PricingService.money(monthlyExpenses),
            PricingService.money(monthlyRevenue.subtract(monthlyExpenses)),
            upcoming.stream().limit(10).map(reservationService::toDto).toList(),
            overdue.stream().limit(10).map(rentalService::toDto).toList(),
            notifications.findByReadFlagFalseOrderByCreatedAtDesc().stream().limit(20).map(notificationService::toDto).toList(),
            recent);
    }

    public ReportDto report(LocalDateTime from, LocalDateTime to){
        if(from==null) from=LocalDate.now().withDayOfMonth(1).atStartOfDay();
        if(to==null) to=LocalDateTime.now();
        final LocalDateTime fromF=from, toF=to;
        BigDecimal revenue=payments.sumReceivedBetween(from,to);
        BigDecimal exp=expenses.sumBetween(from,to);
        BigDecimal rentalRevenue=rentals.sumRevenueBetween(from,to);
        Map<String,Object> summary=new LinkedHashMap<>();
        summary.put("from",from.toString()); summary.put("to",to.toString());
        summary.put("paymentsReceived",PricingService.money(revenue));
        summary.put("rentalRevenue",PricingService.money(rentalRevenue));
        summary.put("expenses",PricingService.money(exp));
        summary.put("netProfit",PricingService.money(revenue.subtract(exp)));
        summary.put("outstanding",PricingService.money(rentals.sumOutstanding(RentalStatus.ACTIVE)));
        var inPeriodRentals=rentals.findAll().stream().filter(r->!r.startAt.isBefore(fromF)&&!r.startAt.isAfter(toF)&&r.status!=RentalStatus.CANCELLED).toList();
        summary.put("rentalsCount",inPeriodRentals.size());
        summary.put("activeRentals",rentals.findByStatusOrderByStartAtAsc(RentalStatus.ACTIVE).size());
        summary.put("overdueRentals",(long)rentals.findByStatusOrderByStartAtAsc(RentalStatus.ACTIVE).stream().filter(r->r.plannedReturnAt.isBefore(LocalDateTime.now())).count());
        summary.put("cancelledReservations",(long)reservations.findByStatusOrderByPickupAtAsc(ReservationStatus.CANCELLED).size());
        // by category
        Map<String,BigDecimal> byCat=new TreeMap<>();
        for(Rental r:inPeriodRentals){ byCat.merge(r.vehicle.category.name(),PricingService.nz(r.totalAmount),BigDecimal::add); }
        // by vehicle
        Map<String,BigDecimal> byVehicle=new TreeMap<>();
        for(Rental r:inPeriodRentals){ byVehicle.merge(VehicleService.label(r.vehicle),PricingService.nz(r.totalAmount),BigDecimal::add); }
        summary.put("revenueByVehicle",byVehicle);
        summary.put("totalVehicles",vehicles.countByArchivedFalse());
        summary.put("vehiclesUnderMaintenance",vehicles.countByStatus(VehicleStatus.UNDER_MAINTENANCE));
        summary.put("maintenanceExpenses",PricingService.money(expenses.findAllByOrderByIncurredAtDesc().stream()
            .filter(e->"MAINTENANCE".equals(e.category)&&!e.incurredAt.isBefore(fromF)&&!e.incurredAt.isAfter(toF))
            .map(e->PricingService.nz(e.amount)).reduce(BigDecimal.ZERO,BigDecimal::add)));

        // monthly series last 12 months ending at 'to'
        List<SeriesPoint> revSeries=new ArrayList<>(), expSeries=new ArrayList<>();
        DateTimeFormatter fmt=DateTimeFormatter.ofPattern("yyyy-MM");
        YearMonth endYm=YearMonth.from(to);
        for(int i=11;i>=0;i--){
            YearMonth ym=endYm.minusMonths(i);
            LocalDateTime s=ym.atDay(1).atStartOfDay(); LocalDateTime e=ym.atEndOfMonth().atTime(23,59,59);
            revSeries.add(new SeriesPoint(ym.format(fmt),PricingService.money(payments.sumReceivedBetween(s,e))));
            expSeries.add(new SeriesPoint(ym.format(fmt),PricingService.money(expenses.sumBetween(s,e))));
        }
        List<SeriesPoint> catSeries=byCat.entrySet().stream().map(en->new SeriesPoint(en.getKey(),PricingService.money(en.getValue()))).toList();
        long totalDays=Math.max(1,java.time.temporal.ChronoUnit.DAYS.between(from,to)+1);
        Map<String,Long> rentalCountByVehicle=new TreeMap<>();
        for(Rental r:inPeriodRentals) rentalCountByVehicle.merge(VehicleService.label(r.vehicle),1L,Long::sum);
        List<SeriesPoint> util=rentalCountByVehicle.entrySet().stream()
            .map(en->new SeriesPoint(en.getKey(), BigDecimal.valueOf(Math.min(100, en.getValue()*100/totalDays)))).toList();
        if(util.isEmpty() && vehicles.countByArchivedFalse()>0){
            // still return zero-utilization rows for the fleet when no rentals in period
            util=vehicles.findByArchivedFalseOrderByManufacturerAscModelAsc().stream()
                .map(v->new SeriesPoint(VehicleService.label(v),BigDecimal.ZERO)).toList();
        }
        return new ReportDto(LocalDateTime.now().toString(),summary,revSeries,expSeries,catSeries,util);
    }
}
