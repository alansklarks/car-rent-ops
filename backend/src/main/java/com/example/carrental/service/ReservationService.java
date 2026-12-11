package com.example.carrental.service;
import com.example.carrental.dto.ReservationDtos.*;
import com.example.carrental.entity.*;
import com.example.carrental.enums.*;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.*;
import com.example.carrental.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class ReservationService {
    private final ReservationRepository repo;
    private final CustomerService customers;
    private final VehicleService vehicles;
    private final RentalRepository rentals;
    private final AdditionalServiceRepository servicesRepo;
    private final PricingService pricing;
    private final SettingsService settings;
    private final AuditService audit;

    public ReservationService(ReservationRepository repo, CustomerService customers, VehicleService vehicles,
                              RentalRepository rentals, AdditionalServiceRepository servicesRepo, PricingService pricing,
                              SettingsService settings, AuditService audit){
        this.repo=repo; this.customers=customers; this.vehicles=vehicles; this.rentals=rentals;
        this.servicesRepo=servicesRepo; this.pricing=pricing; this.settings=settings; this.audit=audit;
    }

    static final List<ReservationStatus> BLOCKING = List.of(ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.ACTIVE);

    public List<ReservationDto> list(String status){
        List<Reservation> all;
        if(status!=null && !status.isBlank()){
            try{ all=repo.findByStatusOrderByPickupAtAsc(ReservationStatus.valueOf(status.toUpperCase())); }
            catch(Exception e){ throw ApiException.badRequest("Unknown reservation status: "+status); }
        } else {
            all=repo.findByStatusInOrderByPickupAtAsc(List.of(ReservationStatus.values()));
        }
        return all.stream().map(this::toDto).toList();
    }
    public ReservationDto get(Long id){ return toDto(require(id)); }

    public void assertAvailable(Long vehicleId, LocalDateTime start, LocalDateTime end, Long excludeReservationId){
        long resOverlap = repo.countOverlap(vehicleId,start,end,BLOCKING);
        if(excludeReservationId!=null){
            // recompute excluding self by checking its own overlap
            Reservation self=repo.findById(excludeReservationId).orElse(null);
            if(self!=null && BLOCKING.contains(self.status) && self.pickupAt.isBefore(end) && self.returnAt.isAfter(start)) resOverlap--;
        }
        long rentalOverlap = rentals.countOverlap(vehicleId,start,end,RentalStatus.ACTIVE);
        if(resOverlap>0 || rentalOverlap>0) throw ApiException.conflict("Vehicle is not available for the selected period (double-booking prevented)");
    }

    public PricingService.Quote quote(ReservationRequest req){
        Vehicle v=vehicles.require(req.vehicleId());
        BigDecimal servicesTotal=BigDecimal.ZERO;
        if(req.services()!=null) for(var s:req.services()){
            AdditionalService svc=servicesRepo.findById(s.serviceId()).orElseThrow(()->ApiException.notFound("Additional service",s.serviceId()));
            servicesTotal=servicesTotal.add(PricingService.nz(svc.price).multiply(BigDecimal.valueOf(s.quantity())));
        }
        BigDecimal taxRate = req.taxRatePercent()!=null?req.taxRatePercent():settings.getDecimal("default_tax_rate_percent");
        BigDecimal weekend = req.weekendSurchargePercent()!=null?req.weekendSurchargePercent():settings.getDecimal("weekend_surcharge_percent");
        return pricing.quote(req.pickupAt(),req.returnAt(),v.dailyRentalPrice,v.weeklyRentalPrice,v.monthlyRentalPrice,
            req.customDailyPrice(),weekend,req.discountAmount(),req.discountPercent(),taxRate,servicesTotal,
            settings.getDecimal("default_deposit_percent"),req.depositOverride());
    }

    @Transactional
    public ReservationDto create(ReservationRequest req){
        Customer c=customers.require(req.customerId());
        Vehicle v=vehicles.require(req.vehicleId());
        if(v.archived) throw ApiException.badRequest("Vehicle is archived");
        if(v.status==VehicleStatus.INACTIVE||v.status==VehicleStatus.OUT_OF_SERVICE) throw ApiException.conflict("Vehicle is not available (status "+v.status+")");
        assertAvailable(v.id,req.pickupAt(),req.returnAt(),null);
        var q=quote(req);
        Reservation r=new Reservation();
        r.code=nextCode(); r.customer=c; r.vehicle=v;
        r.pickupAt=req.pickupAt(); r.returnAt=req.returnAt(); r.pickupLocation=req.pickupLocation(); r.returnLocation=req.returnLocation();
        r.status=ReservationStatus.PENDING; r.dailyPriceSnapshot=q.dailyPrice(); r.rentalAmount=q.rentalAmount();
        r.discountAmount=q.discountAmount(); r.taxRatePercent=req.taxRatePercent()!=null?req.taxRatePercent():settings.getDecimal("default_tax_rate_percent");
        r.taxAmount=q.taxAmount(); r.servicesTotal=q.servicesTotal(); r.depositAmount=q.depositAmount(); r.totalAmount=q.totalAmount();
        r.notes=req.notes(); r.createdBy=CurrentUser.username();
        if(req.services()!=null) for(var s:req.services()){
            AdditionalService svc=servicesRepo.findById(s.serviceId()).orElseThrow(()->ApiException.notFound("Additional service",s.serviceId()));
            ReservationServiceLink link=new ReservationServiceLink(); link.reservation=r; link.service=svc; link.priceSnapshot=svc.price; link.quantity=s.quantity();
            r.services.add(link);
        }
        repo.save(r);
        audit.log("CREATE","Reservation",r.id,r.code);
        return toDto(r);
    }

    @Transactional
    public ReservationDto update(Long id, ReservationRequest req){
        Reservation r=require(id);
        if(r.status==ReservationStatus.COMPLETED||r.status==ReservationStatus.CANCELLED) throw ApiException.conflict("Cannot modify a "+r.status+" reservation");
        Customer c=customers.require(req.customerId()); Vehicle v=vehicles.require(req.vehicleId());
        assertAvailable(v.id,req.pickupAt(),req.returnAt(),id);
        var q=quote(req);
        r.customer=c; r.vehicle=v; r.pickupAt=req.pickupAt(); r.returnAt=req.returnAt();
        r.pickupLocation=req.pickupLocation(); r.returnLocation=req.returnLocation();
        r.dailyPriceSnapshot=q.dailyPrice(); r.rentalAmount=q.rentalAmount(); r.discountAmount=q.discountAmount();
        r.taxRatePercent=req.taxRatePercent()!=null?req.taxRatePercent():settings.getDecimal("default_tax_rate_percent");
        r.taxAmount=q.taxAmount(); r.servicesTotal=q.servicesTotal(); r.depositAmount=q.depositAmount(); r.totalAmount=q.totalAmount();
        r.notes=req.notes();
        r.services.clear();
        if(req.services()!=null) for(var s:req.services()){
            AdditionalService svc=servicesRepo.findById(s.serviceId()).orElseThrow(()->ApiException.notFound("Additional service",s.serviceId()));
            ReservationServiceLink link=new ReservationServiceLink(); link.reservation=r; link.service=svc; link.priceSnapshot=svc.price; link.quantity=s.quantity();
            r.services.add(link);
        }
        repo.save(r); audit.log("UPDATE","Reservation",r.id,r.code); return toDto(r);
    }

    @Transactional
    public ReservationDto changeStatus(Long id, ReservationStatus newStatus){
        Reservation r=require(id);
        ReservationStatus old=r.status;
        if(newStatus==ReservationStatus.ACTIVE) throw ApiException.badRequest("Use 'Start rental' to activate a reservation");
        r.status=newStatus; repo.save(r);
        if(newStatus==ReservationStatus.CONFIRMED && r.vehicle.status==VehicleStatus.AVAILABLE){
            // mark reserved only if pickup is near/today? Keep simple: reserved when confirmed.
            r.vehicle.status=VehicleStatus.RESERVED;
        }
        if((newStatus==ReservationStatus.CANCELLED||newStatus==ReservationStatus.NO_SHOW||newStatus==ReservationStatus.COMPLETED)
            && r.vehicle.status==VehicleStatus.RESERVED){
            boolean otherUpcoming = repo.findByStatusInOrderByPickupAtAsc(List.of(ReservationStatus.CONFIRMED)).stream()
                .anyMatch(o->o.vehicle.id.equals(r.vehicle.id)&&!o.id.equals(r.id));
            if(!otherUpcoming) r.vehicle.status=VehicleStatus.AVAILABLE;
        }
        audit.log("STATUS","Reservation",r.id,old+"->"+newStatus);
        return toDto(r);
    }

    @Transactional public void delete(Long id){ Reservation r=require(id); repo.delete(r); audit.log("DELETE","Reservation",id,r.code); }

    public List<ReservationDto> calendar(LocalDateTime from, LocalDateTime to){
        return repo.findBetween(from,to).stream().map(this::toDto).toList();
    }
    public List<ReservationDto> upcoming(){ return repo.findByStatusInOrderByPickupAtAsc(List.of(ReservationStatus.PENDING,ReservationStatus.CONFIRMED)).stream().limit(20).map(this::toDto).toList(); }

    public Reservation require(Long id){ return repo.findById(id).orElseThrow(()->ApiException.notFound("Reservation",id)); }

    private String nextCode(){
        long n=repo.count()+1;
        while(true){
            String code=String.format("RES-%04d", n);
            final String c=code;
            if(repo.findAll().stream().noneMatch(r->c.equals(r.code))) return code;
            n++;
        }
    }

    public ReservationDto toDto(Reservation r){
        List<ServiceLineDto> lines=r.services.stream().map(l->new ServiceLineDto(l.service.id,l.service.name,l.priceSnapshot,l.quantity==null?1:l.quantity,
            PricingService.nz(l.priceSnapshot).multiply(BigDecimal.valueOf(l.quantity==null?1:l.quantity)))).toList();
        return new ReservationDto(r.id,r.code,r.customer.id,r.customer.fullName(),r.vehicle.id,VehicleService.label(r.vehicle),
            r.pickupAt,r.returnAt,r.pickupLocation,r.returnLocation,r.status,r.dailyPriceSnapshot,r.rentalAmount,
            r.discountAmount,r.taxRatePercent,r.taxAmount,r.servicesTotal,r.depositAmount,r.totalAmount,r.notes,lines,r.createdAt);
    }
}
