package com.example.carrental.service;
import com.example.carrental.dto.MaintenanceDtos.*;
import com.example.carrental.entity.*;
import com.example.carrental.enums.VehicleStatus;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.*;
import com.example.carrental.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class MaintenanceService {
    private final MaintenanceRepository repo;
    private final VehicleService vehicles;
    private final ExpenseRepository expenses;
    private final AuditService audit;
    public MaintenanceService(MaintenanceRepository repo, VehicleService vehicles, ExpenseRepository expenses, AuditService audit){
        this.repo=repo; this.vehicles=vehicles; this.expenses=expenses; this.audit=audit;
    }

    public List<MaintenanceDto> list(){ return repo.findAllByOrderByPerformedDateDesc().stream().map(this::toDto).toList(); }
    public List<MaintenanceDto> byVehicle(Long vehicleId){ return repo.findByVehicleIdOrderByPerformedDateDesc(vehicleId).stream().map(this::toDto).toList(); }
    public List<MaintenanceDto> scheduled(){ return repo.findByStatusOrderByNextMaintenanceDateAsc("SCHEDULED").stream().map(this::toDto).toList(); }

    @Transactional
    public MaintenanceDto create(MaintenanceRequest req){
        Vehicle v=vehicles.require(req.vehicleId());
        Maintenance m=new Maintenance(); apply(m,v,req); repo.save(m);
        // Scheduling maintenance in-progress puts vehicle under maintenance if explicitly requested via status handled in update flow
        audit.log("CREATE","Maintenance",m.id,req.maintenanceType());
        return toDto(m);
    }
    @Transactional
    public MaintenanceDto update(Long id, MaintenanceRequest req){
        Maintenance m=repo.findById(id).orElseThrow(()->ApiException.notFound("Maintenance",id));
        Vehicle v=vehicles.require(req.vehicleId());
        String oldStatus=m.status;
        apply(m,v,req); repo.save(m);
        handleCompletion(m, v, oldStatus);
        audit.log("UPDATE","Maintenance",m.id,req.maintenanceType());
        return toDto(m);
    }
    @Transactional
    public MaintenanceDto complete(Long id, MaintenanceRequest req){
        Maintenance m=repo.findById(id).orElseThrow(()->ApiException.notFound("Maintenance",id));
        String old=m.status;
        var merged=new MaintenanceRequest(m.vehicle.id, req.maintenanceType(), req.description(), req.serviceProvider(), req.cost(),
            req.performedDate(), req.mileage(), req.nextMaintenanceDate(), req.nextMaintenanceMileage(), "COMPLETED", req.notes());
        apply(m,m.vehicle,merged); m.status="COMPLETED"; repo.save(m);
        handleCompletion(m,m.vehicle,old);
        audit.log("COMPLETE","Maintenance",m.id,m.maintenanceType);
        return toDto(m);
    }
    @Transactional
    public void delete(Long id){ Maintenance m=repo.findById(id).orElseThrow(()->ApiException.notFound("Maintenance",id)); repo.delete(m); audit.log("DELETE","Maintenance",id,m.maintenanceType); }

    private void handleCompletion(Maintenance m, Vehicle v, String oldStatus){
        if("COMPLETED".equals(m.status) && !"COMPLETED".equals(oldStatus)){
            if(m.nextMaintenanceDate!=null) v.nextMaintenanceDate=m.nextMaintenanceDate;
            if(m.nextMaintenanceMileage!=null) v.nextMaintenanceMileage=m.nextMaintenanceMileage;
            if(m.mileage!=null) v.mileage=m.mileage;
            // create matching expense for financial reports (once, on completion transition)
            if(m.cost!=null && m.cost.signum()>0){
                Expense e=new Expense(); e.category="MAINTENANCE"; e.description="Maintenance: "+m.maintenanceType+" - "+(m.description==null?"":m.description);
                e.amount=m.cost; e.vehicle=v; e.vendor=m.serviceProvider;
                e.incurredAt=m.performedDate!=null?m.performedDate.atStartOfDay():LocalDateTime.now(); e.createdBy=CurrentUser.username();
                expenses.save(e);
            }
            if(v.status==VehicleStatus.UNDER_MAINTENANCE) v.status=VehicleStatus.AVAILABLE;
        }
        if("SCHEDULED".equals(m.status) && m.performedDate!=null && m.performedDate.equals(java.time.LocalDate.now())){
            // leave vehicle status to explicit user action (changeStatus endpoint)
        }
    }
    private void apply(Maintenance m, Vehicle v, MaintenanceRequest r){
        m.vehicle=v; m.maintenanceType=r.maintenanceType(); m.description=r.description(); m.serviceProvider=r.serviceProvider();
        m.cost=r.cost()==null?BigDecimal.ZERO:r.cost(); m.performedDate=r.performedDate(); m.mileage=r.mileage();
        m.nextMaintenanceDate=r.nextMaintenanceDate(); m.nextMaintenanceMileage=r.nextMaintenanceMileage();
        m.status=r.status()==null?"SCHEDULED":r.status(); m.notes=r.notes();
    }
    public MaintenanceDto toDto(Maintenance m){
        return new MaintenanceDto(m.id,m.vehicle.id,VehicleService.label(m.vehicle),m.maintenanceType,m.description,m.serviceProvider,m.cost,m.performedDate,m.mileage,m.nextMaintenanceDate,m.nextMaintenanceMileage,m.status,m.notes);
    }
}
