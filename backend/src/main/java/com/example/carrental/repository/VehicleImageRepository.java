package com.example.carrental.repository;
import com.example.carrental.entity.VehicleImage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface VehicleImageRepository extends JpaRepository<VehicleImage, Long> {
    List<VehicleImage> findByVehicleIdOrderByCreatedAtAsc(Long vehicleId);
}
