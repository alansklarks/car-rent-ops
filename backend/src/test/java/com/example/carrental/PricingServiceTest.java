package com.example.carrental;

import com.example.carrental.service.PricingService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class PricingServiceTest {
    private final PricingService pricing = new PricingService();

    private BigDecimal bd(String v) { return new BigDecimal(v); }

    @Test
    void billableDaysCeilsPartialDays() {
        var start = LocalDateTime.of(2026, 1, 1, 10, 0);
        assertEquals(1, pricing.billableDays(start, start.plusHours(2)));
        assertEquals(1, pricing.billableDays(start, start.plusHours(24)));
        assertEquals(2, pricing.billableDays(start, start.plusHours(25)));
        assertEquals(3, pricing.billableDays(start, start.plusDays(3)));
    }

    @Test
    void cheapestDecompositionPrefersWeeklyAndMonthly() {
        // daily 50, weekly 300 (< 7*50), monthly 1000 (< 30*50)
        assertEquals(new BigDecimal("50.00"), pricing.rentalAmount(bd("50"), bd("300"), bd("1000"), 1));
        assertEquals(new BigDecimal("300.00"), pricing.rentalAmount(bd("50"), bd("300"), bd("1000"), 7));
        // 8 days: weekly + 1 day = 350 beats 8*50 = 400
        assertEquals(new BigDecimal("350.00"), pricing.rentalAmount(bd("50"), bd("300"), bd("1000"), 8));
        assertEquals(new BigDecimal("1000.00"), pricing.rentalAmount(bd("50"), bd("300"), bd("1000"), 30));
        assertEquals(new BigDecimal("1050.00"), pricing.rentalAmount(bd("50"), bd("300"), bd("1000"), 31));
    }

    @Test
    void quoteAppliesDiscountTaxServicesAndDeposit() {
        // Fri 2026-01-02 10:00 -> Mon 2026-01-05 10:00 = 3 days @ 100 = 300
        var start = LocalDateTime.of(2026, 1, 2, 10, 0);
        var q = pricing.quote(start, start.plusDays(3), bd("100"), null, null,
            null, bd("0"), bd("0"), bd("10"), bd("20"), bd("25"), bd("20"), null);
        assertEquals(3, q.billableDays());
        assertEquals(new BigDecimal("300.00"), q.rentalAmount());
        assertEquals(new BigDecimal("30.00"), q.discountAmount()); // 10%
        // taxable = 300 - 30 + 25 = 295, tax 20% = 59
        assertEquals(new BigDecimal("59.00"), q.taxAmount());
        assertEquals(new BigDecimal("354.00"), q.totalAmount());
        assertEquals(new BigDecimal("60.00"), q.depositAmount()); // 20% of rental
    }

    @Test
    void depositOverrideWins() {
        var start = LocalDateTime.of(2026, 1, 2, 10, 0);
        var q = pricing.quote(start, start.plusDays(1), bd("100"), null, null,
            null, bd("0"), null, null, bd("0"), bd("0"), bd("20"), bd("500"));
        assertEquals(new BigDecimal("500.00"), q.depositAmount());
    }

    @Test
    void weekendSurchargeCountsSatSun() {
        // Fri Jan 2 2026 -> Mon Jan 5: Sat+Sun = 2 weekend days, 10% of daily(100) each = 20 extra
        var start = LocalDateTime.of(2026, 1, 2, 10, 0);
        var q = pricing.quote(start, start.plusDays(3), bd("100"), null, null,
            null, bd("10"), null, null, bd("0"), bd("0"), bd("0"), null);
        assertEquals(new BigDecimal("320.00"), q.rentalAmount());
    }

    @Test
    void lateDaysCeils() {
        var planned = LocalDateTime.of(2026, 1, 5, 10, 0);
        assertEquals(0, pricing.lateDays(planned, planned));
        assertEquals(0, pricing.lateDays(planned, planned.minusHours(1)));
        assertEquals(1, pricing.lateDays(planned, planned.plusHours(1)));
        assertEquals(2, pricing.lateDays(planned, planned.plusDays(1).plusHours(1)));
    }

    @Test
    void invalidPeriodRejected() {
        var t = LocalDateTime.of(2026, 1, 1, 10, 0);
        assertThrows(RuntimeException.class, () -> pricing.billableDays(t, t));
        assertThrows(RuntimeException.class, () -> pricing.billableDays(t.plusDays(1), t));
    }
}
