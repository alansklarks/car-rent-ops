package com.example.carrental.repository;
import com.example.carrental.entity.AdditionalService;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AdditionalServiceRepository extends JpaRepository<AdditionalService, Long> {
    List<AdditionalService> findByActiveTrueOrderByNameAsc();
    boolean existsByNameIgnoreCase(String name);
}
