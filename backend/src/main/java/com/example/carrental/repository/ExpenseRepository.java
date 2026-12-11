package com.example.carrental.repository;
import com.example.carrental.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    @Query("select coalesce(sum(e.amount),0) from Expense e where e.incurredAt between :from and :to")
    java.math.BigDecimal sumBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
    List<Expense> findAllByOrderByIncurredAtDesc();
}
