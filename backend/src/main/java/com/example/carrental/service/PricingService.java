package com.example.carrental.service;
import com.example.carrental.exception.ApiException;
import org.springframework.stereotype.Service;
import java.math.*;
import java.time.*;
import static java.math.RoundingMode.HALF_UP;

/**
 * Pure pricing logic (PLAN 8.4 / 26.5): all money math lives in the backend.
 * Cheapest decomposition of months (30d) / weeks (7d) / days is searched;
 * weekend surcharge is optional and applied per Saturday/Sunday in the period.
 */
@Service
public class PricingService {

    public record Quote(long billableDays, BigDecimal rentalAmount, BigDecimal discountAmount,
                        BigDecimal taxAmount, BigDecimal servicesTotal, BigDecimal depositAmount,
                        BigDecimal totalAmount, BigDecimal dailyPrice, BigDecimal weeklyPrice, BigDecimal monthlyPrice) {}

    public static BigDecimal nz(BigDecimal v) { return v == null ? BigDecimal.ZERO : v; }
    public static BigDecimal money(BigDecimal v) { return nz(v).setScale(2, HALF_UP); }

    public long billableDays(LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null || !end.isAfter(start)) throw ApiException.badRequest("End date/time must be after start date/time");
        long minutes = Duration.between(start, end).toMinutes();
        long days = (minutes + 24 * 60 - 1) / (24 * 60); // ceil
        return Math.max(1, days);
    }

    /** Rental amount for a duration using the cheapest month/week/day decomposition. */
    public BigDecimal rentalAmount(BigDecimal daily, BigDecimal weekly, BigDecimal monthly, long days) {
        BigDecimal d = money(daily);
        BigDecimal w = weekly != null ? money(weekly) : money(d.multiply(BigDecimal.valueOf(7)));
        BigDecimal m = monthly != null ? money(monthly) : money(d.multiply(BigDecimal.valueOf(30)));
        BigDecimal best = null;
        for (long mo = 0; mo <= days / 30 + 1; mo++) {
            for (long wk = 0; wk <= days / 7 + 1; wk++) {
                long rem = days - mo * 30 - wk * 7;
                if (rem < 0) continue;
                BigDecimal cost = m.multiply(BigDecimal.valueOf(mo)).add(w.multiply(BigDecimal.valueOf(wk))).add(d.multiply(BigDecimal.valueOf(rem)));
                if (best == null || cost.compareTo(best) < 0) best = cost;
            }
        }
        return money(best);
    }

    public Quote quote(LocalDateTime start, LocalDateTime end,
                       BigDecimal dailyPrice, BigDecimal weeklyPrice, BigDecimal monthlyPrice,
                       BigDecimal customDailyPrice, BigDecimal weekendSurchargePercent,
                       BigDecimal discountAmount, BigDecimal discountPercent, BigDecimal taxRatePercent,
                       BigDecimal servicesTotal, BigDecimal depositPercent, BigDecimal depositOverride) {
        BigDecimal dailyUsed = customDailyPrice != null ? money(customDailyPrice) : (dailyPrice == null ? BigDecimal.ZERO : money(dailyPrice));
        BigDecimal weeklyUsed = customDailyPrice != null ? null : weeklyPrice;
        BigDecimal monthlyUsed = customDailyPrice != null ? null : monthlyPrice;
        long days = billableDays(start, end);
        BigDecimal rental = rentalAmount(dailyUsed, weeklyUsed, monthlyUsed, days);

        if (weekendSurchargePercent != null && weekendSurchargePercent.signum() > 0) {
            long weekendDays = 0;
            for (LocalDateTime t = start; t.isBefore(end); t = t.plusDays(1)) {
                DayOfWeek dow = t.getDayOfWeek();
                if (dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY) weekendDays++;
            }
            BigDecimal surcharge = dailyUsed.multiply(BigDecimal.valueOf(weekendDays))
                .multiply(weekendSurchargePercent).divide(BigDecimal.valueOf(100), 2, HALF_UP);
            rental = money(rental.add(surcharge));
        }

        BigDecimal discount = money(nz(discountAmount));
        if (discountPercent != null && discountPercent.signum() > 0) {
            discount = discount.add(rental.multiply(discountPercent).divide(BigDecimal.valueOf(100), 2, HALF_UP));
        }
        if (discount.compareTo(rental) > 0) discount = money(rental);

        BigDecimal services = money(servicesTotal);
        BigDecimal taxable = rental.subtract(discount).add(services);
        if (taxable.signum() < 0) taxable = BigDecimal.ZERO;
        BigDecimal taxRate = nz(taxRatePercent);
        BigDecimal tax = money(taxable.multiply(taxRate).divide(BigDecimal.valueOf(100), 2, HALF_UP));
        BigDecimal total = money(taxable.add(tax));

        BigDecimal deposit;
        if (depositOverride != null) deposit = money(depositOverride);
        else deposit = money(rental.multiply(nz(depositPercent)).divide(BigDecimal.valueOf(100), 2, HALF_UP));

        return new Quote(days, rental, discount, tax, services, deposit, total,
            dailyUsed, weeklyUsed == null ? money(dailyUsed.multiply(BigDecimal.valueOf(7))) : money(weeklyUsed),
            monthlyUsed == null ? money(dailyUsed.multiply(BigDecimal.valueOf(30))) : money(monthlyUsed));
    }

    /** Late days when actual return is after planned return (ceil to whole days). */
    public long lateDays(LocalDateTime plannedReturn, LocalDateTime actualReturn) {
        if (actualReturn == null || !actualReturn.isAfter(plannedReturn)) return 0;
        long minutes = Duration.between(plannedReturn, actualReturn).toMinutes();
        return Math.max(1, (minutes + 24 * 60 - 1) / (24 * 60));
    }
}
