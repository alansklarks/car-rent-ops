package com.example.carrental.controller;
import com.example.carrental.dto.ReportDtos.*;
import com.example.carrental.service.ReportService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final ReportService reports;
    public DashboardController(ReportService reports){this.reports=reports;}
    @GetMapping public DashboardDto dashboard(){ return reports.dashboard(); }
}
