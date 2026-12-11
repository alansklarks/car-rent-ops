package com.example.carrental.repository;
import com.example.carrental.entity.Reservation;
import com.example.carrental.enums.ReservationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
public interface ReservationRepository extends JpaRepository<Reservation, Long> {
    @Query("select count(r) from Reservation r where r.vehicle.id=:vehicleId and r.status in :statuses and r.pickupAt < :end and r.returnAt > :start")
    long countOverlap(@Param("vehicleId") Long vehicleId, @Param("start") LocalDateTime start, @Param("end") LocalDateTime end, @Param("statuses") List<ReservationStatus> statuses);
    List<Reservation> findByStatusOrderByPickupAtAsc(ReservationStatus status);
    @Query("select r from Reservation r where r.pickupAt between :from and :to order by r.pickupAt")
    List<Reservation> findBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
    List<Reservation> findByCustomerIdOrderByPickupAtDesc(Long customerId);
    List<Reservation> findByVehicleIdOrderByPickupAtDesc(Long vehicleId);
    @Query("select r from Reservation r where r.status in :statuses order by r.pickupAt asc")
    List<Reservation> findByStatusInOrderByPickupAtAsc(@Param("statuses") List<ReservationStatus> statuses);
}
