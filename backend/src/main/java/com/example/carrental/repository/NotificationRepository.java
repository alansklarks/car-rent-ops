package com.example.carrental.repository;
import com.example.carrental.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findAllByOrderByCreatedAtDesc();
    long countByReadFlagFalse();
    List<Notification> findByReadFlagFalseOrderByCreatedAtDesc();
}
