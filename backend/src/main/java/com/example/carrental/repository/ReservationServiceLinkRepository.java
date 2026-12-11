package com.example.carrental.repository;
import com.example.carrental.entity.ReservationServiceLink;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ReservationServiceLinkRepository extends JpaRepository<ReservationServiceLink, Long> {
    List<ReservationServiceLink> findByReservationId(Long reservationId);
}
