package com.example.carrental.controller;
import com.example.carrental.dto.PaymentDtos.*;
import com.example.carrental.service.ExpenseService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {
    private final ExpenseService expenses;
    public ExpenseController(ExpenseService expenses){this.expenses=expenses;}
    @GetMapping public List<ExpenseDto> list(){ return expenses.list(); }
    @PostMapping @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','ACCOUNTANT')")
    public ExpenseDto create(@Valid @RequestBody ExpenseRequest req){ return expenses.create(req); }
    @PutMapping("/{id}") @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','ACCOUNTANT')")
    public ExpenseDto update(@PathVariable Long id, @Valid @RequestBody ExpenseRequest req){ return expenses.update(id,req); }
    @DeleteMapping("/{id}") @PreAuthorize("hasAnyRole('ADMINISTRATOR','ACCOUNTANT')")
    public Map<String,String> delete(@PathVariable Long id){ expenses.delete(id); return Map.of("message","Expense deleted"); }
}
