package com.example.carrental.controller;
import com.example.carrental.dto.ReportDtos.NotificationDto;
import com.example.carrental.service.NotificationService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notifications;
    public NotificationController(NotificationService notifications){this.notifications=notifications;}
    @GetMapping public List<NotificationDto> list(){ return notifications.list(); }
    @GetMapping("/unread-count") public Map<String,Object> unread(){ return Map.of("unread",notifications.unreadCount()); }
    @PostMapping("/{id}/read") public NotificationDto read(@PathVariable Long id){ return notifications.markRead(id); }
    @PostMapping("/read-all") public Map<String,String> readAll(){ notifications.markAllRead(); return Map.of("message","All notifications marked read"); }
}
