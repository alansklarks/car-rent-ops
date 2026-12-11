package com.example.carrental.service;
import com.example.carrental.dto.PaymentDtos.*;
import com.example.carrental.entity.Expense;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.ExpenseRepository;
import com.example.carrental.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class ExpenseService {
    private final ExpenseRepository repo;
    private final VehicleService vehicles;
    private final AuditService audit;
    public ExpenseService(ExpenseRepository repo, VehicleService vehicles, AuditService audit){this.repo=repo;this.vehicles=vehicles;this.audit=audit;}
    public List<ExpenseDto> list(){ return repo.findAllByOrderByIncurredAtDesc().stream().map(this::toDto).toList(); }
    @Transactional public ExpenseDto create(ExpenseRequest r){
        Expense e=new Expense(); apply(e,r); repo.save(e); audit.log("CREATE","Expense",e.id,r.category()+" "+r.amount()); return toDto(e);
    }
    @Transactional public ExpenseDto update(Long id, ExpenseRequest r){
        Expense e=repo.findById(id).orElseThrow(()->ApiException.notFound("Expense",id)); apply(e,r); repo.save(e); audit.log("UPDATE","Expense",id,r.category()); return toDto(e);
    }
    @Transactional public void delete(Long id){ Expense e=repo.findById(id).orElseThrow(()->ApiException.notFound("Expense",id)); repo.delete(e); audit.log("DELETE","Expense",id,e.category); }
    private void apply(Expense e, ExpenseRequest r){
        e.category=r.category(); e.description=r.description(); e.amount=PricingService.money(r.amount());
        e.incurredAt=r.incurredAt()!=null?r.incurredAt():LocalDateTime.now();
        e.vehicle=r.vehicleId()!=null?vehicles.require(r.vehicleId()):null; e.vendor=r.vendor(); e.notes=r.notes(); e.createdBy=CurrentUser.username();
    }
    public ExpenseDto toDto(Expense e){ return new ExpenseDto(e.id,e.category,e.description,e.amount,e.incurredAt,e.vehicle==null?null:e.vehicle.id,e.vehicle==null?null:VehicleService.label(e.vehicle),e.vendor,e.notes); }
}
