package com.example.carrental.repository;
import com.example.carrental.entity.Rental;
import com.example.carrental.enums.RentalStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
public interface RentalRepository extends JpaRepository<Rental, Long> {
    List<Rental> findByStatusOrderByStartAtAsc(RentalStatus status);
    List<Rental> findByCustomerIdOrderByStartAtDesc(Long customerId);
    List<Rental> findByVehicleIdOrderByStartAtDesc(Long vehicleId);
    @Query("select count(r) from Rental r where r.vehicle.id=:vehicleId and r.status=:status and r.startAt < :end and r.plannedReturnAt > :start")
    long countOverlap(@Param("vehicleId") Long vehicleId, @Param("start") LocalDateTime start, @Param("end") LocalDateTime end, @Param("status") RentalStatus status);
    @Query("select coalesce(sum(r.totalAmount),0) from Rental r where r.startAt between :from and :to and r.status <> com.example.carrental.enums.RentalStatus.CANCELLED")
    java.math.BigDecimal sumRevenueBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
    @Query("select coalesce(sum(r.outstandingBalance),0) from Rental r where r.status=:status")
    java.math.BigDecimal sumOutstanding(@Param("status") RentalStatus status);
}
