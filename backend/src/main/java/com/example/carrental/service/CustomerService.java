package com.example.carrental.service;
import com.example.carrental.dto.CustomerDtos.*;
import com.example.carrental.entity.Customer;
import com.example.carrental.repository.*;
import com.example.carrental.exception.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import java.math.BigDecimal;

@Service
@Transactional(readOnly = true)
public class CustomerService {
    private final CustomerRepository repo;
    private final RentalRepository rentals;
    private final ReservationRepository reservations;
    private final PaymentRepository payments;
    private final RentalDamageRepository damages;
    private final AuditService audit;
    public CustomerService(CustomerRepository repo, RentalRepository rentals, ReservationRepository reservations,
                           PaymentRepository payments, RentalDamageRepository damages, AuditService audit) {
        this.repo = repo; this.rentals = rentals; this.reservations = reservations; this.payments = payments; this.damages = damages; this.audit = audit;
    }

    public List<CustomerDto> list(String search) { return list(search, false); }

    public List<CustomerDto> list(String search, boolean includeArchived) {
        if (includeArchived) {
            String q = search == null ? "" : search.trim().toLowerCase();
            return repo.findAll().stream()
                .filter(c -> q.isEmpty() || (c.firstName + " " + c.lastName + " " + (c.email == null ? "" : c.email) + " " + (c.phone == null ? "" : c.phone)).toLowerCase().contains(q))
                .sorted(java.util.Comparator.comparing((Customer c) -> c.lastName).thenComparing(c -> c.firstName))
                .map(this::toDto).toList();
        }
        var list = (search == null || search.isBlank()) ? repo.findByArchivedFalseOrderByLastNameAscFirstNameAsc() : repo.search(search);
        return list.stream().map(this::toDto).toList();
    }
    public CustomerDto get(Long id) { return toDto(require(id)); }

    @Transactional
    public CustomerDto create(CustomerRequest req) {
        Customer c = new Customer(); apply(c, req); repo.save(c);
        audit.log("CREATE", "Customer", c.id, c.fullName());
        return toDto(c);
    }
    @Transactional
    public CustomerDto update(Long id, CustomerRequest req) {
        Customer c = require(id); apply(c, req); repo.save(c);
        audit.log("UPDATE", "Customer", c.id, c.fullName());
        return toDto(c);
    }
    @Transactional
    public CustomerDto archive(Long id) {
        Customer c = require(id); c.archived = true; repo.save(c);
        audit.log("ARCHIVE", "Customer", c.id, c.fullName()); return toDto(c);
    }
    @Transactional
    public CustomerDto restore(Long id) {
        Customer c = require(id); c.archived = false; repo.save(c);
        audit.log("RESTORE", "Customer", c.id, c.fullName()); return toDto(c);
    }

    public Map<String,Object> history(Long id) {
        Customer c = require(id);
        var rs = rentals.findByCustomerIdOrderByStartAtDesc(id);
        BigDecimal spent = rs.stream().map(r -> PricingService.nz(r.totalAmount)).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal outstanding = rs.stream().map(r -> PricingService.nz(r.outstandingBalance)).reduce(BigDecimal.ZERO, BigDecimal::add);
        Map<String,Object> m = new LinkedHashMap<>();
        m.put("customer", toDto(c));
        m.put("reservations", reservations.findByCustomerIdOrderByPickupAtDesc(id).stream().map(r -> Map.of("id", r.id, "code", String.valueOf(r.code), "status", r.status.name(), "pickupAt", String.valueOf(r.pickupAt), "totalAmount", PricingService.nz(r.totalAmount))).toList());
        m.put("rentals", rs.stream().map(r -> Map.of("id", r.id, "code", String.valueOf(r.code), "status", r.status.name(), "startAt", String.valueOf(r.startAt), "totalAmount", PricingService.nz(r.totalAmount), "outstandingBalance", PricingService.nz(r.outstandingBalance))).toList());
        m.put("payments", payments.findByCustomerIdOrderByPaidAtDesc(id).stream().map(p -> Map.of("id", p.id, "amount", PricingService.nz(p.amount), "method", p.method.name(), "type", p.type.name(), "paidAt", String.valueOf(p.paidAt))).toList());
        m.put("damages", rs.stream().flatMap(r -> damages.findByRentalIdOrderByCreatedAtAsc(r.id).stream()).map(d -> Map.of("rentalId", d.rental.id, "description", String.valueOf(d.description), "cost", PricingService.nz(d.cost))).toList());
        m.put("totalSpent", spent); m.put("outstandingBalance", outstanding);
        return m;
    }

    public Customer require(Long id) { return repo.findById(id).orElseThrow(() -> ApiException.notFound("Customer", id)); }
    private void apply(Customer c, CustomerRequest r) {
        c.firstName = r.firstName(); c.lastName = r.lastName(); c.phone = r.phone(); c.email = r.email();
        c.personalId = r.personalId(); c.dateOfBirth = r.dateOfBirth(); c.address = r.address();
        c.drivingLicenseNumber = r.drivingLicenseNumber(); c.drivingLicenseIssueDate = r.drivingLicenseIssueDate();
        c.drivingLicenseExpirationDate = r.drivingLicenseExpirationDate(); c.notes = r.notes();
    }
    public CustomerDto toDto(Customer c) {
        return new CustomerDto(c.id, c.firstName, c.lastName, c.phone, c.email, c.personalId, c.dateOfBirth, c.address,
            c.drivingLicenseNumber, c.drivingLicenseIssueDate, c.drivingLicenseExpirationDate, c.notes, c.archived, c.registrationDate);
    }
}
