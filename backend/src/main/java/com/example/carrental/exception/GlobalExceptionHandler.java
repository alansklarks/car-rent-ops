package com.example.carrental.exception;
import com.example.carrental.security.CurrentUser;
import com.example.carrental.entity.AuditLog;
import com.example.carrental.repository.AuditLogRepository;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import java.time.LocalDateTime;
import java.util.*;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private final AuditLogRepository auditRepo;
    public GlobalExceptionHandler(AuditLogRepository auditRepo) { this.auditRepo = auditRepo; }

    public record ErrorBody(String code, String message, LocalDateTime timestamp) {}

    private ResponseEntity<Map<String,Object>> respond(HttpStatus status, String code, String message) {
        try {
            AuditLog a = new AuditLog();
            a.username = CurrentUser.username(); a.action = "ERROR/" + code; a.details = message;
            auditRepo.save(a);
        } catch (Exception ignored) {}
        return ResponseEntity.status(status).body(Map.of("error", new ErrorBody(code, message, LocalDateTime.now())));
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String,Object>> handleApi(ApiException e) {
        HttpStatus s = switch (e.code) {
            case "NOT_FOUND" -> HttpStatus.NOT_FOUND;
            case "CONFLICT" -> HttpStatus.CONFLICT;
            case "FORBIDDEN" -> HttpStatus.FORBIDDEN;
            default -> HttpStatus.BAD_REQUEST;
        };
        return respond(s, e.code, e.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String,Object>> handleValidation(MethodArgumentNotValidException e) {
        String msg = e.getBindingResult().getFieldErrors().stream()
            .map(fe -> fe.getField() + ": " + fe.getDefaultMessage()).reduce((a,b) -> a + "; " + b).orElse("Validation failed");
        return respond(HttpStatus.BAD_REQUEST, "VALIDATION", msg);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<Map<String,Object>> handleConstraint(ConstraintViolationException e) {
        return respond(HttpStatus.BAD_REQUEST, "VALIDATION", e.getMessage());
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String,Object>> handleIntegrity(DataIntegrityViolationException e) {
        return respond(HttpStatus.CONFLICT, "CONFLICT", "Data integrity violation (possible duplicate or referenced record): " + rootMsg(e));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String,Object>> handleUpload(MaxUploadSizeExceededException e) {
        return respond(HttpStatus.BAD_REQUEST, "FILE_TOO_LARGE", "Uploaded file exceeds the maximum size (10 MB)");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String,Object>> handleGeneric(Exception e) {
        log.error("Unhandled error", e);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Unexpected server error: " + e.getMessage());
    }

    private static String rootMsg(Throwable e) {
        Throwable t = e; while (t.getCause() != null) t = t.getCause();
        return t.getMessage();
    }
}
