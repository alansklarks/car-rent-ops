package com.example.carrental.repository;
import com.example.carrental.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByCustomerIdOrderByPaidAtDesc(Long customerId);
    List<Payment> findByRentalIdOrderByPaidAtAsc(Long rentalId);
    @Query("select coalesce(sum(p.amount),0) from Payment p where p.paidAt between :from and :to and p.type <> com.example.carrental.enums.PaymentType.REFUND")
    java.math.BigDecimal sumReceivedBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
    @Query("select coalesce(sum(p.amount),0) from Payment p where p.rental.id=:rentalId and p.type <> com.example.carrental.enums.PaymentType.REFUND")
    java.math.BigDecimal sumByRentalId(@Param("rentalId") Long rentalId);
}
