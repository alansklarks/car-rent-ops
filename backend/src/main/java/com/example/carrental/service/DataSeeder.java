package com.example.carrental.service;
import com.example.carrental.entity.*;
import com.example.carrental.enums.Role;
import com.example.carrental.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;

@Component
public class DataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private final UserRepository users;
    private final AdditionalServiceRepository services;
    private final SettingsService settings;
    private final PasswordEncoder encoder;

    public DataSeeder(UserRepository users, AdditionalServiceRepository services, SettingsService settings, PasswordEncoder encoder){
        this.users=users; this.services=services; this.settings=settings; this.encoder=encoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args){
        settings.ensureDefaults();
        if(users.count()==0){
            String pw=AppPathsEnv.adminPassword();
            User admin=new User(); admin.username="admin"; admin.passwordHash=encoder.encode(pw);
            admin.displayName="Administrator"; admin.role=Role.ADMINISTRATOR; admin.enabled=true;
            users.save(admin);
            log.warn("=== Default administrator created: username=admin password={} (change it immediately; set CARRENTAL_ADMIN_PASSWORD for a custom initial password) ===", pw);
        }
        if(services.count()==0){
            String[][] seed={
                {"Child seat","Child safety seat", "5.00"},
                {"GPS navigation","Satellite navigation device","3.00"},
                {"Additional driver","Second authorised driver","10.00"},
                {"Airport delivery","Vehicle delivery to/from airport","25.00"},
                {"Vehicle delivery","Delivery to customer address","20.00"},
                {"Vehicle pickup","Pickup from customer address","20.00"},
                {"Wi-Fi device","Portable Wi-Fi hotspot","4.00"},
                {"Additional insurance","Extra insurance cover","15.00"},
                {"Unlimited mileage","No mileage limit for the rental","12.00"},
            };
            for(String[] s:seed){ AdditionalService svc=new AdditionalService(); svc.name=s[0]; svc.description=s[1]; svc.price=new BigDecimal(s[2]); svc.active=true; services.save(svc); }
            log.info("Seeded {} additional services", seed.length);
        }
    }

    static final class AppPathsEnv {
        static String adminPassword(){
            String v=System.getenv("CARRENTAL_ADMIN_PASSWORD");
            if(v==null||v.isBlank()) v=System.getProperty("carrental.admin-password");
            return (v==null||v.isBlank())?"admin123":v;
        }
    }
}
