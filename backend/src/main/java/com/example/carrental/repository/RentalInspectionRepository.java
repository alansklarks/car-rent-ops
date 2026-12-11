package com.example.carrental.repository;
import com.example.carrental.entity.RentalInspection;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface RentalInspectionRepository extends JpaRepository<RentalInspection, Long> {
    List<RentalInspection> findByRentalIdOrderByRecordedAtAsc(Long rentalId);
}
