package com.example.carrental.repository;
import com.example.carrental.entity.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    Optional<Invoice> findByRentalId(Long rentalId);
    List<Invoice> findAllByOrderByCreatedAtDesc();
    long count();
}
