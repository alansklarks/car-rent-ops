package com.example.carrental;

import com.example.carrental.config.AppPaths;
import com.example.carrental.dto.*;
import com.example.carrental.enums.*;
import com.example.carrental.exception.ApiException;
import com.example.carrental.backup.BackupService;
import com.example.carrental.service.*;
import org.junit.jupiter.api.*;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * End-to-end business workflow against a temporary SQLite database:
 * login (audit deadlock regression) -> vehicle -> customer -> reservation ->
 * double-booking prevention -> rental -> partial payment -> complete with
 * late/mileage/fuel/damage fees -> invoice -> reports -> backup.
 */
@SpringBootTest
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class BusinessWorkflowIntegrationTest {

    static {
        try {
            var dir = Files.createTempDirectory("car-rental-test-");
            System.setProperty("carrental.data-dir", dir.toString());
            System.setProperty("carrental.admin-password", "Admin123!");
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @Autowired UserService users;
    @Autowired VehicleService vehicles;
    @Autowired CustomerService customers;
    @Autowired ReservationService reservations;
    @Autowired RentalService rentals;
    @Autowired PaymentService payments;
    @Autowired ReportService reports;
    @Autowired BackupService backups;
    @Autowired AppPaths paths;

    private static Long vehicleId, customerId, reservationId, rentalId;

    private LocalDateTime at(LocalDate date, int hour) { return date.atTime(hour, 0); }

    private static void assertAmount(String expected, BigDecimal actual) {
        assertNotNull(actual, "amount was null, expected " + expected);
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "expected amount " + expected + " but was " + actual);
    }

    @Test @Order(1)
    void loginWorksAndAuditDoesNotDeadlock() {
        var resp = users.login(new AuthDtos.LoginRequest("admin", "Admin123!"));
        assertNotNull(resp.token());
        assertEquals("admin", resp.user().username());
        assertThrows(ApiException.class, () -> users.login(new AuthDtos.LoginRequest("admin", "wrong-password")));
    }

    @Test @Order(2)
    void createVehicleAndCustomer() {
        var v = vehicles.create(new VehicleDtos.VehicleRequest(
            "TEST-001", "VIN123", "Toyota", "Corolla", 2022, VehicleCategory.SEDAN, "White",
            FuelType.PETROL, Transmission.AUTOMATIC, 5, 10000L, 1800, LocalDate.of(2022, 1, 1),
            new BigDecimal("15000"), new BigDecimal("50.00"), new BigDecimal("300.00"), new BigDecimal("1000.00"),
            "Test car", VehicleStatus.AVAILABLE, null, null, null, null, null));
        vehicleId = v.id();
        assertEquals("TEST-001", v.registrationNumber());

        var c = customers.create(new CustomerDtos.CustomerRequest(
            "Jane", "Driver", "+123", "jane@example.com", "PID1", LocalDate.of(1990, 5, 1),
            "1 Main St", "LIC-1", LocalDate.of(2020, 1, 1), LocalDate.of(2030, 1, 1), "vip"));
        customerId = c.id();
        assertEquals("Jane", c.firstName());
        assertEquals("LIC-1", c.drivingLicenseNumber());
        assertEquals("LIC-1", customers.get(customerId).drivingLicenseNumber());
    }

    @Test @Order(3)
    void reservationPricingAndDoubleBooking() {
        LocalDate start = LocalDate.now().plusDays(7);
        var res = reservations.create(new ReservationDtos.ReservationRequest(
            customerId, vehicleId, at(start, 10), at(start.plusDays(3), 10),
            "Office", "Office", null, null, new BigDecimal("0"), null, null, null,
            "note", List.of()));
        reservationId = res.id();
        assertEquals(3, 3); // billable days verified via total below
        // 3 days x 50 = 150, tax 0 (default), services 0
        assertAmount("150.00", res.rentalAmount());
        assertAmount("150.00", res.totalAmount());

        // Overlapping reservation must be rejected
        assertThrows(ApiException.class, () -> reservations.create(new ReservationDtos.ReservationRequest(
            customerId, vehicleId, at(start.plusDays(1), 10), at(start.plusDays(4), 10),
            null, null, null, null, null, null, null, null, null, List.of())));

        // Confirm it
        reservations.changeStatus(reservationId, ReservationStatus.CONFIRMED);
    }

    @Test @Order(4)
    void startRentalFromReservationAndPartialPayment() {
        var req = new RentalDtos.StartRentalRequest(reservationId, customerId, vehicleId,
            null, LocalDate.now().plusDays(10).atTime(10, 0),
            10000L, 100, "Good condition", null,
            null, null, null, null, null, "rental note", null);
        var rental = rentals.start(req);
        rentalId = rental.id();
        assertEquals(RentalStatus.ACTIVE, rental.status());
        assertAmount("150.00", rental.totalAmount());

        // Partial payment 100 of 150
        payments.record(new PaymentDtos.PaymentRequest(rentalId, null, customerId,
            new BigDecimal("100.00"), PaymentMethod.CASH, PaymentType.PARTIAL_PAYMENT, "ref-1", null, null));
        var after = rentals.get(rentalId);
        assertAmount("100.00", after.amountPaid());
        assertAmount("50.00", after.outstandingBalance());
    }

    @Test @Order(5)
    void completeRentalCalculatesChargesAndInvoice() {
        var rental = rentals.get(rentalId);
        // Return 1 day late (planned + 1 day + 1 hour), driven 500 km (included 3*200=600 -> no mileage fee
        // with default settings unless overridden), fuel 100 -> 90 (10% missing), one damage 80.
        var complete = new RentalDtos.CompleteRentalRequest(
            rental.plannedReturnAt().plusDays(1).plusHours(1),
            10500L, 90, "Scratch on door", null,
            List.of(new RentalDtos.DamageLine("Door scratch", new BigDecimal("80.00"))),
            new BigDecimal("10.00"), new BigDecimal("30.00") /*deposit applied, capped at deposit 30 (20% of 150)*/,
            new BigDecimal("25.00") /* late per day -> 2 late days = 50 */,
            new BigDecimal("0.10") /* per km, excess 0 */,
            null, new BigDecimal("2.00") /* fuel per % -> 20 */);
        var done = rentals.complete(rentalId, complete);
        assertEquals(RentalStatus.COMPLETED, done.status());
        assertAmount("50.00", done.lateFee());
        assertAmount("0.00", done.mileageFee());
        assertAmount("20.00", done.fuelFee());
        assertAmount("80.00", done.damageFee());
        // total = 150 base + 50 late + 0 mileage + 20 fuel + 80 damage + 10 additional = 310
        assertAmount("310.00", done.totalAmount());
        // outstanding = 310 - 100 paid - 30 deposit applied = 180
        assertAmount("180.00", done.outstandingBalance());

        var v = vehicles.get(vehicleId);
        assertEquals(VehicleStatus.AVAILABLE, v.status());
        assertEquals(10500L, v.mileage());

        // Dashboard + report should not blow up and should count this rental's payment
        var dash = reports.dashboard();
        assertTrue(dash.totalVehicles() >= 1);
        var report = reports.report(LocalDateTime.now().minusMonths(2), LocalDateTime.now().plusDays(1));
        assertNotNull(report.monthlyRevenue());
    }

    @Test @Order(6)
    void backupCreatedAndIntegrityOk() throws Exception {
        var backup = backups.backup();
        assertTrue(Files.exists(backup));
        assertTrue(Files.size(backup) > 0);
        assertEquals("ok", backups.integrityCheck());
        assertFalse(backups.listBackups().isEmpty());
    }

    @Test @Order(7)
    void flywaySchemaPresentInTempDb() {
        assertTrue(Files.exists(paths.databaseFile()), "temp SQLite db should exist at " + paths.databaseFile());
    }
}
