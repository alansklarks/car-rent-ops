package com.example.carrental.service;
import com.example.carrental.dto.ReportDtos.NotificationDto;
import com.example.carrental.entity.Notification;
import com.example.carrental.enums.NotificationType;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class NotificationService {
    private final NotificationRepository repo;
    public NotificationService(NotificationRepository repo){this.repo=repo;}

    @Transactional
    public Notification createIfAbsent(NotificationType type, String title, String message, String entityType, Long entityId){
        if(entityId!=null){
            boolean exists = repo.findByReadFlagFalseOrderByCreatedAtDesc().stream()
                .anyMatch(n -> n.type==type && java.util.Objects.equals(n.entityType,entityType) && java.util.Objects.equals(n.entityId,entityId));
            if(exists) return null;
        }
        Notification n=new Notification(); n.type=type; n.title=title; n.message=message; n.entityType=entityType; n.entityId=entityId;
        return repo.save(n);
    }
    public List<NotificationDto> list(){ return repo.findAllByOrderByCreatedAtDesc().stream().map(this::toDto).toList(); }
    public long unreadCount(){ return repo.countByReadFlagFalse(); }
    @Transactional public NotificationDto markRead(Long id){ Notification n=repo.findById(id).orElseThrow(()->ApiException.notFound("Notification",id)); n.readFlag=true; repo.save(n); return toDto(n); }
    @Transactional public void markAllRead(){ repo.findByReadFlagFalseOrderByCreatedAtDesc().forEach(n->{n.readFlag=true; repo.save(n);}); }
    public NotificationDto toDto(Notification n){ return new NotificationDto(n.id,n.type,n.title,n.message,n.entityType,n.entityId,n.readFlag,n.createdAt); }
}
