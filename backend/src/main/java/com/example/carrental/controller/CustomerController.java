package com.example.carrental.controller;
import com.example.carrental.dto.CustomerDtos.*;
import com.example.carrental.dto.VehicleDtos.DocumentDto;
import com.example.carrental.service.*;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {
    private final CustomerService customers;
    private final DocumentService documents;
    public CustomerController(CustomerService customers, DocumentService documents){this.customers=customers;this.documents=documents;}

    @GetMapping public List<CustomerDto> list(@RequestParam(required=false) String search,
                                              @RequestParam(defaultValue="false") boolean includeArchived){
        return customers.list(search, includeArchived);
    }
    @GetMapping("/{id}") public CustomerDto get(@PathVariable Long id){ return customers.get(id); }
    @GetMapping("/{id}/history") public Map<String,Object> history(@PathVariable Long id){ return customers.history(id); }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public CustomerDto create(@Valid @RequestBody CustomerRequest req){ return customers.create(req); }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public CustomerDto update(@PathVariable Long id, @Valid @RequestBody CustomerRequest req){ return customers.update(id,req); }

    @PostMapping("/{id}/archive")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public CustomerDto archive(@PathVariable Long id){ return customers.archive(id); }

    @PostMapping("/{id}/restore")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER')")
    public CustomerDto restore(@PathVariable Long id){ return customers.restore(id); }

    @PostMapping(value="/{id}/documents", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public DocumentDto uploadDocument(@PathVariable Long id, @RequestParam("file") MultipartFile file,
        @RequestParam(defaultValue="OTHER") String type, @RequestParam(required=false) String expirationDate,
        @RequestParam(required=false) String notes){
        LocalDate exp=expirationDate==null||expirationDate.isBlank()?null:LocalDate.parse(expirationDate);
        return documents.uploadCustomerDocument(id,file,type,exp,notes);
    }
    @GetMapping("/{id}/documents") public List<DocumentDto> documents(@PathVariable Long id){ return documents.customerDocuments(id); }
}
