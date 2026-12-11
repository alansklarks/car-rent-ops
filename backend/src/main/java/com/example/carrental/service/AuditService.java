package com.example.carrental.service;
import com.example.carrental.entity.AuditLog;
import com.example.carrental.repository.AuditLogRepository;
import com.example.carrental.security.CurrentUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {
    private static final Logger log = LoggerFactory.getLogger(AuditService.class);
    private final AuditLogRepository repo;
    public AuditService(AuditLogRepository repo) { this.repo = repo; }

    // Join the caller's transaction (default REQUIRED): the SQLite pool has a single
    // connection, so REQUIRES_NEW deadlocks waiting for a second connection.
    @Transactional
    public void log(String action, String entityType, Long entityId, String details) {
        try {
            AuditLog a = new AuditLog();
            a.username = CurrentUser.username(); a.action = action; a.entityType = entityType; a.entityId = entityId;
            a.details = details == null ? null : details.substring(0, Math.min(4000, details.length()));
            repo.save(a);
        } catch (Exception e) { log.warn("Audit log failed: {}", e.getMessage()); }
    }
}
