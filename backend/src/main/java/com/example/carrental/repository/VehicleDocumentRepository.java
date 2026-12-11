package com.example.carrental.repository;
import com.example.carrental.entity.VehicleDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface VehicleDocumentRepository extends JpaRepository<VehicleDocument, Long> {
    List<VehicleDocument> findByVehicleIdOrderByCreatedAtDesc(Long vehicleId);
}
