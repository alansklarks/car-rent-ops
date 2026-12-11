package com.example.carrental.service;
import com.example.carrental.dto.RentalDtos.*;
import com.example.carrental.dto.ReservationDtos;
import com.example.carrental.entity.*;
import com.example.carrental.enums.*;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.*;
import com.example.carrental.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.*;
import java.time.*;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class RentalService {
    private final RentalRepository repo;
    private final ReservationRepository reservations;
    private final CustomerService customers;
    private final VehicleService vehicles;
    private final RentalInspectionRepository inspections;
    private final RentalDamageRepository damagesRepo;
    private final AdditionalServiceRepository servicesRepo;
    private final PricingService pricing;
    private final SettingsService settings;
    private final AuditService audit;
    private final InvoiceService invoices;

    public RentalService(RentalRepository repo, ReservationRepository reservations, CustomerService customers,
                         VehicleService vehicles, RentalInspectionRepository inspections, RentalDamageRepository damagesRepo,
                         AdditionalServiceRepository servicesRepo, PricingService pricing, SettingsService settings,
                         AuditService audit, InvoiceService invoices){
        this.repo=repo; this.reservations=reservations; this.customers=customers; this.vehicles=vehicles;
        this.inspections=inspections; this.damagesRepo=damagesRepo; this.servicesRepo=servicesRepo;
        this.pricing=pricing; this.settings=settings; this.audit=audit; this.invoices=invoices;
    }

    public List<RentalDto> list(String status){
        if(status!=null && !status.isBlank()){
            try{ return repo.findByStatusOrderByStartAtAsc(RentalStatus.valueOf(status.toUpperCase())).stream().map(this::toDto).toList(); }
            catch(Exception e){ throw ApiException.badRequest("Unknown rental status: "+status); }
        }
        return repo.findAll().stream().sorted((a,b)->b.startAt.compareTo(a.startAt)).map(this::toDto).toList();
    }
    public List<RentalDto> active(){ return repo.findByStatusOrderByStartAtAsc(RentalStatus.ACTIVE).stream().map(this::toDto).toList(); }
    public List<RentalDto> overdue(){
        LocalDateTime now=LocalDateTime.now();
        return repo.findByStatusOrderByStartAtAsc(RentalStatus.ACTIVE).stream().filter(r->r.plannedReturnAt.isBefore(now)).map(this::toDto).toList();
    }
    public RentalDto get(Long id){ return toDto(require(id)); }

    @Transactional
    public RentalDto start(StartRentalRequest req){
        LocalDateTime startAt = req.startAt()!=null?req.startAt():LocalDateTime.now();
        Reservation reservation=null;
        Customer customer; Vehicle vehicle;
        if(req.reservationId()!=null){
            reservation=reservations.findById(req.reservationId()).orElseThrow(()->ApiException.notFound("Reservation",req.reservationId()));
            if(reservation.status!=ReservationStatus.CONFIRMED && reservation.status!=ReservationStatus.PENDING)
                throw ApiException.conflict("Reservation is "+reservation.status+" and cannot be started");
            customer=reservation.customer; vehicle=reservation.vehicle;
            startAt=reservation.pickupAt;
        } else {
            customer=customers.require(req.customerId()); vehicle=vehicles.require(req.vehicleId());
        }
        if(customer.archived) throw ApiException.badRequest("Customer is archived");
        // Driving licence verification
        if(customer.drivingLicenseNumber==null||customer.drivingLicenseNumber.isBlank())
            throw ApiException.badRequest("Customer has no driving license on file");
        if(customer.drivingLicenseExpirationDate!=null && customer.drivingLicenseExpirationDate.isBefore(startAt.toLocalDate()))
            throw ApiException.badRequest("Customer driving license expired on "+customer.drivingLicenseExpirationDate);
        if(vehicle.archived) throw ApiException.badRequest("Vehicle is archived");
        if(vehicle.status==VehicleStatus.INACTIVE||vehicle.status==VehicleStatus.OUT_OF_SERVICE||vehicle.status==VehicleStatus.UNDER_MAINTENANCE)
            throw ApiException.conflict("Vehicle is "+vehicle.status+" and cannot be rented");
        // Double-booking: active rentals overlapping planned period (excluding this reservation's own block)
        long overlap = repo.countOverlap(vehicle.id,startAt,req.plannedReturnAt(),RentalStatus.ACTIVE);
        if(overlap>0) throw ApiException.conflict("Vehicle already has an active rental overlapping this period");

        BigDecimal servicesTotal=BigDecimal.ZERO;
        List<ReservationDtos.ServiceLine> lines = req.services();
        if(reservation!=null && (lines==null||lines.isEmpty())){
            // carry reservation services pricing
            servicesTotal=PricingService.nz(reservation.servicesTotal);
        } else if(lines!=null){
            for(var s:lines){ AdditionalService svc=servicesRepo.findById(s.serviceId()).orElseThrow(()->ApiException.notFound("Additional service",s.serviceId()));
                servicesTotal=servicesTotal.add(PricingService.nz(svc.price).multiply(BigDecimal.valueOf(s.quantity()))); }
        }
        BigDecimal taxRate=req.taxRatePercent()!=null?req.taxRatePercent():settings.getDecimal("default_tax_rate_percent");
        if(reservation!=null && req.taxRatePercent()==null) taxRate=PricingService.nz(reservation.taxRatePercent);
        var q=pricing.quote(startAt,req.plannedReturnAt(),vehicle.dailyRentalPrice,vehicle.weeklyRentalPrice,vehicle.monthlyRentalPrice,
            req.customDailyPrice(),BigDecimal.ZERO,req.discountAmount(),req.discountPercent(),taxRate,servicesTotal,
            settings.getDecimal("default_deposit_percent"),req.depositOverride());
        // If converting a reservation with pre-agreed amounts and no overrides, honour its pricing
        if(reservation!=null && req.discountAmount()==null && req.discountPercent()==null && req.customDailyPrice()==null){
            q=new PricingService.Quote(q.billableDays(),PricingService.nz(reservation.rentalAmount),PricingService.nz(reservation.discountAmount),
                PricingService.nz(reservation.taxAmount),PricingService.nz(reservation.servicesTotal),PricingService.nz(reservation.depositAmount),
                PricingService.nz(reservation.totalAmount),PricingService.nz(reservation.dailyPriceSnapshot),q.weeklyPrice(),q.monthlyPrice());
        }

        Rental r=new Rental();
        r.code=nextCode(); r.reservation=reservation; r.customer=customer; r.vehicle=vehicle;
        r.startAt=startAt; r.plannedReturnAt=req.plannedReturnAt(); r.status=RentalStatus.ACTIVE;
        r.startMileage=req.startMileage(); r.returnMileage=null;
        r.startFuelLevelPercent=req.startFuelLevelPercent(); r.pickupCondition=req.pickupCondition(); r.pickupPhotoPaths=req.pickupPhotoPaths();
        r.baseAmount=q.rentalAmount(); r.discountAmount=q.discountAmount(); r.taxRatePercent=taxRate; r.taxAmount=q.taxAmount();
        r.servicesTotal=q.servicesTotal(); r.depositAmount=q.depositAmount(); r.totalAmount=q.totalAmount();
        r.amountPaid=BigDecimal.ZERO; r.outstandingBalance=q.totalAmount(); r.notes=req.notes(); r.createdBy=CurrentUser.username();
        repo.save(r);

        RentalInspection insp=new RentalInspection(); insp.rental=r; insp.inspectionType="PICKUP";
        insp.mileage=r.startMileage; insp.fuelLevelPercent=r.startFuelLevelPercent; insp.conditionNotes=r.pickupCondition;
        insp.photoPaths=r.pickupPhotoPaths; insp.recordedAt=startAt; insp.recordedBy=CurrentUser.username();
        inspections.save(insp);

        vehicle.status=VehicleStatus.RENTED;
        if(vehicle.mileage!=null && r.startMileage!=null) vehicle.mileage=Math.max(vehicle.mileage,r.startMileage);
        if(reservation!=null){ reservation.status=ReservationStatus.ACTIVE; }

        audit.log("CREATE","Rental",r.id,r.code);
        return toDto(r);
    }

    @Transactional
    public RentalDto extend(Long id, ExtendRentalRequest req){
        Rental r=require(id);
        if(r.status!=RentalStatus.ACTIVE) throw ApiException.conflict("Only active rentals can be extended");
        if(!req.newPlannedReturnAt().isAfter(r.plannedReturnAt)) throw ApiException.badRequest("New return must be after current planned return");
        Vehicle v=r.vehicle;
        var q=pricing.quote(r.startAt,req.newPlannedReturnAt(),v.dailyRentalPrice,v.weeklyRentalPrice,v.monthlyRentalPrice,
            null,BigDecimal.ZERO,r.discountAmount,null,r.taxRatePercent,r.servicesTotal,
            settings.getDecimal("default_deposit_percent"),r.depositAmount);
        r.plannedReturnAt=req.newPlannedReturnAt();
        r.baseAmount=q.rentalAmount(); r.taxAmount=q.taxAmount(); r.totalAmount=q.totalAmount(); r.depositAmount=q.depositAmount();
        recomputeOutstanding(r);
        repo.save(r); audit.log("EXTEND","Rental",r.id,r.code+" -> "+req.newPlannedReturnAt());
        return toDto(r);
    }

    @Transactional
    public RentalDto addInspection(Long id, String type, InspectionRequest req){
        Rental r=require(id);
        RentalInspection insp=new RentalInspection(); insp.rental=r; insp.inspectionType=type.toUpperCase();
        insp.mileage=req.mileage(); insp.fuelLevelPercent=req.fuelLevelPercent(); insp.conditionNotes=req.conditionNotes();
        insp.photoPaths=req.photoPaths(); insp.damages=req.damages(); insp.recordedBy=CurrentUser.username();
        inspections.save(insp);
        audit.log("INSPECTION","Rental",r.id,type);
        return toDto(r);
    }

    @Transactional
    public RentalDto complete(Long id, CompleteRentalRequest req){
        Rental r=require(id);
        if(r.status!=RentalStatus.ACTIVE) throw ApiException.conflict("Rental is already "+r.status);
        if(req.actualReturnAt().isBefore(r.startAt)) throw ApiException.badRequest("Actual return cannot be before rental start");

        // Damages
        BigDecimal damageTotal=BigDecimal.ZERO;
        if(req.damages()!=null) for(var d:req.damages()){
            RentalDamage rd=new RentalDamage(); rd.rental=r; rd.description=d.description(); rd.cost=PricingService.money(d.cost());
            damagesRepo.save(rd); damageTotal=damageTotal.add(rd.cost);
        }
        // Late fee
        long lateDays=pricing.lateDays(r.plannedReturnAt,req.actualReturnAt());
        BigDecimal latePerDay = req.lateFeePerDay()!=null?req.lateFeePerDay():
            PricingService.nz(r.vehicle.dailyRentalPrice).multiply(settings.getDecimal("late_fee_percent_of_daily")).divide(BigDecimal.valueOf(100),2,RoundingMode.HALF_UP);
        BigDecimal lateFee=PricingService.money(latePerDay.multiply(BigDecimal.valueOf(lateDays)));
        // Mileage fee
        BigDecimal mileageFee=BigDecimal.ZERO;
        if(r.startMileage!=null && req.returnMileage()!=null && req.returnMileage()>=r.startMileage){
            long driven=req.returnMileage()-r.startMileage;
            long included;
            if(req.includedMileageKm()!=null) included=req.includedMileageKm();
            else included=settings.getDecimal("included_mileage_per_day_km").longValue()*Math.max(1,pricing.billableDays(r.startAt,r.plannedReturnAt));
            long excess=Math.max(0,driven-included);
            BigDecimal perKm=req.mileageFeePerKm()!=null?req.mileageFeePerKm():settings.getDecimal("default_mileage_fee_per_km");
            mileageFee=PricingService.money(perKm.multiply(BigDecimal.valueOf(excess)));
        }
        // Fuel fee
        BigDecimal fuelFee=BigDecimal.ZERO;
        if(r.startFuelLevelPercent!=null && req.returnFuelLevelPercent()!=null){
            int missing=Math.max(0,r.startFuelLevelPercent-req.returnFuelLevelPercent());
            BigDecimal perPct=req.fuelPricePerPercent()!=null?req.fuelPricePerPercent():settings.getDecimal("fuel_price_per_percent");
            fuelFee=PricingService.money(perPct.multiply(BigDecimal.valueOf(missing)));
        }

        r.actualReturnAt=req.actualReturnAt(); r.returnMileage=req.returnMileage(); r.returnFuelLevelPercent=req.returnFuelLevelPercent();
        r.returnCondition=req.returnCondition(); r.returnPhotoPaths=req.returnPhotoPaths();
        r.lateFee=lateFee; r.mileageFee=mileageFee; r.fuelFee=fuelFee; r.damageFee=PricingService.money(damageTotal);
        r.additionalFee=PricingService.money(req.additionalFee());
        BigDecimal depositApplied=req.depositApplied()!=null?PricingService.money(req.depositApplied()):BigDecimal.ZERO;
        if(depositApplied.compareTo(PricingService.nz(r.depositAmount))>0) depositApplied=PricingService.money(r.depositAmount);
        r.depositApplied=depositApplied;

        BigDecimal total=PricingService.nz(r.baseAmount).subtract(PricingService.nz(r.discountAmount))
            .add(PricingService.nz(r.taxAmount)).add(PricingService.nz(r.servicesTotal))
            .add(lateFee).add(mileageFee).add(fuelFee).add(r.damageFee).add(r.additionalFee);
        r.totalAmount=PricingService.money(total);
        r.status=RentalStatus.COMPLETED;
        recomputeOutstanding(r);
        repo.save(r);

        RentalInspection insp=new RentalInspection(); insp.rental=r; insp.inspectionType="RETURN";
        insp.mileage=r.returnMileage; insp.fuelLevelPercent=r.returnFuelLevelPercent; insp.conditionNotes=r.returnCondition;
        insp.photoPaths=r.returnPhotoPaths; insp.recordedAt=req.actualReturnAt(); insp.recordedBy=CurrentUser.username();
        inspections.save(insp);

        Vehicle v=r.vehicle;
        if(req.returnMileage()!=null) v.mileage=req.returnMileage();
        if(v.status!=VehicleStatus.OUT_OF_SERVICE && v.status!=VehicleStatus.UNDER_MAINTENANCE) v.status=VehicleStatus.AVAILABLE;
        if(r.reservation!=null) r.reservation.status=ReservationStatus.COMPLETED;

        invoices.generateForRental(r);
        audit.log("COMPLETE","Rental",r.id,r.code+" total="+r.totalAmount+" outstanding="+r.outstandingBalance);
        return toDto(r);
    }

    private void recomputeOutstanding(Rental r){
        BigDecimal outstanding=PricingService.nz(r.totalAmount).subtract(PricingService.nz(r.amountPaid)).subtract(PricingService.nz(r.depositApplied));
        r.outstandingBalance=outstanding.signum()<0?BigDecimal.ZERO:PricingService.money(outstanding);
    }
    public void refreshOutstanding(Rental r){ recomputeOutstanding(r); repo.save(r); }

    public Rental require(Long id){ return repo.findById(id).orElseThrow(()->ApiException.notFound("Rental",id)); }
    private String nextCode(){
        long n=repo.count()+1;
        while(true){
            String code=String.format("RNT-%04d",n);
            final String c=code;
            if(repo.findAll().stream().noneMatch(x->c.equals(x.code))) return code;
            n++;
        }
    }
    public RentalDto toDto(Rental r){
        List<DamageLine> dmg=damagesRepo.findByRentalIdOrderByCreatedAtAsc(r.id).stream().map(d->new DamageLine(d.description,d.cost)).toList();
        return new RentalDto(r.id,r.code,r.reservation==null?null:r.reservation.id,r.customer.id,r.customer.fullName(),
            r.vehicle.id,VehicleService.label(r.vehicle),r.startAt,r.plannedReturnAt,r.actualReturnAt,r.status,
            r.startMileage,r.returnMileage,r.startFuelLevelPercent,r.returnFuelLevelPercent,r.pickupCondition,r.returnCondition,
            r.pickupPhotoPaths,r.returnPhotoPaths,r.baseAmount,r.discountAmount,r.taxRatePercent,r.taxAmount,r.servicesTotal,
            r.lateFee,r.mileageFee,r.fuelFee,r.damageFee,r.additionalFee,r.depositAmount,r.depositApplied,
            r.totalAmount,r.amountPaid,r.outstandingBalance,r.notes,dmg,r.createdAt);
    }
}
