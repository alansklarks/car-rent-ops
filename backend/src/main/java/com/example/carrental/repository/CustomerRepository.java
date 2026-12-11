package com.example.carrental.repository;
import com.example.carrental.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
public interface CustomerRepository extends JpaRepository<Customer, Long> {
    @Query("select c from Customer c where c.archived=false and (lower(c.firstName) like lower(concat('%',:q,'%')) or lower(c.lastName) like lower(concat('%',:q,'%')) or lower(c.email) like lower(concat('%',:q,'%')) or lower(c.phone) like lower(concat('%',:q,'%'))) order by c.lastName, c.firstName")
    List<Customer> search(@Param("q") String q);
    List<Customer> findByArchivedFalseOrderByLastNameAscFirstNameAsc();
}
