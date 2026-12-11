package com.example.carrental.controller;
import com.example.carrental.dto.ReportDtos.*;
import com.example.carrental.service.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/reports")
@PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','ACCOUNTANT')")
public class ReportController {
    private final ReportService reports;
    private final ExportService exporter;
    private final RentalService rentals;
    private final PaymentService payments;
    private final ExpenseService expenses;
    private final VehicleService vehicles;
    public ReportController(ReportService reports, ExportService exporter, RentalService rentals, PaymentService payments, ExpenseService expenses, VehicleService vehicles){
        this.reports=reports; this.exporter=exporter; this.rentals=rentals; this.payments=payments; this.expenses=expenses; this.vehicles=vehicles;
    }

    @GetMapping
    public ReportDto report(@RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
                            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) LocalDateTime to){
        return reports.report(from,to);
    }

    @GetMapping(value="/export.csv", produces="text/csv")
    public ResponseEntity<byte[]> exportCsv(@RequestParam(required=false) String type){
        List<Map<String,Object>> rows=rowsFor(type);
        return ResponseEntity.ok().contentType(new MediaType("text","csv"))
            .header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"report.csv\"").body(exporter.toCsv(rows));
    }
    @GetMapping("/export.xlsx")
    public ResponseEntity<byte[]> exportExcel(@RequestParam(required=false) String type){
        List<Map<String,Object>> rows=rowsFor(type);
        return ResponseEntity.ok().contentType(new MediaType("application","vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
            .header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"report.xlsx\"").body(exporter.toExcel(type==null?"report":type,rows));
    }

    private List<Map<String,Object>> rowsFor(String type){
        String t=type==null?"summary":type.toLowerCase(Locale.ROOT);
        return switch(t){
            case "rentals" -> rentals.list(null).stream().map(r->{
                Map<String,Object> m=new LinkedHashMap<>(); m.put("code",r.code()); m.put("customer",r.customerName()); m.put("vehicle",r.vehicleLabel());
                m.put("startAt",String.valueOf(r.startAt())); m.put("plannedReturnAt",String.valueOf(r.plannedReturnAt()));
                m.put("status",r.status().name()); m.put("totalAmount",r.totalAmount()); m.put("outstanding",r.outstandingBalance()); return m; }).toList();
            case "payments" -> payments.list().stream().map(p->{
                Map<String,Object> m=new LinkedHashMap<>(); m.put("id",p.id()); m.put("customer",p.customerName()); m.put("amount",p.amount());
                m.put("method",String.valueOf(p.method())); m.put("type",String.valueOf(p.type())); m.put("paidAt",String.valueOf(p.paidAt())); return m; }).toList();
            case "expenses" -> expenses.list().stream().map(e->{
                Map<String,Object> m=new LinkedHashMap<>(); m.put("id",e.id()); m.put("category",e.category()); m.put("description",e.description());
                m.put("amount",e.amount()); m.put("incurredAt",String.valueOf(e.incurredAt())); m.put("vehicle",e.vehicleLabel()); return m; }).toList();
            case "vehicles" -> vehicles.list(null).stream().map(v->{
                Map<String,Object> m=new LinkedHashMap<>(); m.put("registrationNumber",v.registrationNumber()); m.put("manufacturer",v.manufacturer());
                m.put("model",v.model()); m.put("status",String.valueOf(v.status())); m.put("dailyRentalPrice",v.dailyRentalPrice()); m.put("mileage",v.mileage()); return m; }).toList();
            default -> {
                var rep=reports.report(null,null).summary();
                Map<String,Object> m=new LinkedHashMap<>();
                rep.forEach((k,v)->{ if(v instanceof Map) { ((Map<?,?>)v).forEach((kk,vv)->m.put(k+":"+kk,vv)); } else m.put(k,v); });
                yield List.of(m);
            }
        };
    }
}
