package com.example.carrental.repository;
import com.example.carrental.entity.RentalDamage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface RentalDamageRepository extends JpaRepository<RentalDamage, Long> {
    List<RentalDamage> findByRentalIdOrderByCreatedAtAsc(Long rentalId);
}
