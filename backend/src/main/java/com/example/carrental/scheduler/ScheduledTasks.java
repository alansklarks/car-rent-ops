package com.example.carrental.scheduler;
import com.example.carrental.backup.BackupService;
import com.example.carrental.entity.*;
import com.example.carrental.enums.*;
import com.example.carrental.repository.*;
import com.example.carrental.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Component
public class ScheduledTasks {
    private static final Logger log = LoggerFactory.getLogger(ScheduledTasks.class);
    private final ReservationRepository reservations;
    private final RentalRepository rentals;
    private final VehicleRepository vehicles;
    private final CustomerRepository customers;
    private final MaintenanceRepository maintenance;
    private final NotificationService notifications;
    private final BackupService backups;
    private final com.example.carrental.service.SettingsService settings;

    public ScheduledTasks(ReservationRepository reservations, RentalRepository rentals, VehicleRepository vehicles,
                          CustomerRepository customers, MaintenanceRepository maintenance, NotificationService notifications,
                          BackupService backups, com.example.carrental.service.SettingsService settings){
        this.reservations=reservations; this.rentals=rentals; this.vehicles=vehicles; this.customers=customers;
        this.maintenance=maintenance; this.notifications=notifications; this.backups=backups; this.settings=settings;
    }

    @Scheduled(cron="0 15 8 * * *") // daily 08:15
    public void dailyChecks(){
        log.info("Running daily checks");
        LocalDate today=LocalDate.now();
        // Reservations starting today / tomorrow
        for(Reservation r: reservations.findBetween(today.atStartOfDay(), today.plusDays(2).atTime(23,59,59))){
            if(r.status==ReservationStatus.PENDING||r.status==ReservationStatus.CONFIRMED){
                LocalDate d=r.pickupAt.toLocalDate();
                if(d.equals(today)) notifications.createIfAbsent(NotificationType.UPCOMING_RESERVATION,"Reservation starting today",r.code+" pickup today for "+r.customer.fullName(),"Reservation",r.id);
                else if(d.equals(today.plusDays(1))) notifications.createIfAbsent(NotificationType.UPCOMING_RESERVATION,"Reservation starting tomorrow",r.code+" pickup tomorrow","Reservation",r.id);
                if(r.returnAt.toLocalDate().equals(today)) notifications.createIfAbsent(NotificationType.UPCOMING_RETURN,"Vehicle return today",r.code+" return due today","Reservation",r.id);
            }
        }
        // Overdue rentals + upcoming returns
        for(Rental r: rentals.findByStatusOrderByStartAtAsc(RentalStatus.ACTIVE)){
            if(r.plannedReturnAt.isBefore(LocalDateTime.now()))
                notifications.createIfAbsent(NotificationType.OVERDUE_RENTAL,"Overdue rental",r.code+" is overdue (due "+r.plannedReturnAt+")","Rental",r.id);
            else if(r.plannedReturnAt.toLocalDate().equals(today)||r.plannedReturnAt.toLocalDate().equals(today.plusDays(1)))
                notifications.createIfAbsent(NotificationType.UPCOMING_RETURN,"Upcoming return",r.code+" due "+r.plannedReturnAt,"Rental",r.id);
        }
        // Vehicle docs / maintenance
        for(Vehicle v: vehicles.findByArchivedFalseOrderByManufacturerAscModelAsc()){
            expiringSoon(v.insuranceExpirationDate, "Insurance expiring", v, NotificationType.INSURANCE_EXPIRING, today);
            expiringSoon(v.registrationExpirationDate, "Registration expiring", v, NotificationType.REGISTRATION_EXPIRING, today);
            expiringSoon(v.inspectionExpirationDate, "Inspection expiring", v, NotificationType.INSPECTION_EXPIRING, today);
            expiringSoon(v.nextMaintenanceDate, "Maintenance due", v, NotificationType.MAINTENANCE_DUE, today);
        }
        for(Maintenance m: maintenance.findByStatusOrderByNextMaintenanceDateAsc("SCHEDULED")){
            if(m.nextMaintenanceDate!=null && !m.nextMaintenanceDate.isAfter(today.plusDays(7)) && !m.nextMaintenanceDate.isBefore(today.minusDays(30)))
                notifications.createIfAbsent(NotificationType.MAINTENANCE_DUE,"Scheduled maintenance due",m.maintenanceType+" for "+m.vehicle.registrationNumber+" on "+m.nextMaintenanceDate,"Maintenance",m.id);
        }
        // Driving licences expiring (customers are in CustomerRepository via findAll - archived filter not applied)
        customers.findAll().stream().filter(c->!c.archived && c.drivingLicenseExpirationDate!=null).forEach(c->{
            expiringSoon(c.drivingLicenseExpirationDate,"Driving licence expiring",c,NotificationType.LICENCE_EXPIRING,today);
        });
    }

    private void expiringSoon(LocalDate date, String label, Object entity, NotificationType type, LocalDate today){
        if(date==null) return;
        if(!date.isBefore(today.minusDays(30)) && !date.isAfter(today.plusDays(30))){
            String entityType = entity instanceof Vehicle ? "Vehicle" : "Customer";
            Long id = entity instanceof Vehicle v ? v.id : ((Customer)entity).id;
            String name = entity instanceof Vehicle v ? v.registrationNumber : ((Customer)entity).fullName();
            notifications.createIfAbsent(type,label,name+" - "+date+" ("+label.toLowerCase()+")",entityType,id);
        }
    }

    @Scheduled(cron="0 0 2 * * *") // daily 02:00
    public void dailyBackupAndIntegrity(){
        String integrity=backups.integrityCheck();
        log.info("DB integrity quick_check: {}", integrity);
        if(!"ok".equalsIgnoreCase(integrity)){
            notifications.createIfAbsent(NotificationType.SYSTEM,"Database integrity check failed","quick_check returned: "+integrity,"Database",null);
            return;
        }
        if(settings.getBoolean("backup_enabled",true)){
            try{ backups.backup(); }
            catch(Exception e){
                log.error("Automatic backup failed",e);
                notifications.createIfAbsent(NotificationType.BACKUP_FAILED,"Automatic backup failed",e.getMessage(),"Backup",null);
            }
        }
    }

    public void runChecksNow(){ dailyChecks(); }
}
