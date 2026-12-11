package com.example.carrental.controller;
import com.example.carrental.dto.PaymentDtos.*;
import com.example.carrental.service.*;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {
    private final PaymentService payments;
    private final ExpenseService expenses;
    private final InvoiceService invoices;
    private final RentalService rentals;
    public PaymentController(PaymentService payments, ExpenseService expenses, InvoiceService invoices, RentalService rentals){
        this.payments=payments; this.expenses=expenses; this.invoices=invoices; this.rentals=rentals;
    }

    @GetMapping public List<PaymentDto> list(){ return payments.list(); }
    @GetMapping("/by-rental/{rentalId}") public List<PaymentDto> byRental(@PathVariable Long rentalId){ return payments.byRental(rentalId); }
    @GetMapping("/by-customer/{customerId}") public List<PaymentDto> byCustomer(@PathVariable Long customerId){ return payments.byCustomer(customerId); }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE','ACCOUNTANT')")
    public PaymentDto record(@Valid @RequestBody PaymentRequest req){ return payments.record(req); }

    @GetMapping("/{id}/receipt")
    public ResponseEntity<byte[]> receipt(@PathVariable Long id) throws Exception {
        var p=payments.require(id);
        var rental=p.rental==null?null:rentals.require(p.rental.id);
        byte[] pdf=invoices.receiptPdf(p,rental);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"receipt-"+id+".pdf\"").body(pdf);
    }

    // Expenses nested under /api/payments/expenses and also /api/expenses (see ExpenseController)
    @GetMapping("/expenses") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','ACCOUNTANT')")
    public List<ExpenseDto> expenseList(){ return expenses.list(); }
}
