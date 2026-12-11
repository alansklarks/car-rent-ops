package com.example.carrental.repository;
import com.example.carrental.entity.Maintenance;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface MaintenanceRepository extends JpaRepository<Maintenance, Long> {
    List<Maintenance> findByVehicleIdOrderByPerformedDateDesc(Long vehicleId);
    List<Maintenance> findByStatusOrderByNextMaintenanceDateAsc(String status);
    List<Maintenance> findAllByOrderByPerformedDateDesc();
}
