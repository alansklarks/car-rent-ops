package com.example.carrental.repository;
import com.example.carrental.entity.Vehicle;
import com.example.carrental.enums.VehicleStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
public interface VehicleRepository extends JpaRepository<Vehicle, Long> {
    long countByStatus(VehicleStatus status);
    long countByArchivedFalse();
    boolean existsByRegistrationNumberIgnoreCase(String reg);
    @Query("select v from Vehicle v where v.archived=false and (lower(v.registrationNumber) like lower(concat('%',:q,'%')) or lower(v.manufacturer) like lower(concat('%',:q,'%')) or lower(v.model) like lower(concat('%',:q,'%')) or lower(v.vin) like lower(concat('%',:q,'%'))) order by v.manufacturer, v.model")
    List<Vehicle> search(@Param("q") String q);
    List<Vehicle> findByArchivedFalseOrderByManufacturerAscModelAsc();
    List<Vehicle> findByStatusAndArchivedFalse(VehicleStatus status);
}
