package com.example.carrental.service;
import com.example.carrental.dto.PaymentDtos.*;
import com.example.carrental.entity.*;
import com.example.carrental.enums.*;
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
public class PaymentService {
    private final PaymentRepository repo;
    private final RentalRepository rentals;
    private final ReservationRepository reservations;
    private final CustomerService customers;
    private final InvoiceRepository invoices;
    private final AuditService audit;
    public PaymentService(PaymentRepository repo, RentalRepository rentals, ReservationRepository reservations,
                          CustomerService customers, InvoiceRepository invoices, AuditService audit){
        this.repo=repo; this.rentals=rentals; this.reservations=reservations; this.customers=customers; this.invoices=invoices; this.audit=audit;
    }

    public List<PaymentDto> list(){ return repo.findAll().stream().sorted((a,b)->b.paidAt.compareTo(a.paidAt)).map(this::toDto).toList(); }
    public List<PaymentDto> byRental(Long rentalId){ return repo.findByRentalIdOrderByPaidAtAsc(rentalId).stream().map(this::toDto).toList(); }
    public List<PaymentDto> byCustomer(Long customerId){ return repo.findByCustomerIdOrderByPaidAtDesc(customerId).stream().map(this::toDto).toList(); }

    @Transactional
    public PaymentDto record(PaymentRequest req){
        Customer c=customers.require(req.customerId());
        Rental rental=null; Reservation reservation=null;
        if(req.rentalId()!=null) rental=rentals.findById(req.rentalId()).orElseThrow(()->ApiException.notFound("Rental",req.rentalId()));
        if(req.reservationId()!=null) reservation=reservations.findById(req.reservationId()).orElseThrow(()->ApiException.notFound("Reservation",req.reservationId()));
        Payment p=new Payment();
        p.customer=c; p.rental=rental; p.reservation=reservation; p.amount=PricingService.money(req.amount());
        p.method=req.method(); p.type=req.type(); p.reference=req.reference(); p.notes=req.notes();
        p.paidAt=req.paidAt()!=null?req.paidAt():LocalDateTime.now(); p.recordedBy=CurrentUser.username();
        repo.save(p);
        if(rental!=null) recalculateRental(rental);
        audit.log("CREATE","Payment",p.id, req.type()+" "+p.amount+" "+req.method());
        return toDto(p);
    }

    @Transactional
    public void recalculateRental(Rental rental){
        BigDecimal received = repo.sumByRentalId(rental.id);
        BigDecimal refunds = repo.findByRentalIdOrderByPaidAtAsc(rental.id).stream()
            .filter(p->p.type==PaymentType.REFUND).map(p->PricingService.nz(p.amount)).reduce(BigDecimal.ZERO,BigDecimal::add);
        // sumByRentalId already excludes REFUND rows; subtract refunds explicitly
        BigDecimal paid = PricingService.money(received.subtract(refunds));
        rental.amountPaid=paid;
        BigDecimal outstanding = PricingService.nz(rental.totalAmount).subtract(paid).subtract(PricingService.nz(rental.depositApplied));
        rental.outstandingBalance = outstanding.signum()<0?BigDecimal.ZERO: PricingService.money(outstanding);
        rentals.save(rental);
        invoices.findByRentalId(rental.id).ifPresent(inv->{
            if(PricingService.nz(rental.totalAmount).compareTo(BigDecimal.ZERO)==0 || paid.add(PricingService.nz(rental.depositApplied)).compareTo(PricingService.nz(rental.totalAmount))>=0) inv.status="PAID";
            else if(paid.signum()>0) inv.status="PARTIALLY_PAID";
            else inv.status="UNPAID";
            invoices.save(inv);
        });
    }

    public Payment require(Long id){ return repo.findById(id).orElseThrow(()->ApiException.notFound("Payment",id)); }

    public PaymentDto toDto(Payment p){
        return new PaymentDto(p.id,p.rental==null?null:p.rental.id,p.reservation==null?null:p.reservation.id,
            p.customer.id,p.customer.fullName(),p.amount,p.method,p.type,p.reference,p.paidAt,p.notes,p.recordedBy);
    }
}
