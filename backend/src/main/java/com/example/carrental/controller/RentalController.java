package com.example.carrental.controller;
import com.example.carrental.dto.RentalDtos.*;
import com.example.carrental.service.*;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.*;

@RestController
@RequestMapping("/api/rentals")
public class RentalController {
    private final RentalService rentals;
    private final InvoiceService invoices;
    private final DocumentService documents;
    public RentalController(RentalService rentals, InvoiceService invoices, DocumentService documents){this.rentals=rentals;this.invoices=invoices;this.documents=documents;}

    @GetMapping public List<RentalDto> list(@RequestParam(required=false) String status){ return rentals.list(status); }
    @GetMapping("/active") public List<RentalDto> active(){ return rentals.active(); }
    @GetMapping("/overdue") public List<RentalDto> overdue(){ return rentals.overdue(); }
    @GetMapping("/{id}") public RentalDto get(@PathVariable Long id){ return rentals.get(id); }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public RentalDto start(@Valid @RequestBody StartRentalRequest req){ return rentals.start(req); }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public RentalDto complete(@PathVariable Long id, @Valid @RequestBody CompleteRentalRequest req){ return rentals.complete(id,req); }

    @PostMapping("/{id}/extend")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public RentalDto extend(@PathVariable Long id, @Valid @RequestBody ExtendRentalRequest req){ return rentals.extend(id,req); }

    @PostMapping("/{id}/inspections/{type}")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public RentalDto inspection(@PathVariable Long id, @PathVariable String type, @Valid @RequestBody InspectionRequest req){ return rentals.addInspection(id,type,req); }

    @PostMapping(value="/{id}/photos", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public Map<String,Object> photo(@PathVariable Long id, @RequestParam("file") MultipartFile file, @RequestParam(defaultValue="PICKUP") String kind){
        return documents.uploadRentalPhoto(id,file,kind);
    }

    @GetMapping("/{id}/invoice")
    public ResponseEntity<byte[]> invoicePdf(@PathVariable Long id) throws Exception {
        var rental=rentals.require(id);
        var inv=invoices.generateForRental(rental);
        byte[] pdf=invoices.pdfForInvoice(inv);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"invoice-"+inv.number+".pdf\"").body(pdf);
    }
    @GetMapping("/{id}/agreement")
    public ResponseEntity<byte[]> agreement(@PathVariable Long id) throws Exception {
        // Rental agreement reuses the invoice PDF renderer with rental details (documented simplification)
        return invoicePdf(id);
    }
}
