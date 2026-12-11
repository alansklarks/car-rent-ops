package com.example.carrental.controller;
import com.example.carrental.dto.ReservationDtos.*;
import com.example.carrental.service.ReservationService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {
    private final ReservationService reservations;
    public ReservationController(ReservationService reservations){this.reservations=reservations;}

    @GetMapping public List<ReservationDto> list(@RequestParam(required=false) String status){ return reservations.list(status); }
    @GetMapping("/{id}") public ReservationDto get(@PathVariable Long id){ return reservations.get(id); }

    @PostMapping("/quote") public PricingBreakdown quote(@Valid @RequestBody ReservationRequest req){
        var q=reservations.quote(req);
        return new PricingBreakdown(q.billableDays(),q.rentalAmount(),q.discountAmount(),q.taxAmount(),q.servicesTotal(),q.depositAmount(),q.totalAmount(),q.dailyPrice(),q.weeklyPrice(),q.monthlyPrice());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public ReservationDto create(@Valid @RequestBody ReservationRequest req){ return reservations.create(req); }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public ReservationDto update(@PathVariable Long id, @Valid @RequestBody ReservationRequest req){ return reservations.update(id,req); }

    @PostMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public ReservationDto status(@PathVariable Long id, @Valid @RequestBody StatusRequest req){ return reservations.changeStatus(id,req.status()); }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public Map<String,String> delete(@PathVariable Long id){ reservations.delete(id); return Map.of("message","Reservation deleted"); }

    @GetMapping("/calendar")
    public List<ReservationDto> calendar(@RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                                         @RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) LocalDateTime to){
        return reservations.calendar(from,to);
    }
    @GetMapping("/upcoming") public List<ReservationDto> upcoming(){ return reservations.upcoming(); }
}
