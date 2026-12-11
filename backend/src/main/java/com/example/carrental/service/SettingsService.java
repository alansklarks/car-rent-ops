package com.example.carrental.service;
import com.example.carrental.entity.AppSetting;
import com.example.carrental.repository.AppSettingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.*;

@Service
public class SettingsService {
    private final AppSettingRepository repo;
    public SettingsService(AppSettingRepository repo) { this.repo = repo; }

    public static final Map<String,String> DEFAULTS = new LinkedHashMap<>();
    static {
        DEFAULTS.put("business_name","My Car Rental");
        DEFAULTS.put("business_address","");
        DEFAULTS.put("business_phone","");
        DEFAULTS.put("business_email","");
        DEFAULTS.put("business_logo_path","");
        DEFAULTS.put("tax_id","");
        DEFAULTS.put("currency","USD");
        DEFAULTS.put("language","en");
        DEFAULTS.put("date_format","yyyy-MM-dd");
        DEFAULTS.put("time_format","HH:mm");
        DEFAULTS.put("timezone","UTC");
        DEFAULTS.put("default_tax_rate_percent","0");
        DEFAULTS.put("default_deposit_percent","20");
        DEFAULTS.put("late_fee_percent_of_daily","50");
        DEFAULTS.put("default_mileage_fee_per_km","0.30");
        DEFAULTS.put("included_mileage_per_day_km","200");
        DEFAULTS.put("fuel_price_per_percent","1.00");
        DEFAULTS.put("invoice_prefix","INV-");
        DEFAULTS.put("backup_enabled","true");
        DEFAULTS.put("backup_retention_count","30");
        DEFAULTS.put("minimize_to_tray","true");
        DEFAULTS.put("theme","light");
        DEFAULTS.put("weekend_surcharge_percent","0");
    }

    @Transactional
    public void ensureDefaults() {
        for (var e : DEFAULTS.entrySet()) {
            if (repo.findBySettingKey(e.getKey()).isEmpty()) {
                AppSetting s = new AppSetting(); s.settingKey = e.getKey(); s.settingValue = e.getValue(); repo.save(s);
            }
        }
    }

    public String get(String key) { return repo.findBySettingKey(key).map(s -> s.settingValue).orElse(DEFAULTS.get(key)); }
    public String get(String key, String fallback) { String v = get(key); return v == null ? fallback : v; }
    public BigDecimal getDecimal(String key) {
        try { return new BigDecimal(Objects.requireNonNullElse(get(key), "0")); } catch (Exception e) { return BigDecimal.ZERO; }
    }
    public boolean getBoolean(String key, boolean fallback) {
        String v = get(key); return v == null ? fallback : Boolean.parseBoolean(v);
    }
    public Map<String,String> getAll() {
        Map<String,String> out = new LinkedHashMap<>(DEFAULTS);
        repo.findAll().forEach(s -> out.put(s.settingKey, s.settingValue));
        return out;
    }
    @Transactional
    public Map<String,String> update(Map<String,String> values) {
        for (var e : values.entrySet()) {
            if (!DEFAULTS.containsKey(e.getKey())) continue;
            AppSetting s = repo.findBySettingKey(e.getKey()).orElseGet(() -> { AppSetting n = new AppSetting(); n.settingKey = e.getKey(); return n; });
            s.settingValue = e.getValue(); repo.save(s);
        }
        return getAll();
    }
}
